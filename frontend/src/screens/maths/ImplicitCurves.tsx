import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { GridResponse } from '@/types/api'

export default function ImplicitCurves({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'x**2 + y**2 - 9'
  const xMin = (panel.params.x_min as number) ?? -6
  const xMax = (panel.params.x_max as number) ?? 6
  const yMin = (panel.params.y_min as number) ?? -6
  const yMax = (panel.params.y_max as number) ?? 6

  const { data, error, retry } = useFetch<GridResponse>(
    '/visualizations/grid',
    { expression, x_min: xMin, x_max: xMax, y_min: yMin, y_max: yMax, resolution: 140 },
    [expression, xMin, xMax, yMin, yMax],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      context.strokeStyle = palette.series[0]
      context.lineWidth = 2
      context.lineCap = 'round'
      context.beginPath()

      const rows = data.values.length
      const columns = data.values[0]?.length ?? 0

      for (let row = 0; row < rows - 1; row += 1) {
        for (let column = 0; column < columns - 1; column += 1) {
          const a = data.values[row][column]
          const b = data.values[row][column + 1]
          const c = data.values[row + 1][column]
          if (a === null) continue

          if (b !== null && a * b < 0) {
            const ratio = a / (a - b)
            const x = data.x[column] + ratio * (data.x[column + 1] - data.x[column])
            context.moveTo(xScale(x), yScale(data.y[row]))
            context.lineTo(xScale(x) + 0.8, yScale(data.y[row]) + 0.8)
          }

          if (c !== null && a * c < 0) {
            const ratio = a / (a - c)
            const y = data.y[row] + ratio * (data.y[row + 1] - data.y[row])
            context.moveTo(xScale(data.x[column]), yScale(y))
            context.lineTo(xScale(data.x[column]) + 0.8, yScale(y) + 0.8)
          }
        }
      }

      context.stroke()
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
          <div className="font-mono text-[11px] text-primary">{expression} = 0</div>
          <div className="font-mono text-[10px] text-tertiary">implicit curve</div>
        </div>
      }
    />
  )
}
