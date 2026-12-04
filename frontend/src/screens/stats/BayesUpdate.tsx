import { useCallback, useEffect, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { BayesResponse } from '@/types/api'

export default function BayesUpdate({ panel }: ScreenProps) {
  const priorAlpha = (panel.params.prior_alpha as number) ?? 1
  const priorBeta = (panel.params.prior_beta as number) ?? 1
  const successes = (panel.params.successes as number) ?? 7
  const failures = (panel.params.failures as number) ?? 3

  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(true)

  const { data, error, retry } = useFetch<BayesResponse>(
    '/visualizations/bayes-update',
    { prior_alpha: priorAlpha, prior_beta: priorBeta, successes, failures },
    [priorAlpha, priorBeta, successes, failures],
  )

  const total = data?.steps.length ?? 0

  useEffect(() => {
    if (!playing || total === 0) return
    const timer = window.setInterval(() => {
      setStep((current) => {
        if (current + 1 >= total) {
          setPlaying(false)
          return current
        }
        return current + 1
      })
    }, 560)

    return () => window.clearInterval(timer)
  }, [playing, total])

  const draw = useCallback(
    ({ context, xScale, yScale, domain, palette }: PlotContext) => {
      if (!data) return

      const prior = data.steps[0]
      if (prior && step > 0) {
        context.strokeStyle = palette.edgeIdle
        context.lineWidth = 1.6
        context.beginPath()
        data.x.forEach((value, index) => {
          const px = xScale(value)
          const py = yScale(prior.density[index])
          if (index === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        })
        context.stroke()
      }

      const current = data.steps[Math.min(step, total - 1)]
      if (!current) return

      context.fillStyle = palette.shade
      context.beginPath()
      context.moveTo(xScale(data.x[0]), yScale(0))
      data.x.forEach((value, index) => context.lineTo(xScale(value), yScale(current.density[index])))
      context.lineTo(xScale(data.x[data.x.length - 1]), yScale(0))
      context.closePath()
      context.fill()

      context.strokeStyle = palette.accent
      context.lineWidth = 2.4
      context.beginPath()
      data.x.forEach((value, index) => {
        const px = xScale(value)
        const py = yScale(current.density[index])
        if (index === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      })
      context.stroke()

      context.strokeStyle = palette.ink
      context.lineWidth = 1.4
      context.setLineDash([4, 3])
      context.beginPath()
      context.moveTo(xScale(current.mean), yScale(domain.yMin))
      context.lineTo(xScale(current.mean), yScale(domain.yMax))
      context.stroke()
      context.setLineDash([])
    },
    [data, step, total],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        updating
      </div>
    )
  }

  const last = data.steps[total - 1]
  const [, yMax] = boundsOf(last?.density ?? [1], 0.15)
  const current = data.steps[Math.min(step, total - 1)]

  return (
    <Plot2D
      base={{ xMin: 0, xMax: 1, yMin: 0, yMax }}
      draw={draw}
      hint="scroll to zoom · drag to pan · double click to expand"
      overlay={
        <>
          <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
            <div className="font-mono text-[10px] text-tertiary">
              prior Beta({priorAlpha}, {priorBeta})
            </div>
            <div className="font-mono text-[11px] text-primary">
              after {current?.observations ?? 0} observations
            </div>
            <div className="font-mono text-[11px] text-accentText">
              Beta({current?.alpha.toFixed(0)}, {current?.beta.toFixed(0)}) mean{' '}
              {current?.mean.toFixed(4)}
            </div>
            <div className="font-mono text-[10px] text-tertiary">
              95% credible [{data.credible_low.toFixed(3)}, {data.credible_high.toFixed(3)}]
            </div>
          </div>

          <div className="absolute bottom-7 left-1/2 flex w-[58%] -translate-x-1/2 items-center gap-2.5">
            <button
              onClick={() => setPlaying(!playing)}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 font-mono text-[10.5px] text-primary transition-colors hover:border-strong"
            >
              {playing ? 'pause' : 'play'}
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(total - 1, 0)}
              value={step}
              onChange={(event) => {
                setPlaying(false)
                setStep(Number(event.target.value))
              }}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
            />
          </div>
        </>
      }
    />
  )
}
