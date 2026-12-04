import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { RegressionResponse } from '@/types/api'

export default function Regression({ panel }: ScreenProps) {
  const xs = (panel.params.x as number[]) ?? []
  const ys = (panel.params.y as number[]) ?? []
  const [showResiduals, setShowResiduals] = useState(true)

  const { data, error, retry } = useFetch<RegressionResponse>(
    '/visualizations/regression',
    { x: xs, y: ys },
    [JSON.stringify(xs), JSON.stringify(ys)],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, domain, palette }: PlotContext) => {
      if (!data) return

      if (showResiduals) {
        context.strokeStyle = palette.series[1]
        context.lineWidth = 1
        context.setLineDash([3, 3])
        xs.forEach((x, index) => {
          context.beginPath()
          context.moveTo(xScale(x), yScale(ys[index]))
          context.lineTo(xScale(x), yScale(data.predicted[index]))
          context.stroke()
        })
        context.setLineDash([])
      }

      context.strokeStyle = palette.ink
      context.lineWidth = 2
      context.beginPath()
      context.moveTo(xScale(domain.xMin), yScale(data.slope * domain.xMin + data.intercept))
      context.lineTo(xScale(domain.xMax), yScale(data.slope * domain.xMax + data.intercept))
      context.stroke()

      context.fillStyle = palette.accent
      xs.forEach((x, index) => {
        context.beginPath()
        context.arc(xScale(x), yScale(ys[index]), 4.2, 0, Math.PI * 2)
        context.fill()
      })
    },
    [data, xs, ys, showResiduals],
  )

  if (xs.length < 2) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least two points are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) return <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">fitting</div>

  const [xMin, xMax] = boundsOf(xs)
  const [yMin, yMax] = boundsOf([...ys, ...data.predicted])
  const sign = data.intercept < 0 ? '-' : '+'

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          <div className="pointer-events-none font-mono text-[11px] text-primary">
            y = {data.slope.toFixed(4)}x {sign} {Math.abs(data.intercept).toFixed(4)}
          </div>
          <div className="pointer-events-none font-mono text-[10.5px] text-accentText">
            r&sup2; = {data.r_squared.toFixed(5)}
          </div>
          <div className="pointer-events-none font-mono text-[9.5px] text-tertiary">
            r = {data.r_value.toFixed(4)} &middot; p = {data.p_value.toExponential(2)}
          </div>
          <button
            onClick={() => setShowResiduals(!showResiduals)}
            className={
              showResiduals
                ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
            }
          >
            residuals
          </button>
        </div>
      }
    />
  )
}
