import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { EcdfResponse } from '@/types/api'

export default function Ecdf({ panel }: ScreenProps) {
  const values = (panel.params.values as number[]) ?? []
  const compare = (panel.params.compare as string | null) ?? 'normal'

  const { data, error, retry } = useFetch<EcdfResponse>(
    '/visualizations/ecdf',
    { values, compare },
    [JSON.stringify(values), compare],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, domain, palette }: PlotContext) => {
      if (!data) return

      if (data.theoretical) {
        context.strokeStyle = palette.series[1]
        context.lineWidth = 1.8
        context.setLineDash([5, 4])
        context.beginPath()
        data.theoretical.x.forEach((value, index) => {
          const px = xScale(value)
          const py = yScale(data.theoretical!.cdf[index])
          if (index === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        })
        context.stroke()
        context.setLineDash([])
      }

      context.strokeStyle = palette.accent
      context.lineWidth = 2
      context.beginPath()
      context.moveTo(xScale(domain.xMin), yScale(0))

      data.x.forEach((value, index) => {
        context.lineTo(xScale(value), yScale(index / data.count))
        context.lineTo(xScale(value), yScale(data.cdf[index]))
      })
      context.lineTo(xScale(domain.xMax), yScale(1))
      context.stroke()

      context.fillStyle = palette.accent
      data.x.forEach((value, index) => {
        context.beginPath()
        context.arc(xScale(value), yScale(data.cdf[index]), 2.6, 0, Math.PI * 2)
        context.fill()
      })
    },
    [data],
  )

  if (values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No values given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />

  const [xMin, xMax] = boundsOf(values, 0.08)

  return (
    <Plot2D
      base={{ xMin, xMax, yMin: -0.04, yMax: 1.06 }}
      draw={draw}
      readout={({ x, y }) => `x ${x.toFixed(2)}   F(x) ${Math.min(Math.max(y, 0), 1).toFixed(3)}`}
      overlay={
        data ? (
          <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
            <div className="font-mono text-[11px] text-primary">
              {data.count} observations
            </div>
            {data.theoretical && (
              <div className="font-mono text-[10px] text-tertiary">
                dashed: fitted {data.theoretical.name}
              </div>
            )}
          </div>
        ) : undefined
      }
    />
  )
}
