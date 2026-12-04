import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { FieldResponse } from '@/types/api'

export default function VectorsField({ panel }: ScreenProps) {
  const u = (panel.params.u_expression as string) ?? '-y'
  const v = (panel.params.v_expression as string) ?? 'x'
  const xMin = (panel.params.x_min as number) ?? -5
  const xMax = (panel.params.x_max as number) ?? 5
  const yMin = (panel.params.y_min as number) ?? -5
  const yMax = (panel.params.y_max as number) ?? 5

  const { data, error, retry } = useFetch<FieldResponse>(
    '/visualizations/field',
    { u_expression: u, v_expression: v, x_min: xMin, x_max: xMax, y_min: yMin, y_max: yMax, density: 18 },
    [u, v, xMin, xMax, yMin, yMax],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, domain, width, palette }: PlotContext) => {
      if (!data) return

      const spacing = (width * (1 / 18)) * 0.82
      const maximum = data.max_magnitude || 1

      for (const arrow of data.arrows) {
        if (arrow.magnitude === 0) continue
        const ratio = arrow.magnitude / maximum
        const length = spacing * Math.min(0.46 + ratio * 0.54, 1)

        const scaleX = (domain.xMax - domain.xMin) / width
        const unitU = (arrow.u / arrow.magnitude) * length * scaleX
        const unitV = (arrow.v / arrow.magnitude) * length * scaleX

        const x1 = xScale(arrow.x - unitU / 2)
        const y1 = yScale(arrow.y - unitV / 2)
        const x2 = xScale(arrow.x + unitU / 2)
        const y2 = yScale(arrow.y + unitV / 2)

        const index = Math.min(Math.floor(ratio * palette.series.length), palette.series.length - 1)
        context.strokeStyle = palette.series[index]
        context.fillStyle = palette.series[index]
        context.lineWidth = 1.3

        context.beginPath()
        context.moveTo(x1, y1)
        context.lineTo(x2, y2)
        context.stroke()

        const angle = Math.atan2(y2 - y1, x2 - x1)
        const head = 5
        context.beginPath()
        context.moveTo(x2, y2)
        context.lineTo(x2 - head * Math.cos(angle - 0.4), y2 - head * Math.sin(angle - 0.4))
        context.lineTo(x2 - head * Math.cos(angle + 0.4), y2 - head * Math.sin(angle + 0.4))
        context.closePath()
        context.fill()
      }
    },
    [data],
  )

  if (error) return <PanelError message={error} onRetry={retry} />

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            F = ({u}, {v})
          </div>
          {data && (
            <div className="font-mono text-[10px] text-tertiary">
              {data.arrows.length} vectors &middot; max |F| = {data.max_magnitude.toFixed(2)}
            </div>
          )}
        </div>
      }
    />
  )
}
