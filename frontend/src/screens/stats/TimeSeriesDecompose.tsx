import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { DecomposeResponse } from '@/types/api'

const PADDING = { left: 54, right: 14, top: 16, bottom: 24 }
const GAP = 12
const TRACKS = ['observed', 'trend', 'seasonal', 'residual'] as const

export default function TimeSeriesDecompose({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const values = (panel.params.values as number[]) ?? []
  const period = (panel.params.period as number) ?? 12
  const model = (panel.params.model as string) ?? 'additive'
  const labels = (panel.params.labels as string[]) ?? null

  const [hover, setHover] = useState<number | null>(null)

  const { data, error, retry } = useFetch<DecomposeResponse>(
    '/visualizations/decompose',
    { values, period, model, labels },
    [JSON.stringify(values), period, model],
  )

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data) return

      const count = data.observed.length
      const plotWidth = size.width - PADDING.left - PADDING.right
      const totalHeight = size.height - PADDING.top - PADDING.bottom - GAP * 3
      const trackHeight = totalHeight / 4
      if (plotWidth <= 0 || trackHeight <= 6) return

      const series: Record<string, (number | null)[]> = {
        observed: data.observed,
        trend: data.trend,
        seasonal: data.seasonal,
        residual: data.residual,
      }

      const colours: Record<string, string> = {
        observed: palette.ink,
        trend: palette.series[0],
        seasonal: palette.series[1],
        residual: palette.series[2],
      }

      const xOf = (index: number) =>
        PADDING.left + (count <= 1 ? 0 : (index / (count - 1)) * plotWidth)

      context.font = '9px JetBrains Mono, monospace'

      TRACKS.forEach((name, track) => {
        const top = PADDING.top + track * (trackHeight + GAP)
        const points = series[name]
        const usable = points.filter((value): value is number => value !== null)
        if (!usable.length) return

        let low = Math.min(...usable)
        let high = Math.max(...usable)
        if (high - low < 1e-9) {
          low -= 1
          high += 1
        }
        const pad = (high - low) * 0.12
        low -= pad
        high += pad

        const yOf = (value: number) => top + trackHeight - ((value - low) / (high - low)) * trackHeight

        context.fillStyle = palette.chipFill
        context.globalAlpha = 0.5
        context.fillRect(PADDING.left, top, plotWidth, trackHeight)
        context.globalAlpha = 1

        context.strokeStyle = palette.grid
        context.lineWidth = 1
        context.strokeRect(PADDING.left + 0.5, top + 0.5, plotWidth - 1, trackHeight - 1)

        if (low < 0 && high > 0) {
          context.strokeStyle = palette.axis
          context.setLineDash([3, 3])
          context.beginPath()
          context.moveTo(PADDING.left, yOf(0))
          context.lineTo(PADDING.left + plotWidth, yOf(0))
          context.stroke()
          context.setLineDash([])
        }

        for (let mark = period; mark < count; mark += period) {
          context.strokeStyle = palette.grid
          context.globalAlpha = 0.7
          context.beginPath()
          context.moveTo(xOf(mark), top)
          context.lineTo(xOf(mark), top + trackHeight)
          context.stroke()
          context.globalAlpha = 1
        }

        if (name === 'residual') {
          context.fillStyle = colours[name]
          points.forEach((value, index) => {
            if (value === null) return
            context.beginPath()
            context.arc(xOf(index), yOf(value), 2.1, 0, Math.PI * 2)
            context.fill()
          })
        } else {
          context.strokeStyle = colours[name]
          context.lineWidth = name === 'observed' ? 1.5 : 2
          context.beginPath()
          let started = false
          points.forEach((value, index) => {
            if (value === null) {
              started = false
              return
            }
            if (!started) {
              context.moveTo(xOf(index), yOf(value))
              started = true
            } else {
              context.lineTo(xOf(index), yOf(value))
            }
          })
          context.stroke()
        }

        context.fillStyle = colours[name]
        context.textAlign = 'left'
        context.fillText(name, PADDING.left + 6, top + 12)

        context.fillStyle = palette.label
        context.textAlign = 'right'
        context.fillText(high.toFixed(1), PADDING.left - 6, top + 9)
        context.fillText(low.toFixed(1), PADDING.left - 6, top + trackHeight - 2)

        if (hover !== null && hover >= 0 && hover < count) {
          const value = points[hover]
          context.strokeStyle = palette.accent
          context.globalAlpha = 0.5
          context.lineWidth = 1
          context.beginPath()
          context.moveTo(xOf(hover), top)
          context.lineTo(xOf(hover), top + trackHeight)
          context.stroke()
          context.globalAlpha = 1

          if (value !== null) {
            context.fillStyle = palette.accent
            context.beginPath()
            context.arc(xOf(hover), yOf(value), 3.4, 0, Math.PI * 2)
            context.fill()
          }
        }
      })

      context.fillStyle = palette.label
      context.textAlign = 'center'
      const ticks = Math.min(6, count)
      for (let index = 0; index < ticks; index += 1) {
        const position = Math.round((index / Math.max(1, ticks - 1)) * (count - 1))
        const text = data.labels?.[position] ?? String(position)
        context.fillText(text, xOf(position), size.height - PADDING.bottom + 14)
      }
    },
    [data, palette, hover, period],
  )

  const canvasRef = useCanvas(draw)

  if (values.length < 4) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least four observations are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />

  const readout =
    data && hover !== null && hover >= 0 && hover < data.observed.length
      ? `${data.labels?.[hover] ?? `t = ${hover}`}   observed ${data.observed[hover].toFixed(2)}` +
        `   trend ${data.trend[hover]?.toFixed(2) ?? '—'}` +
        `   seasonal ${data.seasonal[hover].toFixed(2)}` +
        `   residual ${data.residual[hover]?.toFixed(2) ?? '—'}`
      : `${model} model, period ${period}`

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-crosshair select-none"
        onMouseMove={(event) => {
          if (!data) return
          const rect = event.currentTarget.getBoundingClientRect()
          const plotWidth = rect.width - PADDING.left - PADDING.right
          const ratio = (event.clientX - rect.left - PADDING.left) / plotWidth
          const index = Math.round(ratio * (data.observed.length - 1))
          setHover(index >= 0 && index < data.observed.length ? index : null)
        }}
        onMouseLeave={() => setHover(null)}
      />

      {data && (
        <div className="pointer-events-none absolute right-3 top-2 text-right">
          <div className="font-mono text-[10px] text-accentText">
            seasonality explains {(data.fit_strength * 100).toFixed(1)}%
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">
            residual sd {data.residual_std.toFixed(3)}
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-0.5 left-3 font-mono text-[9.5px] text-tertiary">
        {readout}
      </div>
    </div>
  )
}
