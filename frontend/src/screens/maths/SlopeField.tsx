import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { SlopeFieldResponse } from '@/types/api'

export default function SlopeField({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'y - x'
  const xMin = (panel.params.x_min as number) ?? -5
  const xMax = (panel.params.x_max as number) ?? 5
  const yMin = (panel.params.y_min as number) ?? -5
  const yMax = (panel.params.y_max as number) ?? 5
  const starts = (panel.params.starts as number[][]) ?? [[0, 1], [0, -1], [0, 3]]

  const { data, error, retry } = useFetch<SlopeFieldResponse>(
    '/visualizations/slope-field',
    { expression, x_min: xMin, x_max: xMax, y_min: yMin, y_max: yMax, density: 18, starts },
    [expression, xMin, xMax, yMin, yMax, JSON.stringify(starts)],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, width, palette, progress }: PlotContext) => {
      if (!data) return

      const spacing = (width / 18) * 0.42
      context.strokeStyle = palette.edgeIdle
      context.lineWidth = 1.3

      for (const mark of data.marks) {
        const angle = Math.atan(mark.slope)
        const dx = Math.cos(angle) * spacing
        const dy = Math.sin(angle) * spacing
        const cx = xScale(mark.x)
        const cy = yScale(mark.y)

        context.beginPath()
        context.moveTo(cx - dx / 2, cy + dy / 2)
        context.lineTo(cx + dx / 2, cy - dy / 2)
        context.stroke()
      }

      data.curves.forEach((curve, index) => {
        context.strokeStyle = palette.series[index % palette.series.length]
        context.lineWidth = 2.2
        context.lineJoin = 'round'
        context.beginPath()

        const limit = Math.floor(curve.points.length * progress)
        curve.points.slice(0, Math.max(limit, 2)).forEach(([x, y], position) => {
          const px = xScale(x)
          const py = yScale(y)
          if (position === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        })
        context.stroke()

        context.fillStyle = palette.series[index % palette.series.length]
        context.beginPath()
        context.arc(xScale(curve.start[0]), yScale(curve.start[1]), 4, 0, Math.PI * 2)
        context.fill()
      })
    },
    [data],
  )

  if (error) return <PanelError message={error} onRetry={retry} />

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">dy/dx = {expression}</div>
          {data && (
            <div className="font-mono text-[10px] text-tertiary">
              {data.marks.length} slope marks &middot; {data.curves.length} solutions
            </div>
          )}
        </div>
      }
    />
  )
}
