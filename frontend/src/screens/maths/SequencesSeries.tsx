import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { SequenceResponse } from '@/types/api'

type Mode = 'terms' | 'partial_sums' | 'both'

export default function SequencesSeries({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? '1/n**2'
  const start = (panel.params.start as number) ?? 1
  const count = (panel.params.count as number) ?? 30

  const [mode, setMode] = useState<Mode>('both')

  const { data, error, retry } = useFetch<SequenceResponse>(
    '/visualizations/sequence',
    { expression, start, count },
    [expression, start, count],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      const dot = (x: number, y: number, colour: string, radius: number) => {
        context.fillStyle = colour
        context.beginPath()
        context.arc(xScale(x), yScale(y), radius, 0, Math.PI * 2)
        context.fill()
      }

      if (mode !== 'partial_sums') {
        context.strokeStyle = palette.series[0]
        context.lineWidth = 1.2
        for (let i = 0; i < data.n.length; i += 1) {
          const value = data.terms[i]
          if (value === null) continue
          context.beginPath()
          context.moveTo(xScale(data.n[i]), yScale(0))
          context.lineTo(xScale(data.n[i]), yScale(value))
          context.stroke()
          dot(data.n[i], value, palette.series[0], 3)
        }
      }

      if (mode !== 'terms') {
        context.strokeStyle = palette.series[1]
        context.lineWidth = 1.8
        context.beginPath()
        data.n.forEach((n, index) => {
          const px = xScale(n)
          const py = yScale(data.partial_sums[index])
          if (index === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        })
        context.stroke()
        data.n.forEach((n, index) => dot(n, data.partial_sums[index], palette.series[1], 2.5))
      }
    },
    [data, mode],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) return <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">sampling</div>

  const terms = data.terms.filter((value): value is number => value !== null)
  const pool =
    mode === 'terms' ? terms : mode === 'partial_sums' ? data.partial_sums : [...terms, ...data.partial_sums]
  const [yMin, yMax] = boundsOf([...pool, 0])

  const last = data.partial_sums[data.partial_sums.length - 1]

  return (
    <Plot2D
      base={{ xMin: start - 1, xMax: start + count, yMin, yMax }}
      draw={draw}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          <div className="pointer-events-none font-mono text-[11px] text-primary">
            a&#8345; = {expression}
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-tertiary">
            S{data.n.length} = {last.toFixed(5)}
          </div>
          <div className="flex gap-1">
            {(['terms', 'partial_sums', 'both'] as Mode[]).map((option) => (
              <button
                key={option}
                onClick={() => setMode(option)}
                className={
                  mode === option
                    ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                    : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
                }
              >
                {option.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      }
    />
  )
}
