import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { MonteCarloResponse } from '@/types/api'

type View = 'points' | 'estimate'

export default function MonteCarlo({ panel }: ScreenProps) {
  const samples = (panel.params.samples as number) ?? 4000
  const [view, setView] = useState<View>('points')

  const { data, error, retry } = useFetch<MonteCarloResponse>(
    '/visualizations/monte-carlo',
    { target: 'pi', samples, seed: 42 },
    [samples],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette, progress }: PlotContext) => {
      if (!data) return

      if (view === 'points') {
        context.strokeStyle = palette.ink
        context.lineWidth = 1.8
        context.beginPath()
        for (let step = 0; step <= 90; step += 1) {
          const angle = (step / 90) * (Math.PI / 2)
          const px = xScale(Math.cos(angle))
          const py = yScale(Math.sin(angle))
          if (step === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        }
        context.stroke()

        const limit = Math.floor(data.x.length * progress)
        for (let index = 0; index < limit; index += 1) {
          context.fillStyle = data.inside[index] ? palette.accent : palette.edgeIdle
          context.globalAlpha = data.inside[index] ? 0.72 : 0.5
          context.beginPath()
          context.arc(xScale(data.x[index]), yScale(data.y[index]), 1.9, 0, Math.PI * 2)
          context.fill()
        }
        context.globalAlpha = 1
        return
      }

      context.strokeStyle = palette.ink
      context.lineWidth = 1.5
      context.setLineDash([5, 4])
      context.beginPath()
      context.moveTo(xScale(data.n[0]), yScale(data.exact))
      context.lineTo(xScale(data.n[data.n.length - 1]), yScale(data.exact))
      context.stroke()
      context.setLineDash([])

      context.strokeStyle = palette.accent
      context.lineWidth = 1.8
      context.beginPath()
      const limit = Math.max(2, Math.floor(data.n.length * progress))
      for (let index = 0; index < limit; index += 1) {
        const px = xScale(data.n[index])
        const py = yScale(data.estimate[index])
        if (index === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      }
      context.stroke()
    },
    [data, view],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        throwing darts
      </div>
    )
  }

  const base =
    view === 'points'
      ? { xMin: -0.04, xMax: 1.04, yMin: -0.04, yMax: 1.04 }
      : { xMin: 1, xMax: data.n[data.n.length - 1], yMin: 2.6, yMax: 3.7 }

  return (
    <Plot2D
      base={base}
      draw={draw}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          <div className="pointer-events-none font-mono text-[12px] text-accentText">
            &pi; &asymp; {data.final.toFixed(5)}
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-tertiary">
            exact {data.exact.toFixed(5)} &middot; off by{' '}
            {Math.abs(data.final - data.exact).toFixed(5)}
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-tertiary">
            {data.samples.toLocaleString()} samples
          </div>
          <div className="flex gap-1">
            {(['points', 'estimate'] as View[]).map((option) => (
              <button
                key={option}
                onClick={() => setView(option)}
                className={
                  view === option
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
