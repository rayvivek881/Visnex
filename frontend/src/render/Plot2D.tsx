import {
  PointerEvent as ReactPointerEvent,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { ChartPalette } from '@/theme/palette'
import { useTheme } from '@/theme/ThemeProvider'
import { drawAxes } from './axes'
import { Scale, linearScale } from './scales'
import { Domain, useInteractiveCanvas } from './useInteractiveCanvas'
import { useCanvas } from './useCanvas'

const REVEAL_MS = Number(import.meta.env.VITE_PLOT_REVEAL_MS ?? 420)

function useReveal(trigger: unknown): number {
  const [progress, setProgress] = useState(1)
  const frameRef = useRef(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setProgress(1)
      return
    }

    const started = performance.now()
    setProgress(0)

    function step(now: number) {
      const elapsed = now - started
      const ratio = Math.min(elapsed / REVEAL_MS, 1)
      const eased = 1 - Math.pow(1 - ratio, 3)
      setProgress(eased)
      if (ratio < 1) frameRef.current = requestAnimationFrame(step)
    }

    frameRef.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frameRef.current)
  }, [trigger])

  return progress
}

export interface PlotContext {
  context: CanvasRenderingContext2D
  width: number
  height: number
  xScale: Scale
  yScale: Scale
  domain: Domain
  palette: ChartPalette
  progress: number
}

export interface Probe {
  x: number
  y: number
}

interface Plot2DProps {
  base: Domain | null
  draw: (plot: PlotContext) => void
  padding?: { top: number; right: number; bottom: number; left: number }
  overlay?: ReactNode
  hint?: string
  lockY?: boolean
  readout?: (probe: Probe) => string | null
}

const DEFAULT_PADDING = { top: 16, right: 18, bottom: 28, left: 52 }

export default function Plot2D({
  base,
  draw,
  padding = DEFAULT_PADDING,
  overlay,
  hint,
  lockY = false,
  readout,
}: Plot2DProps) {
  const { palette } = useTheme()
  const [probe, setProbe] = useState<{ x: number; y: number; left: number; top: number } | null>(
    null,
  )
  const progress = useReveal(draw)
  const { domain, panning, setBaseDomain, containerProps } = useInteractiveCanvas({
    padding,
    lockY,
  })

  if (base && !domain) setBaseDomain(base, true)

  const render = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!domain) return

      const xScale = linearScale(
        domain.xMin,
        domain.xMax,
        padding.left,
        size.width - padding.right,
      )
      const yScale = linearScale(
        domain.yMin,
        domain.yMax,
        size.height - padding.bottom,
        padding.top,
      )

      drawAxes(context, {
        width: size.width,
        height: size.height,
        padding,
        xScale,
        yScale,
        xDomain: [domain.xMin, domain.xMax],
        yDomain: [domain.yMin, domain.yMax],
        palette,
      })

      const plotWidth = size.width - padding.left - padding.right

      context.save()
      context.beginPath()
      context.rect(
        padding.left,
        padding.top,
        plotWidth * progress,
        size.height - padding.top - padding.bottom,
      )
      context.clip()

      draw({
        context,
        width: size.width,
        height: size.height,
        xScale,
        yScale,
        domain,
        palette,
        progress,
      })

      if (probe) {
        context.strokeStyle = palette.axis
        context.lineWidth = 1
        context.setLineDash([3, 3])
        context.beginPath()
        context.moveTo(probe.left, padding.top)
        context.lineTo(probe.left, size.height - padding.bottom)
        context.moveTo(padding.left, probe.top)
        context.lineTo(size.width - padding.right, probe.top)
        context.stroke()
        context.setLineDash([])
      }

      context.restore()
    },
    [domain, draw, padding, palette, probe, progress],
  )

  const canvasRef = useCanvas(render)

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const element = containerProps.ref.current
      if (!element || !domain) return

      const rect = element.getBoundingClientRect()
      const left = event.clientX - rect.left
      const top = event.clientY - rect.top
      const plotWidth = rect.width - padding.left - padding.right
      const plotHeight = rect.height - padding.top - padding.bottom

      if (
        left < padding.left ||
        left > rect.width - padding.right ||
        top < padding.top ||
        top > rect.height - padding.bottom
      ) {
        setProbe(null)
        return
      }

      setProbe({
        left,
        top,
        x: domain.xMin + ((left - padding.left) / plotWidth) * (domain.xMax - domain.xMin),
        y: domain.yMax - ((top - padding.top) / plotHeight) * (domain.yMax - domain.yMin),
      })
    },
    [containerProps.ref, domain, padding],
  )

  const label = probe && readout ? readout({ x: probe.x, y: probe.y }) : null

  return (
    <div
      {...containerProps}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setProbe(null)}
      className={`relative h-full w-full select-none outline-none ${panning ? 'cursor-grabbing' : 'cursor-crosshair'}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      {overlay}
      {probe && (
        <div
          className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-1 font-mono text-[10.5px] text-primary shadow-panel"
          style={{
            left: Math.min(probe.left + 12, 9999),
            top: Math.max(probe.top - 34, 4),
          }}
        >
          {label ?? `x ${probe.x.toFixed(3)}   y ${probe.y.toFixed(3)}`}
        </div>
      )}
      <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-tertiary">
        {hint ?? 'scroll to zoom · drag to pan · press 0 to reset · double click to expand'}
      </div>
    </div>
  )
}

export function boundsOf(values: number[], padRatio = 0.1): [number, number] {
  const finite = values.filter((value) => Number.isFinite(value))
  if (finite.length === 0) return [-1, 1]

  const min = Math.min(...finite)
  const max = Math.max(...finite)
  const span = max - min || Math.abs(max) || 1
  const pad = span * padRatio

  return [min - pad, max + pad]
}
