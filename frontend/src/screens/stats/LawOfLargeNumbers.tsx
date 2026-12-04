import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { LargeNumbersResponse } from '@/types/api'

export default function LawOfLargeNumbers({ panel }: ScreenProps) {
  const population = (panel.params.population as string) ?? 'dice'
  const trials = (panel.params.trials as number) ?? 3000
  const parameter = (panel.params.parameter as number) ?? 0.5

  const { data, error, retry } = useFetch<LargeNumbersResponse>(
    '/visualizations/law-of-large-numbers',
    { population, trials, parameter, seed: 3 },
    [population, trials, parameter],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, domain, palette, progress }: PlotContext) => {
      if (!data) return

      context.strokeStyle = palette.ink
      context.lineWidth = 1.5
      context.setLineDash([5, 4])
      context.beginPath()
      context.moveTo(xScale(domain.xMin), yScale(data.expected))
      context.lineTo(xScale(domain.xMax), yScale(data.expected))
      context.stroke()
      context.setLineDash([])

      context.strokeStyle = palette.accent
      context.lineWidth = 1.8
      context.lineJoin = 'round'
      context.beginPath()

      const limit = Math.max(2, Math.floor(data.n.length * progress))
      for (let index = 0; index < limit; index += 1) {
        const px = xScale(data.n[index])
        const py = yScale(data.running_mean[index])
        if (index === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      }
      context.stroke()
    },
    [data],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        rolling
      </div>
    )
  }

  const early = data.running_mean.slice(0, Math.max(5, Math.floor(data.running_mean.length * 0.04)))
  const [yMin, yMax] = boundsOf([...early, ...data.running_mean.slice(-40), data.expected], 0.1)

  return (
    <Plot2D
      base={{ xMin: 1, xMax: data.n[data.n.length - 1], yMin, yMax }}
      draw={draw}
      readout={({ x }) => `after ${Math.round(x)} trials`}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          <div className="font-mono text-[11px] text-primary">{data.population}</div>
          <div className="font-mono text-[10px] text-tertiary">
            expected {data.expected.toFixed(4)}
          </div>
          <div className="font-mono text-[12px] text-accentText">
            running {data.final.toFixed(4)}
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            off by {Math.abs(data.final - data.expected).toFixed(4)}
          </div>
        </div>
      }
    />
  )
}
