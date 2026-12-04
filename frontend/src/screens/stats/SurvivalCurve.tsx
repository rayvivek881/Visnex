import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { SurvivalResponse } from '@/types/api'

const PADDING = { left: 52, right: 16, top: 22, bottom: 56 }

export default function SurvivalCurve({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const times = (panel.params.times as number[]) ?? []
  const events = (panel.params.events as number[]) ?? []
  const groups = (panel.params.groups as string[]) ?? null
  const confidence = (panel.params.confidence as number) ?? 0.95

  const [showBand, setShowBand] = useState(true)
  const [hover, setHover] = useState<number | null>(null)

  const { data, error, retry } = useFetch<SurvivalResponse>(
    '/visualizations/survival',
    { times, events, groups, confidence },
    [JSON.stringify(times), JSON.stringify(events), JSON.stringify(groups), confidence],
  )

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data) return

      const plotWidth = size.width - PADDING.left - PADDING.right
      const plotHeight = size.height - PADDING.top - PADDING.bottom
      if (plotWidth <= 0 || plotHeight <= 10) return

      const span = data.max_time || 1
      const xOf = (time: number) => PADDING.left + (time / span) * plotWidth
      const yOf = (value: number) => PADDING.top + plotHeight - value * plotHeight

      context.font = '9.5px JetBrains Mono, monospace'
      context.strokeStyle = palette.grid
      context.lineWidth = 1
      context.textAlign = 'right'

      for (let tick = 0; tick <= 4; tick += 1) {
        const value = tick / 4
        context.beginPath()
        context.moveTo(PADDING.left, yOf(value))
        context.lineTo(PADDING.left + plotWidth, yOf(value))
        context.stroke()
        context.fillStyle = palette.label
        context.fillText(`${(value * 100).toFixed(0)}%`, PADDING.left - 8, yOf(value) + 3.5)
      }

      context.textAlign = 'center'
      for (let tick = 0; tick <= 5; tick += 1) {
        const time = (span * tick) / 5
        context.fillStyle = palette.label
        context.fillText(time.toFixed(0), xOf(time), PADDING.top + plotHeight + 15)
      }

      data.curves.forEach((curve, index) => {
        const colour = palette.series[index % palette.series.length]

        if (showBand) {
          context.fillStyle = colour
          context.globalAlpha = 0.12
          context.beginPath()
          curve.points.forEach((point, order) => {
            const x = xOf(point.time)
            if (order === 0) context.moveTo(x, yOf(point.upper))
            else {
              context.lineTo(x, yOf(curve.points[order - 1].upper))
              context.lineTo(x, yOf(point.upper))
            }
          })
          const last = curve.points[curve.points.length - 1]
          context.lineTo(xOf(span), yOf(last.upper))
          context.lineTo(xOf(span), yOf(last.lower))
          for (let order = curve.points.length - 1; order >= 0; order -= 1) {
            const point = curve.points[order]
            context.lineTo(xOf(point.time), yOf(point.lower))
            if (order > 0) context.lineTo(xOf(point.time), yOf(curve.points[order - 1].lower))
          }
          context.closePath()
          context.fill()
          context.globalAlpha = 1
        }

        context.strokeStyle = colour
        context.lineWidth = 2.2
        context.beginPath()
        curve.points.forEach((point, order) => {
          const x = xOf(point.time)
          const y = yOf(point.survival)
          if (order === 0) context.moveTo(x, y)
          else {
            context.lineTo(x, yOf(curve.points[order - 1].survival))
            context.lineTo(x, y)
          }
        })
        const last = curve.points[curve.points.length - 1]
        context.lineTo(xOf(span), yOf(last.survival))
        context.stroke()

        context.strokeStyle = colour
        context.lineWidth = 1.6
        curve.censored.forEach((mark) => {
          const x = xOf(mark.time)
          const y = yOf(mark.survival)
          context.beginPath()
          context.moveTo(x, y - 5)
          context.lineTo(x, y + 5)
          context.stroke()
        })

        if (curve.median !== null) {
          context.strokeStyle = colour
          context.globalAlpha = 0.45
          context.setLineDash([4, 3])
          context.lineWidth = 1.2
          context.beginPath()
          context.moveTo(xOf(curve.median), yOf(0.5))
          context.lineTo(xOf(curve.median), yOf(0))
          context.stroke()
          context.setLineDash([])
          context.globalAlpha = 1
        }
      })

      context.strokeStyle = palette.axis
      context.setLineDash([3, 3])
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(PADDING.left, yOf(0.5))
      context.lineTo(PADDING.left + plotWidth, yOf(0.5))
      context.stroke()
      context.setLineDash([])

      if (hover !== null) {
        context.strokeStyle = palette.ink
        context.globalAlpha = 0.3
        context.beginPath()
        context.moveTo(xOf(hover), PADDING.top)
        context.lineTo(xOf(hover), PADDING.top + plotHeight)
        context.stroke()
        context.globalAlpha = 1
      }

      context.textAlign = 'left'
      context.font = '9px JetBrains Mono, monospace'
      data.curves.forEach((curve, index) => {
        const y = size.height - PADDING.bottom + 32 + index * 13
        context.fillStyle = palette.series[index % palette.series.length]
        context.fillRect(PADDING.left, y - 5, 10, 3)
        context.fillStyle = palette.label
        const atHover =
          hover === null
            ? null
            : [...curve.points].reverse().find((point) => point.time <= hover)
        context.fillText(
          `${curve.name}   n ${curve.subjects}   events ${curve.events}   median ${curve.median ?? 'not reached'}` +
            (atHover ? `   at risk ${atHover.at_risk}` : ''),
          PADDING.left + 16,
          y,
        )
      })
    },
    [data, palette, showBand, hover],
  )

  const canvasRef = useCanvas(draw)

  if (times.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No survival times given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        estimating
      </div>
    )

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-crosshair select-none"
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          const plotWidth = rect.width - PADDING.left - PADDING.right
          const ratio = (event.clientX - rect.left - PADDING.left) / plotWidth
          setHover(ratio >= 0 && ratio <= 1 ? ratio * data.max_time : null)
        }}
        onMouseLeave={() => setHover(null)}
      />

      <div className="absolute right-3 top-2 flex flex-col items-end gap-1">
        <div className="pointer-events-none font-mono text-[10.5px] text-primary">
          {data.subjects} subjects &middot; {data.events} events &middot; {data.censored} censored
        </div>
        {data.log_rank_p_value !== null && (
          <div
            className="pointer-events-none font-mono text-[10px]"
            style={{
              color: data.log_rank_p_value < 0.05 ? palette.series[2] : palette.faint,
            }}
          >
            log rank p ={' '}
            {data.log_rank_p_value < 0.0001
              ? data.log_rank_p_value.toExponential(2)
              : data.log_rank_p_value.toFixed(4)}
          </div>
        )}
        <button
          onClick={() => setShowBand(!showBand)}
          className={
            showBand
              ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
              : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
          }
        >
          {(data.confidence * 100).toFixed(0)}% band
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-0.5 left-3 font-mono text-[9.5px] text-tertiary">
        {hover === null
          ? 'vertical ticks mark subjects still being followed when the study stopped'
          : `time ${hover.toFixed(1)}`}
      </div>
    </div>
  )
}
