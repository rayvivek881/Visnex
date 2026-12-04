import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { JointResponse } from '@/types/api'

const PADDING = { top: 74, right: 76, bottom: 30, left: 54 }

export default function JointDistribution({ panel }: ScreenProps) {
  const xs = (panel.params.x as number[]) ?? []
  const ys = (panel.params.y as number[]) ?? []

  const { data, error, retry } = useFetch<JointResponse>(
    '/visualizations/joint-distribution',
    { x: xs, y: ys, bins: 22 },
    [JSON.stringify(xs), JSON.stringify(ys)],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, width, height, palette }: PlotContext) => {
      if (!data) return

      context.fillStyle = palette.accent
      context.globalAlpha = 0.6
      data.x.forEach((x, index) => {
        context.beginPath()
        context.arc(xScale(x), yScale(data.y[index]), 3.4, 0, Math.PI * 2)
        context.fill()
      })
      context.globalAlpha = 1

      const topPeak = Math.max(...data.x_counts, 1)
      const topHeight = PADDING.top - 22
      context.fillStyle = palette.series[1]
      context.globalAlpha = 0.72
      data.x_counts.forEach((count, index) => {
        const left = xScale(data.x_edges[index])
        const right = xScale(data.x_edges[index + 1])
        const barHeight = (count / topPeak) * topHeight
        context.fillRect(left + 0.5, 14 + topHeight - barHeight, Math.max(right - left - 1, 1), barHeight)
      })

      const sidePeak = Math.max(...data.y_counts, 1)
      const sideWidth = PADDING.right - 20
      data.y_counts.forEach((count, index) => {
        const top = yScale(data.y_edges[index + 1])
        const bottom = yScale(data.y_edges[index])
        const barWidth = (count / sidePeak) * sideWidth
        context.fillRect(width - PADDING.right + 10, top + 0.5, barWidth, Math.max(bottom - top - 1, 1))
      })
      context.globalAlpha = 1

      context.strokeStyle = palette.ink
      context.lineWidth = 1.2
      context.setLineDash([4, 3])
      context.beginPath()
      context.moveTo(xScale(data.x_mean), PADDING.top)
      context.lineTo(xScale(data.x_mean), height - PADDING.bottom)
      context.moveTo(PADDING.left, yScale(data.y_mean))
      context.lineTo(width - PADDING.right, yScale(data.y_mean))
      context.stroke()
      context.setLineDash([])
    },
    [data],
  )

  if (xs.length < 3) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least three points are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />

  const [xMin, xMax] = boundsOf(xs)
  const [yMin, yMax] = boundsOf(ys)

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      padding={PADDING}
      overlay={
        data ? (
          <div className="pointer-events-none absolute left-14 top-3 space-y-0.5">
            <div className="font-mono text-[11px] text-primary">
              r = {data.correlation.toFixed(4)}
            </div>
            <div className="font-mono text-[10px] text-tertiary">
              {Math.abs(data.correlation) < 0.2
                ? 'little linear relationship'
                : data.correlation > 0
                  ? 'positive relationship'
                  : 'negative relationship'}
            </div>
          </div>
        ) : undefined
      }
    />
  )
}
