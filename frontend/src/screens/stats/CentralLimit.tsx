import { useCallback, useEffect, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { CentralLimitResponse } from '@/types/api'

export default function CentralLimit({ panel }: ScreenProps) {
  const population = (panel.params.population as string) ?? 'dice'
  const sizes = (panel.params.sample_sizes as number[]) ?? [1, 2, 5, 10, 30, 100]

  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(true)

  const { data, error, retry } = useFetch<CentralLimitResponse>(
    '/visualizations/central-limit',
    { population, sample_sizes: sizes, trials: 4000, seed: 7 },
    [population, JSON.stringify(sizes)],
  )

  const total = data?.stages.length ?? 0

  useEffect(() => {
    if (!playing || total === 0) return
    const timer = window.setInterval(() => {
      setStage((current) => {
        if (current + 1 >= total) {
          setPlaying(false)
          return current
        }
        return current + 1
      })
    }, 1100)

    return () => window.clearInterval(timer)
  }, [playing, total])

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return
      const current = data.stages[Math.min(stage, total - 1)]
      if (!current) return

      const peak = Math.max(...current.counts) || 1

      current.counts.forEach((count, index) => {
        const left = xScale(current.edges[index])
        const right = xScale(current.edges[index + 1])
        const top = yScale(count / peak)
        context.fillStyle = palette.accent
        context.globalAlpha = 0.86
        context.fillRect(left + 0.5, top, Math.max(right - left - 1, 1), yScale(0) - top)
      })
      context.globalAlpha = 1

      context.strokeStyle = palette.series[1]
      context.lineWidth = 1.6
      context.setLineDash([5, 4])
      context.beginPath()
      context.moveTo(xScale(data.population_mean), yScale(0))
      context.lineTo(xScale(data.population_mean), yScale(1.05))
      context.stroke()
      context.setLineDash([])
    },
    [data, stage, total],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        sampling
      </div>
    )
  }

  const current = data.stages[Math.min(stage, total - 1)]
  const allEdges = data.stages.flatMap((item) => item.edges)
  const [xMin, xMax] = boundsOf(allEdges, 0.04)
  const theory = data.population_std_dev / Math.sqrt(current.sample_size)

  return (
    <Plot2D
      base={{ xMin, xMax, yMin: 0, yMax: 1.12 }}
      draw={draw}
      hint="scroll to zoom · drag to pan · double click to expand"
      overlay={
        <>
          <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
            <div className="font-mono text-[11px] text-primary">
              {data.population} population
            </div>
            <div className="font-mono text-[13px] text-accentText">
              n = {current.sample_size}
            </div>
            <div className="font-mono text-[10px] text-tertiary">
              spread {current.std_dev.toFixed(4)}
            </div>
            <div className="font-mono text-[10px] text-tertiary">
              &sigma;/&radic;n = {theory.toFixed(4)}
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
              value={stage}
              onChange={(event) => {
                setPlaying(false)
                setStage(Number(event.target.value))
              }}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
            />
          </div>
        </>
      }
    />
  )
}
