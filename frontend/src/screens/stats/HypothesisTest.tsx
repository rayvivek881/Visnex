import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { HypothesisTestResponse } from '@/types/api'

export default function HypothesisTest({ panel }: ScreenProps) {
  const test = (panel.params.test as string) ?? 'z'
  const statistic = (panel.params.statistic as number) ?? 1.96
  const df = (panel.params.df as number | null) ?? null
  const tail = (panel.params.tail as string) ?? 'two'
  const alpha = (panel.params.alpha as number) ?? 0.05

  const { data, error, retry } = useFetch<HypothesisTestResponse>(
    '/visualizations/hypothesis-test',
    { test, statistic, df, tail, alpha },
    [test, statistic, df, tail, alpha],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, domain, palette }: PlotContext) => {
      if (!data) return

      const inRejection = (value: number) => {
        if (data.tail === 'two') {
          return value <= data.critical[0] || value >= data.critical[1]
        }
        if (data.tail === 'left') return value <= data.critical[0]
        return value >= data.critical[0]
      }

      context.fillStyle = palette.series[1]
      context.globalAlpha = 0.3
      let open = false
      data.x.forEach((value, index) => {
        if (!inRejection(value)) {
          if (open) {
            context.lineTo(xScale(data.x[index - 1]), yScale(0))
            context.closePath()
            context.fill()
            open = false
          }
          return
        }
        if (!open) {
          context.beginPath()
          context.moveTo(xScale(value), yScale(0))
          open = true
        }
        context.lineTo(xScale(value), yScale(data.density[index]))
      })
      if (open) {
        context.lineTo(xScale(data.x[data.x.length - 1]), yScale(0))
        context.closePath()
        context.fill()
      }
      context.globalAlpha = 1

      context.strokeStyle = palette.ink
      context.lineWidth = 2
      context.beginPath()
      data.x.forEach((value, index) => {
        const px = xScale(value)
        const py = yScale(data.density[index])
        if (index === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      })
      context.stroke()

      context.strokeStyle = palette.series[1]
      context.lineWidth = 1.4
      context.setLineDash([4, 3])
      for (const value of data.critical) {
        context.beginPath()
        context.moveTo(xScale(value), yScale(domain.yMin))
        context.lineTo(xScale(value), yScale(domain.yMax))
        context.stroke()
      }
      context.setLineDash([])

      context.strokeStyle = palette.accent
      context.lineWidth = 2.6
      context.beginPath()
      context.moveTo(xScale(data.statistic), yScale(domain.yMin))
      context.lineTo(xScale(data.statistic), yScale(domain.yMax * 0.92))
      context.stroke()

      context.fillStyle = palette.accent
      context.beginPath()
      context.arc(xScale(data.statistic), yScale(domain.yMax * 0.92), 5, 0, Math.PI * 2)
      context.fill()
    },
    [data],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        testing
      </div>
    )
  }

  const [, yMax] = boundsOf(data.density, 0.2)

  return (
    <Plot2D
      base={{ xMin: data.x[0], xMax: data.x[data.x.length - 1], yMin: 0, yMax }}
      draw={draw}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          <div className="font-mono text-[11px] text-primary">
            {data.test}-test, {data.tail} tailed
          </div>
          <div className="font-mono text-[11px] text-accentText">
            observed {data.statistic.toFixed(3)}
          </div>
          <div className="font-mono text-[12px] text-primary">
            p = {data.p_value < 0.0001 ? data.p_value.toExponential(2) : data.p_value.toFixed(4)}
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            critical {data.critical.map((value) => value.toFixed(3)).join(', ')}
          </div>
          <div
            className="font-mono text-[11px]"
            style={{ color: data.reject ? 'rgb(var(--accent))' : 'rgb(var(--text-secondary))' }}
          >
            {data.reject ? `reject H0 at ${data.alpha}` : `fail to reject at ${data.alpha}`}
          </div>
        </div>
      }
    />
  )
}
