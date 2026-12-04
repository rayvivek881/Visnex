import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { GridResponse } from '@/types/api'

export default function InequalityRegions({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'x + y - 2'
  const comparison = (panel.params.comparison as string) ?? 'less'
  const xMin = (panel.params.x_min as number) ?? -6
  const xMax = (panel.params.x_max as number) ?? 6
  const yMin = (panel.params.y_min as number) ?? -6
  const yMax = (panel.params.y_max as number) ?? 6

  const { data, error, retry } = useFetch<GridResponse>(
    '/visualizations/grid',
    { expression, x_min: xMin, x_max: xMax, y_min: yMin, y_max: yMax, resolution: 120 },
    [expression, xMin, xMax, yMin, yMax],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      const rows = data.values.length
      const columns = data.values[0]?.length ?? 0
      const cellWidth = Math.abs(xScale(data.x[1]) - xScale(data.x[0])) + 1
      const cellHeight = Math.abs(yScale(data.y[1]) - yScale(data.y[0])) + 1

      context.fillStyle = palette.shade

      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const value = data.values[row][column]
          if (value === null) continue
          const inside = comparison === 'greater' ? value > 0 : value < 0
          if (!inside) continue

          context.fillRect(
            xScale(data.x[column]) - cellWidth / 2,
            yScale(data.y[row]) - cellHeight / 2,
            cellWidth,
            cellHeight,
          )
        }
      }

      context.strokeStyle = palette.series[0]
      context.lineWidth = 1.8
      context.beginPath()
      for (let row = 0; row < rows - 1; row += 1) {
        for (let column = 0; column < columns - 1; column += 1) {
          const a = data.values[row][column]
          const b = data.values[row][column + 1]
          if (a === null || b === null || a * b >= 0) continue
          const ratio = a / (a - b)
          const x = data.x[column] + ratio * (data.x[column + 1] - data.x[column])
          context.moveTo(xScale(x), yScale(data.y[row]))
          context.lineTo(xScale(x) + 0.8, yScale(data.y[row]) + 0.8)
        }
      }
      context.stroke()
    },
    [data, comparison],
  )

  if (error) return <PanelError message={error} onRetry={retry} />

  const sign = comparison === 'greater' ? '>' : '<'

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {expression} {sign} 0
          </div>
          <div className="font-mono text-[10px] text-tertiary">shaded region</div>
        </div>
      }
    />
  )
}
