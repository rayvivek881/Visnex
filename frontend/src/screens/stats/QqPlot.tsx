import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { QuantileResponse } from '@/types/api'

export default function QqPlot({ panel }: ScreenProps) {
  const values = (panel.params.values as number[]) ?? []
  const distribution = (panel.params.distribution as string) ?? 'normal'

  const { data, error, retry } = useFetch<QuantileResponse>(
    '/visualizations/quantile-plot',
    { values, distribution },
    [JSON.stringify(values), distribution],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, domain, palette }: PlotContext) => {
      if (!data) return

      context.strokeStyle = palette.ink
      context.lineWidth = 1.6
      context.setLineDash([5, 4])
      context.beginPath()
      context.moveTo(xScale(domain.xMin), yScale(data.slope * domain.xMin + data.intercept))
      context.lineTo(xScale(domain.xMax), yScale(data.slope * domain.xMax + data.intercept))
      context.stroke()
      context.setLineDash([])

      context.fillStyle = palette.accent
      data.theoretical.forEach((value, index) => {
        context.beginPath()
        context.arc(xScale(value), yScale(data.sample[index]), 3.6, 0, Math.PI * 2)
        context.fill()
      })
    },
    [data],
  )

  if (values.length < 3) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least three values are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        ranking
      </div>
    )
  }

  const [xMin, xMax] = boundsOf(data.theoretical, 0.1)
  const [yMin, yMax] = boundsOf(data.sample, 0.1)
  const straight = data.r_squared > 0.97

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      readout={({ x, y }) => `theoretical ${x.toFixed(3)}   sample ${y.toFixed(3)}`}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          <div className="font-mono text-[11px] text-primary">
            against {data.distribution}
          </div>
          <div className="font-mono text-[12px] text-accentText">
            r&sup2; = {data.r_squared.toFixed(4)}
          </div>
          <div className="max-w-[190px] font-mono text-[10px] leading-relaxed text-tertiary">
            {straight
              ? 'points hug the line, the fit looks reasonable'
              : 'points bend away from the line, the fit looks poor'}
          </div>
        </div>
      }
    />
  )
}
