import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { boundsOf } from '@/render/Plot2D'
import { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { ParametricResponse } from '@/types/api'

export default function ParametricPolar({ panel }: ScreenProps) {
  const rExpression = (panel.params.r_expression as string) ?? null
  const xExpression = (panel.params.x_expression as string) ?? null
  const yExpression = (panel.params.y_expression as string) ?? null
  const tMin = (panel.params.t_min as number) ?? 0
  const tMax = (panel.params.t_max as number) ?? Math.PI * 2

  const { data, error, retry } = useFetch<ParametricResponse>(
    '/visualizations/parametric',
    {
      r_expression: rExpression,
      x_expression: xExpression,
      y_expression: yExpression,
      t_min: tMin,
      t_max: tMax,
      points: 1600,
    },
    [rExpression, xExpression, yExpression, tMin, tMax],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      context.strokeStyle = palette.series[0]
      context.lineWidth = 2
      context.beginPath()

      let move = true
      for (let i = 0; i < data.x.length; i += 1) {
        const x = data.x[i]
        const y = data.y[i]
        if (x === null || y === null) {
          move = true
          continue
        }
        const px = xScale(x)
        const py = yScale(y)
        if (move) {
          context.moveTo(px, py)
          move = false
        } else {
          context.lineTo(px, py)
        }
      }
      context.stroke()
    },
    [data],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) return <Loading />

  const xs = data.x.filter((value): value is number => value !== null)
  const ys = data.y.filter((value): value is number => value !== null)
  const [xMin, xMax] = boundsOf(xs)
  const [yMin, yMax] = boundsOf(ys)

  const label = data.polar ? `r = ${rExpression}` : `(${xExpression}, ${yExpression})`

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">{label}</div>
          <div className="font-mono text-[10px] text-tertiary">
            {data.polar ? 'polar' : 'parametric'} &middot; {xs.length} points
          </div>
        </div>
      }
    />
  )
}

function Loading() {
  return (
    <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
      sampling
    </div>
  )
}
