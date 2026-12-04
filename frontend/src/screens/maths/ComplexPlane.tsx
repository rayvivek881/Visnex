import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { GridResponse } from '@/types/api'

type Mode = 'modulus' | 'phase'

export default function ComplexPlane({ panel }: ScreenProps) {
  const modulus = (panel.params.modulus_expression as string) ?? 'sqrt(x**2 + y**2)'
  const phase = (panel.params.phase_expression as string) ?? 'atan2(y, x)'
  const points = (panel.params.points as Array<{ re: number; im: number; label?: string }>) ?? []
  const xMin = (panel.params.x_min as number) ?? -4
  const xMax = (panel.params.x_max as number) ?? 4
  const yMin = (panel.params.y_min as number) ?? -4
  const yMax = (panel.params.y_max as number) ?? 4

  const [mode, setMode] = useState<Mode>('modulus')
  const expression = mode === 'modulus' ? modulus : phase

  const { data, error, retry } = useFetch<GridResponse>(
    '/visualizations/grid',
    { expression, x_min: xMin, x_max: xMax, y_min: yMin, y_max: yMax, resolution: 120 },
    [expression, xMin, xMax, yMin, yMax],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (data) {
        const rows = data.values.length
        const columns = data.values[0]?.length ?? 0
        const span = data.max - data.min || 1
        const cellWidth = Math.abs(xScale(data.x[1]) - xScale(data.x[0])) + 1
        const cellHeight = Math.abs(yScale(data.y[1]) - yScale(data.y[0])) + 1

        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < columns; column += 1) {
            const value = data.values[row][column]
            if (value === null) continue
            const ratio = (value - data.min) / span
            context.fillStyle = `hsl(${Math.round(ratio * 300)}, 62%, ${mode === 'phase' ? 58 : 46}%)`
            context.globalAlpha = 0.5
            context.fillRect(
              xScale(data.x[column]) - cellWidth / 2,
              yScale(data.y[row]) - cellHeight / 2,
              cellWidth,
              cellHeight,
            )
          }
        }
        context.globalAlpha = 1
      }

      for (const point of points) {
        context.strokeStyle = palette.ink
        context.lineWidth = 1.6
        context.beginPath()
        context.moveTo(xScale(0), yScale(0))
        context.lineTo(xScale(point.re), yScale(point.im))
        context.stroke()

        context.fillStyle = palette.accent
        context.beginPath()
        context.arc(xScale(point.re), yScale(point.im), 5, 0, Math.PI * 2)
        context.fill()
      }
    },
    [data, points, mode],
  )

  if (error) return <PanelError message={error} onRetry={retry} />

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      readout={({ x, y }) =>
        `${x.toFixed(2)} ${y < 0 ? '-' : '+'} ${Math.abs(y).toFixed(2)}i   |z| ${Math.hypot(x, y).toFixed(3)}`
      }
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          <div className="pointer-events-none font-mono text-[11px] text-primary">
            complex plane
          </div>
          <div className="flex gap-1">
            {(['modulus', 'phase'] as Mode[]).map((option) => (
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
