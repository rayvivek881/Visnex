import { PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { post } from '@/api/client'
import { drawAxes } from '@/render/axes'
import { linearScale } from '@/render/scales'
import { useCanvas } from '@/render/useCanvas'
import { useInteractiveCanvas } from '@/render/useInteractiveCanvas'
import PanelError from '@/components/PanelError'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { FunctionPlotResponse } from '@/types/api'

const PADDING = { top: 16, right: 16, bottom: 28, left: 52 }
const SAMPLE_POINTS = Number(import.meta.env.VITE_SAMPLE_POINTS ?? 1200)
const FETCH_PADDING = Number(import.meta.env.VITE_VIEWPORT_FETCH_PADDING ?? 2)
const REFETCH_RATIO = Number(import.meta.env.VITE_VIEWPORT_REFETCH_RATIO ?? 4)

export default function Function2D({ panel }: ScreenProps) {
  const [data, setData] = useState<FunctionPlotResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [probe, setProbe] = useState<{ left: number; top: number; x: number } | null>(null)
  const { palette } = useTheme()
  const fetchedRef = useRef<{ min: number; max: number } | null>(null)

  const expressions = (panel.params.expressions as string[]) ?? ['sin(x)']
  const initialMin = (panel.params.x_min as number) ?? -10
  const initialMax = (panel.params.x_max as number) ?? 10
  const signature = expressions.join('|')

  const { containerRef, domain, panning, setBaseDomain, containerProps } =
    useInteractiveCanvas({ padding: PADDING })

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const element = containerRef.current
      if (!element || !domain) return

      const rect = element.getBoundingClientRect()
      const left = event.clientX - rect.left
      const top = event.clientY - rect.top
      const plotWidth = rect.width - PADDING.left - PADDING.right

      if (left < PADDING.left || left > rect.width - PADDING.right) {
        setProbe(null)
        return
      }

      setProbe({
        left,
        top,
        x: domain.xMin + ((left - PADDING.left) / plotWidth) * (domain.xMax - domain.xMin),
      })
    },
    [containerRef, domain],
  )

  const fetchRange = useCallback(
    async (xMin: number, xMax: number) => {
      const span = xMax - xMin
      const from = xMin - span * (FETCH_PADDING - 1) * 0.5
      const to = xMax + span * (FETCH_PADDING - 1) * 0.5

      setLoading(true)
      try {
        const response = await post<FunctionPlotResponse>('/visualizations/function-plot', {
          expressions,
          viewport: { x_min: from, x_max: to },
          points: SAMPLE_POINTS,
        })
        fetchedRef.current = { min: from, max: to }
        setData(response)
        setError(null)
        return response
      } catch (caught) {
        setError((caught as Error).message)
        return null
      } finally {
        setLoading(false)
      }
    },
    [signature],
  )

  useEffect(() => {
    let active = true
    fetchedRef.current = null

    fetchRange(initialMin, initialMax).then((response) => {
      if (!active || !response) return

      const values = response.series
        .flatMap((series) => series.y)
        .filter((value): value is number => value !== null && Number.isFinite(value))

      const spread = values.length ? Math.max(...values.map(Math.abs)) : 1
      const bound = Math.min(spread * 1.1 || 1, 1000)

      setBaseDomain(
        { xMin: initialMin, xMax: initialMax, yMin: -bound, yMax: bound },
        true,
      )
    })

    return () => {
      active = false
    }
  }, [signature, initialMin, initialMax, attempt])

  useEffect(() => {
    if (!domain || loading) return

    const fetched = fetchedRef.current
    if (!fetched) return

    const visibleSpan = domain.xMax - domain.xMin
    const fetchedSpan = fetched.max - fetched.min
    const outside = domain.xMin < fetched.min || domain.xMax > fetched.max
    const tooCoarse = visibleSpan * REFETCH_RATIO < fetchedSpan

    if (outside || tooCoarse) {
      fetchRange(domain.xMin, domain.xMax)
    }
  }, [domain, loading, fetchRange])

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data || !domain) return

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

      const overflow = (domain.yMax - domain.yMin) * 4

      data.series.forEach((series, index) => {
        context.strokeStyle = palette.series[index % palette.series.length]
        context.lineWidth = 1.8
        context.beginPath()

        let pendingMove = true
        for (let i = 0; i < series.x.length; i += 1) {
          const y = series.y[i]
          if (
            y === null ||
            !Number.isFinite(y) ||
            y > domain.yMax + overflow ||
            y < domain.yMin - overflow
          ) {
            pendingMove = true
            continue
          }

          const px = xScale(series.x[i])
          const py = yScale(y)

          if (pendingMove) {
            context.moveTo(px, py)
            pendingMove = false
          } else {
            context.lineTo(px, py)
          }
        }

        context.stroke()
      })

      if (probe) {
        context.strokeStyle = palette.axis
        context.lineWidth = 1
        context.setLineDash([3, 3])
        context.beginPath()
        context.moveTo(probe.left, PADDING.top)
        context.lineTo(probe.left, size.height - PADDING.bottom)
        context.stroke()
        context.setLineDash([])

        data.series.forEach((series, index) => {
          let nearest = 0
          let best = Infinity
          for (let i = 0; i < series.x.length; i += 1) {
            const distance = Math.abs(series.x[i] - probe.x)
            if (distance < best) {
              best = distance
              nearest = i
            }
          }

          const value = series.y[nearest]
          if (value === null || !Number.isFinite(value)) return
          if (value > domain.yMax || value < domain.yMin) return

          context.fillStyle = palette.series[index % palette.series.length]
          context.beginPath()
          context.arc(xScale(series.x[nearest]), yScale(value), 4.2, 0, Math.PI * 2)
          context.fill()
        })
      }

      context.restore()
    },
    [data, domain, palette, probe],
  )

  const canvasRef = useCanvas(draw)

  if (error) {
    return <PanelError message={error} onRetry={() => setAttempt((count) => count + 1)} />
  }

  return (
    <div
      {...containerProps}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setProbe(null)}
      className={
        panning
          ? 'relative h-full w-full select-none cursor-grabbing outline-none'
          : 'relative h-full w-full select-none cursor-crosshair outline-none focus-visible:ring-1 focus-visible:ring-accent'
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {probe && data && (
        <div
          className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-1.5 shadow-panel"
          style={{ left: probe.left + 12, top: Math.max(probe.top - 44, 4) }}
        >
          <div className="font-mono text-[10px] text-tertiary">x {probe.x.toFixed(3)}</div>
          {data.series.map((series, index) => {
            let nearest = 0
            let best = Infinity
            for (let i = 0; i < series.x.length; i += 1) {
              const distance = Math.abs(series.x[i] - probe.x)
              if (distance < best) {
                best = distance
                nearest = i
              }
            }
            const value = series.y[nearest]

            return (
              <div
                key={series.label}
                className="font-mono text-[10.5px]"
                style={{ color: palette.series[index % palette.series.length] }}
              >
                {series.label} {value === null ? 'undefined' : value.toFixed(4)}
              </div>
            )
          })}
        </div>
      )}

      <div className="pointer-events-none absolute right-3 top-3 flex flex-col items-end gap-1">
        {expressions.map((expression, index) => (
          <span
            key={expression}
            className="font-mono text-[11px]"
            style={{ color: palette.series[index % palette.series.length] }}
          >
            {expression}
          </span>
        ))}
      </div>

      <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-secondary/70">
        {loading ? 'sampling' : 'scroll to zoom · drag to pan · press 0 to reset · double click to expand'}
      </div>
    </div>
  )
}
