import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { GridResponse } from '@/types/api'

type Mode = 'heatmap' | 'contour' | 'both'

function blend(ratio: number, cold: string, warm: string): string {
  const parse = (hex: string) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
  const [r1, g1, b1] = parse(cold)
  const [r2, g2, b2] = parse(warm)
  const t = Math.min(Math.max(ratio, 0), 1)

  return `rgb(${Math.round(r1 + (r2 - r1) * t)}, ${Math.round(g1 + (g2 - g1) * t)}, ${Math.round(b1 + (b2 - b1) * t)})`
}

export default function ContourHeatmap({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'sin(x)*cos(y)'
  const xMin = (panel.params.x_min as number) ?? -5
  const xMax = (panel.params.x_max as number) ?? 5
  const yMin = (panel.params.y_min as number) ?? -5
  const yMax = (panel.params.y_max as number) ?? 5

  const [mode, setMode] = useState<Mode>((panel.active_variant as Mode) ?? 'both')

  const { data, error, retry } = useFetch<GridResponse>(
    '/visualizations/grid',
    { expression, x_min: xMin, x_max: xMax, y_min: yMin, y_max: yMax, resolution: 130 },
    [expression, xMin, xMax, yMin, yMax],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      const rows = data.values.length
      const columns = data.values[0]?.length ?? 0
      const span = data.max - data.min || 1
      const cold = palette.series[1]
      const warm = palette.series[0]

      if (mode !== 'contour') {
        const cellWidth = Math.abs(xScale(data.x[1]) - xScale(data.x[0])) + 1
        const cellHeight = Math.abs(yScale(data.y[1]) - yScale(data.y[0])) + 1

        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < columns; column += 1) {
            const value = data.values[row][column]
            if (value === null) continue
            context.fillStyle = blend((value - data.min) / span, cold, warm)
            context.fillRect(
              xScale(data.x[column]) - cellWidth / 2,
              yScale(data.y[row]) - cellHeight / 2,
              cellWidth,
              cellHeight,
            )
          }
        }
      }

      if (mode !== 'heatmap') {
        const levels = 9
        context.lineWidth = 1
        for (let index = 1; index < levels; index += 1) {
          const level = data.min + (span * index) / levels
          context.strokeStyle =
            mode === 'both' ? 'rgba(255,255,255,0.45)' : palette.series[0]
          context.beginPath()

          for (let row = 0; row < rows - 1; row += 1) {
            for (let column = 0; column < columns - 1; column += 1) {
              const a = data.values[row][column]
              const b = data.values[row][column + 1]
              const c = data.values[row + 1][column]
              if (a === null) continue

              if (b !== null && (a - level) * (b - level) < 0) {
                const ratio = (a - level) / (a - b)
                const x = data.x[column] + ratio * (data.x[column + 1] - data.x[column])
                context.moveTo(xScale(x), yScale(data.y[row]))
                context.lineTo(xScale(x) + 0.7, yScale(data.y[row]) + 0.7)
              }
              if (c !== null && (a - level) * (c - level) < 0) {
                const ratio = (a - level) / (a - c)
                const y = data.y[row] + ratio * (data.y[row + 1] - data.y[row])
                context.moveTo(xScale(data.x[column]), yScale(y))
                context.lineTo(xScale(data.x[column]) + 0.7, yScale(y) + 0.7)
              }
            }
          }
          context.stroke()
        }
      }
    },
    [data, mode],
  )

  if (error) return <PanelError message={error} onRetry={retry} />

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          <div className="pointer-events-none font-mono text-[11px] text-primary">
            {expression}
          </div>
          {data && (
            <div className="pointer-events-none font-mono text-[10px] text-tertiary">
              [{data.min.toFixed(2)}, {data.max.toFixed(2)}]
            </div>
          )}
          <div className="flex gap-1">
            {(['heatmap', 'contour', 'both'] as Mode[]).map((option) => (
              <button
                key={option}
                onClick={() => setMode(option)}
                className={
                  mode === option
                    ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                    : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
                }
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      }
    />
  )
}
