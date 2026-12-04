import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { RandomWalkResponse } from '@/types/api'

export default function RandomWalk({ panel }: ScreenProps) {
  const steps = (panel.params.steps as number) ?? 500
  const dimensions = (panel.params.dimensions as number) ?? 1
  const seed = (panel.params.seed as number | null) ?? 7

  const { data, error, retry } = useFetch<RandomWalkResponse>(
    '/visualizations/random-walk',
    { steps, dimensions, seed },
    [steps, dimensions, seed],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      context.lineWidth = dimensions === 2 ? 1.1 : 1.6
      context.lineJoin = 'round'

      const total = data.x.length
      const segments = Math.min(total - 1, 2400)
      const stride = Math.max(1, Math.floor((total - 1) / segments))

      for (let i = 0; i + stride < total; i += stride) {
        const ratio = i / total
        const index = Math.min(
          Math.floor(ratio * palette.series.length),
          palette.series.length - 1,
        )
        context.strokeStyle = palette.series[index]
        context.beginPath()
        context.moveTo(xScale(data.x[i]), yScale(data.y[i]))
        context.lineTo(xScale(data.x[i + stride]), yScale(data.y[i + stride]))
        context.stroke()
      }

      context.fillStyle = palette.series[0]
      context.beginPath()
      context.arc(xScale(data.x[0]), yScale(data.y[0]), 4, 0, Math.PI * 2)
      context.fill()

      context.fillStyle = palette.accent
      context.beginPath()
      context.arc(
        xScale(data.x[total - 1]),
        yScale(data.y[total - 1]),
        5,
        0,
        Math.PI * 2,
      )
      context.fill()
    },
    [data, dimensions],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) return <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">simulating</div>

  const [xMin, xMax] = boundsOf(data.x, 0.05)
  const [yMin, yMax] = boundsOf(data.y, 0.12)

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          <div className="font-mono text-[11px] text-primary">
            {dimensions}D walk &middot; {steps} steps
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            final {data.final_distance.toFixed(2)} &middot; max {data.max_distance.toFixed(2)}
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">
            &radic;n = {Math.sqrt(steps).toFixed(2)}
          </div>
        </div>
      }
    />
  )
}
