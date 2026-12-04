import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { RiemannResponse } from '@/types/api'

export default function RiemannSums({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'x**2'
  const lower = (panel.params.lower as number) ?? 0
  const upper = (panel.params.upper as number) ?? 2
  const counts = (panel.params.counts as number[]) ?? [2, 4, 8, 16, 32, 64, 128]
  const [rule, setRule] = useState((panel.params.rule as string) ?? 'midpoint')
  const [step, setStep] = useState(0)

  const { data, error, retry } = useFetch<RiemannResponse>(
    '/visualizations/riemann',
    { expression, lower, upper, counts, rule },
    [expression, lower, upper, JSON.stringify(counts), rule],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return
      const partition = data.partitions[Math.min(step, data.partitions.length - 1)]

      if (partition) {
        partition.heights.forEach((height, index) => {
          if (height === null) return
          const left = partition.edges[index]
          const right =
            data.rule === 'trapezoid' ? partition.edges[index + 1] : left + partition.width
          const x = data.rule === 'midpoint' ? left - partition.width / 2 : left

          context.fillStyle = palette.accent
          context.globalAlpha = 0.34
          const top = yScale(height)
          context.fillRect(xScale(x), top, xScale(x + (right - left)) - xScale(x), yScale(0) - top)
          context.globalAlpha = 1

          context.strokeStyle = palette.accent
          context.lineWidth = 1
          context.strokeRect(xScale(x), top, xScale(x + (right - left)) - xScale(x), yScale(0) - top)
        })
      }

      context.strokeStyle = palette.ink
      context.lineWidth = 2.2
      context.beginPath()
      let move = true
      data.x.forEach((x, index) => {
        const y = data.y[index]
        if (y === null) {
          move = true
          return
        }
        const px = xScale(x)
        const py = yScale(y)
        if (move) {
          context.moveTo(px, py)
          move = false
        } else {
          context.lineTo(px, py)
        }
      })
      context.stroke()
    },
    [data, step],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        integrating
      </div>
    )
  }

  const real = data.y.filter((value): value is number => value !== null)
  const [yMin, yMax] = boundsOf([...real, 0], 0.15)
  const partition = data.partitions[Math.min(step, data.partitions.length - 1)]

  return (
    <Plot2D
      base={{ xMin: data.x[0], xMax: data.x[data.x.length - 1], yMin, yMax }}
      draw={draw}
      hint="scroll to zoom · drag to pan · double click to expand"
      overlay={
        <>
          <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
            <div className="pointer-events-none font-mono text-[10.5px] text-tertiary">
              exact {data.exact.toFixed(6)}
            </div>
            <div className="pointer-events-none font-mono text-[12px] text-primary">
              n = {partition?.count} &rarr; {partition?.total.toFixed(6)}
            </div>
            <div className="pointer-events-none font-mono text-[10.5px] text-accentText">
              error {partition?.error.toExponential(2)}
            </div>
            <div className="flex gap-1">
              {['left', 'midpoint', 'right', 'trapezoid'].map((option) => (
                <button
                  key={option}
                  onClick={() => setRule(option)}
                  className={
                    rule === option
                      ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                      : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
                  }
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="absolute bottom-7 left-1/2 flex w-[58%] -translate-x-1/2 items-center gap-2.5">
            <span className="font-mono text-[10px] text-tertiary">rectangles</span>
            <input
              type="range"
              min={0}
              max={Math.max(data.partitions.length - 1, 0)}
              value={step}
              onChange={(event) => setStep(Number(event.target.value))}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
            />
          </div>
        </>
      }
    />
  )
}
