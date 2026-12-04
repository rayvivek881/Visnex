import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { AreaTangentResponse } from '@/types/api'

export default function AreaTangent({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'x**2'
  const xMin = (panel.params.x_min as number) ?? -4
  const xMax = (panel.params.x_max as number) ?? 4
  const areaFrom = (panel.params.area_from as number | null) ?? null
  const areaTo = (panel.params.area_to as number | null) ?? null
  const tangentAt = (panel.params.tangent_at as number | null) ?? null

  const { data, error, retry } = useFetch<AreaTangentResponse>(
    '/visualizations/area-tangent',
    {
      expression,
      x_min: xMin,
      x_max: xMax,
      area_from: areaFrom,
      area_to: areaTo,
      tangent_at: tangentAt,
      points: 1200,
    },
    [expression, xMin, xMax, areaFrom, areaTo, tangentAt],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, domain, palette }: PlotContext) => {
      if (!data) return

      if (data.area_from !== null && data.area_to !== null) {
        context.fillStyle = palette.shade
        context.beginPath()
        context.moveTo(xScale(data.area_from), yScale(0))
        for (let i = 0; i < data.x.length; i += 1) {
          const y = data.y[i]
          if (y === null) continue
          if (data.x[i] < data.area_from || data.x[i] > data.area_to) continue
          context.lineTo(xScale(data.x[i]), yScale(y))
        }
        context.lineTo(xScale(data.area_to), yScale(0))
        context.closePath()
        context.fill()
      }

      context.strokeStyle = palette.series[0]
      context.lineWidth = 2
      context.beginPath()
      let move = true
      for (let i = 0; i < data.x.length; i += 1) {
        const y = data.y[i]
        if (y === null) {
          move = true
          continue
        }
        const px = xScale(data.x[i])
        const py = yScale(y)
        if (move) {
          context.moveTo(px, py)
          move = false
        } else {
          context.lineTo(px, py)
        }
      }
      context.stroke()

      if (data.tangent) {
        const { slope, intercept, x, y } = data.tangent
        context.strokeStyle = palette.series[1]
        context.lineWidth = 1.6
        context.setLineDash([5, 4])
        context.beginPath()
        context.moveTo(xScale(domain.xMin), yScale(slope * domain.xMin + intercept))
        context.lineTo(xScale(domain.xMax), yScale(slope * domain.xMax + intercept))
        context.stroke()
        context.setLineDash([])

        context.fillStyle = palette.series[1]
        context.beginPath()
        context.arc(xScale(x), yScale(y), 4.5, 0, Math.PI * 2)
        context.fill()
      }
    },
    [data],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) return <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">sampling</div>

  const ys = data.y.filter((value): value is number => value !== null)
  const [yLow, yHigh] = boundsOf([...ys, 0])

  return (
    <Plot2D
      base={{ xMin, xMax, yMin: yLow, yMax: yHigh }}
      draw={draw}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          <div className="font-mono text-[11px] text-primary">y = {expression}</div>
          {data.area !== null && (
            <div className="font-mono text-[10.5px] text-accentText">
              area = {data.area.toFixed(4)}
            </div>
          )}
          {data.tangent && (
            <div className="font-mono text-[10px] text-tertiary">
              slope at x={data.tangent.x} is {data.tangent.slope.toFixed(3)}
            </div>
          )}
        </div>
      }
    />
  )
}
