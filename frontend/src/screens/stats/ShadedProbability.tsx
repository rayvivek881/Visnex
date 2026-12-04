import { PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { post } from '@/api/client'
import PanelError from '@/components/PanelError'
import { drawAxes } from '@/render/axes'
import { linearScale } from '@/render/scales'
import { useCanvas } from '@/render/useCanvas'
import { useInteractiveCanvas } from '@/render/useInteractiveCanvas'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { ShadedProbabilityResponse } from '@/types/api'

const PADDING = { top: 16, right: 16, bottom: 28, left: 56 }
const GRAB_RADIUS = Number(import.meta.env.VITE_BOUND_GRAB_RADIUS ?? 14)

type Handle = 'lower' | 'upper' | null

function integrate(
  xs: number[],
  pdf: number[],
  from: number | null,
  to: number | null,
): number {
  let total = 0
  for (let i = 1; i < xs.length; i += 1) {
    const left = xs[i - 1]
    const right = xs[i]
    if (from !== null && right < from) continue
    if (to !== null && left > to) continue
    const a = from !== null ? Math.max(left, from) : left
    const b = to !== null ? Math.min(right, to) : right
    if (b <= a) continue
    const span = right - left || 1
    const pa = pdf[i - 1] + ((pdf[i] - pdf[i - 1]) * (a - left)) / span
    const pb = pdf[i - 1] + ((pdf[i] - pdf[i - 1]) * (b - left)) / span
    total += ((pa + pb) / 2) * (b - a)
  }
  return total
}

export default function ShadedProbability({ panel }: ScreenProps) {
  const [data, setData] = useState<ShadedProbabilityResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const { palette } = useTheme()

  const mean = (panel.params.mean as number) ?? 0
  const stdDev = (panel.params.std_dev as number) ?? 1

  const [lower, setLower] = useState<number | null>((panel.params.lower as number) ?? null)
  const [upper, setUpper] = useState<number | null>((panel.params.upper as number) ?? null)
  const [probability, setProbability] = useState<number | null>(null)
  const [handle, setHandle] = useState<Handle>(null)
  const [hovering, setHovering] = useState<Handle>(null)

  const { containerRef, domain, panning, setBaseDomain, containerProps } =
    useInteractiveCanvas({ padding: PADDING })

  const dragRef = useRef<Handle>(null)
  dragRef.current = handle

  useEffect(() => {
    setLower((panel.params.lower as number) ?? null)
    setUpper((panel.params.upper as number) ?? null)
  }, [panel.params.lower, panel.params.upper])

  useEffect(() => {
    let active = true

    post<ShadedProbabilityResponse>('/visualizations/shaded-probability', {
      distribution: 'normal',
      mean,
      std_dev: stdDev,
      lower,
      upper,
    })
      .then((response) => {
        if (!active || response.x.length === 0) return
        setData(response)
        setProbability(response.probability)
        setBaseDomain(
          {
            xMin: response.x[0],
            xMax: response.x[response.x.length - 1],
            yMin: 0,
            yMax: Math.max(...response.pdf) * 1.15,
          },
          true,
        )
      })
      .catch((caught) => {
        if (active) setError((caught as Error).message)
      })

    return () => {
      active = false
    }
  }, [mean, stdDev, attempt])

  const measure = useCallback(() => {
    const element = containerRef.current
    if (!element || !domain) return null
    const rect = element.getBoundingClientRect()
    const plotWidth = rect.width - PADDING.left - PADDING.right
    if (plotWidth <= 0) return null
    return { rect, plotWidth }
  }, [containerRef, domain])

  const toData = useCallback(
    (clientX: number) => {
      const size = measure()
      if (!size || !domain) return null
      const fraction = (clientX - size.rect.left - PADDING.left) / size.plotWidth
      return domain.xMin + (domain.xMax - domain.xMin) * fraction
    },
    [measure, domain],
  )

  const hitTest = useCallback(
    (clientX: number): Handle => {
      const size = measure()
      if (!size || !domain) return null
      const toPixel = (value: number) =>
        size.rect.left +
        PADDING.left +
        ((value - domain.xMin) / (domain.xMax - domain.xMin)) * size.plotWidth

      if (lower !== null && Math.abs(clientX - toPixel(lower)) <= GRAB_RADIUS) return 'lower'
      if (upper !== null && Math.abs(clientX - toPixel(upper)) <= GRAB_RADIUS) return 'upper'
      return null
    },
    [measure, domain, lower, upper],
  )

  useEffect(() => {
    if (!handle) return

    function onMove(event: globalThis.PointerEvent) {
      const value = toData(event.clientX)
      if (value === null) return

      if (dragRef.current === 'lower') {
        setLower(upper === null ? value : Math.min(value, upper))
      } else if (dragRef.current === 'upper') {
        setUpper(lower === null ? value : Math.max(value, lower))
      }
    }

    function onUp() {
      setHandle(null)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)

    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [handle, toData, lower, upper])

  useEffect(() => {
    if (!data) return
    setProbability(integrate(data.x, data.pdf, lower, upper))
  }, [data, lower, upper])

  useEffect(() => {
    if (handle !== null || !data) return
    let active = true

    post<ShadedProbabilityResponse>('/visualizations/shaded-probability', {
      distribution: 'normal',
      mean,
      std_dev: stdDev,
      lower,
      upper,
    })
      .then((response) => {
        if (active) setProbability(response.probability)
      })
      .catch(() => undefined)

    return () => {
      active = false
    }
  }, [handle, lower, upper, mean, stdDev, data])

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.detail > 1) return

      const target = hitTest(event.clientX)
      if (target) {
        event.stopPropagation()
        setHandle(target)
        return
      }
      containerProps.onPointerDown(event)
    },
    [hitTest, containerProps],
  )

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (handle) return
      setHovering(hitTest(event.clientX))
    },
    [handle, hitTest],
  )

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data || data.x.length === 0 || !domain) return

      const xScale = linearScale(domain.xMin, domain.xMax, PADDING.left, size.width - PADDING.right)
      const yScale = linearScale(domain.yMin, domain.yMax, size.height - PADDING.bottom, PADDING.top)

      drawAxes(context, {
        width: size.width,
        height: size.height,
        padding: PADDING,
        xScale,
        yScale,
        xDomain: [domain.xMin, domain.xMax],
        yDomain: [domain.yMin, domain.yMax],
        palette,
      })

      context.save()
      context.beginPath()
      context.rect(
        PADDING.left,
        PADDING.top,
        size.width - PADDING.left - PADDING.right,
        size.height - PADDING.top - PADDING.bottom,
      )
      context.clip()

      const shadeFrom = lower ?? domain.xMin
      const shadeTo = upper ?? domain.xMax

      context.fillStyle = palette.shade
      context.beginPath()
      context.moveTo(xScale(shadeFrom), yScale(0))
      for (let i = 0; i < data.x.length; i += 1) {
        if (data.x[i] < shadeFrom || data.x[i] > shadeTo) continue
        context.lineTo(xScale(data.x[i]), yScale(data.pdf[i]))
      }
      context.lineTo(xScale(shadeTo), yScale(0))
      context.closePath()
      context.fill()

      context.strokeStyle = palette.ink
      context.lineWidth = 1.8
      context.beginPath()
      data.x.forEach((value, index) => {
        const px = xScale(value)
        const py = yScale(data.pdf[index])
        if (index === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      })
      context.stroke()

      const bounds: Array<[number | null, Handle]> = [
        [lower, 'lower'],
        [upper, 'upper'],
      ]

      for (const [value, which] of bounds) {
        if (value === null) continue
        const active = handle === which || hovering === which
        const px = Math.round(xScale(value)) + 0.5

        context.strokeStyle = palette.accent
        context.lineWidth = active ? 2.2 : 1.3
        context.setLineDash(active ? [] : [4, 3])
        context.beginPath()
        context.moveTo(px, PADDING.top)
        context.lineTo(px, size.height - PADDING.bottom)
        context.stroke()
        context.setLineDash([])

        context.fillStyle = palette.accent
        context.beginPath()
        context.roundRect(px - 3, (size.height - PADDING.bottom + PADDING.top) / 2 - 11, 6, 22, 3)
        context.fill()

        context.fillStyle = palette.accent
        context.font = '11px JetBrains Mono, ui-monospace, monospace'
        context.textAlign = 'center'
        context.textBaseline = 'bottom'
        context.fillText(value.toFixed(2), px, PADDING.top - 2)
      }

      context.restore()
    },
    [data, domain, lower, upper, handle, hovering, palette],
  )

  const canvasRef = useCanvas(draw)

  if (error) {
    return <PanelError message={error} onRetry={() => setAttempt((count) => count + 1)} />
  }

  const cursor = handle || hovering ? 'cursor-ew-resize' : panning ? 'cursor-grabbing' : 'cursor-grab'

  return (
    <div
      {...containerProps}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setHovering(null)}
      className={`relative h-full w-full select-none outline-none ${cursor}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      <div className="pointer-events-none absolute right-3 top-3 text-right">
        <div className="font-mono text-[12px] text-primary">
          P = {(probability ?? 0).toFixed(4)}
        </div>
        <div className="font-mono text-[10.5px] text-tertiary">
          X ~ N({mean}, {stdDev}&sup2;)
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-tertiary">
        drag the bounds &middot; scroll to zoom &middot; press 0 to reset
      </div>
    </div>
  )
}
