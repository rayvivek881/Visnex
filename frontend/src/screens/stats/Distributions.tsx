import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { DistributionResponse } from '@/types/api'

type Mode = 'density' | 'cdf'

export default function Distributions({ panel }: ScreenProps) {
  const distribution = (panel.params.distribution as string) ?? 'normal'
  const parameters = (panel.params.parameters as Record<string, number>) ?? {}
  const lower = (panel.params.lower as number | null) ?? null
  const upper = (panel.params.upper as number | null) ?? null

  const [mode, setMode] = useState<Mode>('density')

  const { data, error, retry } = useFetch<DistributionResponse>(
    '/visualizations/distribution',
    { distribution, parameters, lower, upper, points: 1200 },
    [distribution, JSON.stringify(parameters), lower, upper],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return
      const series = mode === 'cdf' ? data.cdf : data.density

      if (data.discrete && mode === 'density') {
        const barWidth = Math.max(
          3,
          Math.abs(xScale(data.x[1] ?? 1) - xScale(data.x[0] ?? 0)) * 0.68,
        )
        data.x.forEach((value, index) => {
          const inside =
            (lower === null || value >= lower) && (upper === null || value <= upper)
          context.fillStyle = inside ? palette.accent : palette.edgeIdle
          const top = yScale(series[index])
          context.fillRect(xScale(value) - barWidth / 2, top, barWidth, yScale(0) - top)
        })
        return
      }

      if (lower !== null || upper !== null) {
        context.fillStyle = palette.shade
        context.beginPath()
        context.moveTo(xScale(lower ?? data.x[0]), yScale(0))
        data.x.forEach((value, index) => {
          if (lower !== null && value < lower) return
          if (upper !== null && value > upper) return
          context.lineTo(xScale(value), yScale(series[index]))
        })
        context.lineTo(xScale(upper ?? data.x[data.x.length - 1]), yScale(0))
        context.closePath()
        context.fill()
      }

      context.strokeStyle = palette.series[0]
      context.lineWidth = 2
      context.beginPath()
      data.x.forEach((value, index) => {
        const px = xScale(value)
        const py = yScale(series[index])
        if (index === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      })
      context.stroke()
    },
    [data, mode, lower, upper],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) return <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">sampling</div>

  const series = mode === 'cdf' ? data.cdf : data.density
  const [, yMax] = boundsOf(series, 0.15)

  return (
    <Plot2D
      base={{
        xMin: data.x[0],
        xMax: data.x[data.x.length - 1],
        yMin: 0,
        yMax,
      }}
      draw={draw}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          <div className="pointer-events-none font-mono text-[11px] text-primary">
            {data.name}
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-tertiary">
            &mu; = {data.mean.toFixed(3)} &middot; &sigma; = {data.std_dev.toFixed(3)}
          </div>
          {(lower !== null || upper !== null) && (
            <div className="pointer-events-none font-mono text-[10.5px] text-accentText">
              P = {data.probability.toFixed(4)}
            </div>
          )}
          <div className="flex gap-1">
            {(['density', 'cdf'] as Mode[]).map((option) => (
              <button
                key={option}
                onClick={() => setMode(option)}
                className={
                  mode === option
                    ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                    : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
                }
              >
                {option === 'density' ? (data.discrete ? 'pmf' : 'pdf') : 'cdf'}
              </button>
            ))}
          </div>
        </div>
      }
    />
  )
}
