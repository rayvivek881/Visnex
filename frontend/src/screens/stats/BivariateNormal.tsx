import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { mix } from '@/render/contour'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { BivariateNormalResponse } from '@/types/api'

export default function BivariateNormal({ panel }: ScreenProps) {
  const meanX = (panel.params.mean_x as number) ?? 0
  const meanY = (panel.params.mean_y as number) ?? 0
  const stdX = (panel.params.std_x as number) ?? 1
  const stdY = (panel.params.std_y as number) ?? 1
  const correlation = (panel.params.correlation as number) ?? 0
  const samples = (panel.params.samples as number) ?? 400
  const conditionalX = (panel.params.conditional_x as number) ?? null

  const [showSamples, setShowSamples] = useState(true)
  const [showDensity, setShowDensity] = useState(true)

  const { data, error, retry } = useFetch<BivariateNormalResponse>(
    '/visualizations/bivariate-normal',
    {
      mean_x: meanX,
      mean_y: meanY,
      std_x: stdX,
      std_y: stdY,
      correlation,
      samples,
      conditional_x: conditionalX,
    },
    [meanX, meanY, stdX, stdY, correlation, samples, conditionalX],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette, progress, domain }: PlotContext) => {
      if (!data) return

      if (showDensity) {
        const cellWidth = Math.abs(xScale(data.grid_x[1]) - xScale(data.grid_x[0])) + 1
        const cellHeight = Math.abs(yScale(data.grid_y[1]) - yScale(data.grid_y[0])) + 1
        const cold = palette.series[1]
        const warm = palette.series[0]

        for (let row = 0; row < data.density.length; row += 1) {
          for (let column = 0; column < data.density[row].length; column += 1) {
            const ratio = data.density[row][column] / data.peak_density
            if (ratio < 0.004) continue
            context.fillStyle = mix(cold, warm, Math.sqrt(ratio))
            context.globalAlpha = Math.min(0.7, Math.sqrt(ratio) * 0.85)
            context.fillRect(
              xScale(data.grid_x[column]) - cellWidth / 2,
              yScale(data.grid_y[row]) - cellHeight / 2,
              cellWidth,
              cellHeight,
            )
          }
        }
        context.globalAlpha = 1
      }

      if (showSamples) {
        context.fillStyle = palette.ink
        context.globalAlpha = 0.4
        data.samples.forEach((point) => {
          context.beginPath()
          context.arc(xScale(point[0]), yScale(point[1]), 1.7, 0, Math.PI * 2)
          context.fill()
        })
        context.globalAlpha = 1
      }

      data.ellipses.forEach((ellipse, index) => {
        const shown = Math.max(2, Math.floor(ellipse.points.length * progress))
        context.strokeStyle = palette.accent
        context.globalAlpha = 0.85 - index * 0.2
        context.lineWidth = 2 - index * 0.4
        context.beginPath()
        for (let step = 0; step < shown; step += 1) {
          const [px, py] = ellipse.points[step]
          if (step === 0) context.moveTo(xScale(px), yScale(py))
          else context.lineTo(xScale(px), yScale(py))
        }
        if (shown === ellipse.points.length) context.closePath()
        context.stroke()
        context.globalAlpha = 1

        if (shown === ellipse.points.length) {
          const top = ellipse.points.reduce((best, point) => (point[1] > best[1] ? point : best))
          context.fillStyle = palette.accent
          context.font = '9px JetBrains Mono, monospace'
          context.textAlign = 'center'
          context.globalAlpha = 0.85 - index * 0.2
          context.fillText(
            `${ellipse.sigma}σ · ${(ellipse.mass * 100).toFixed(1)}%`,
            xScale(top[0]),
            yScale(top[1]) - 5,
          )
          context.globalAlpha = 1
        }
      })

      context.strokeStyle = palette.series[2]
      context.setLineDash([5, 4])
      context.lineWidth = 1.6
      context.beginPath()
      context.moveTo(
        xScale(domain.xMin),
        yScale(data.mean_y + data.regression_slope * (domain.xMin - data.mean_x)),
      )
      context.lineTo(
        xScale(domain.xMax),
        yScale(data.mean_y + data.regression_slope * (domain.xMax - data.mean_x)),
      )
      context.stroke()
      context.setLineDash([])

      if (data.conditional) {
        const x = xScale(data.conditional.x)
        context.strokeStyle = palette.series[3]
        context.lineWidth = 1.6
        context.beginPath()
        context.moveTo(x, yScale(domain.yMin))
        context.lineTo(x, yScale(domain.yMax))
        context.stroke()

        const peak = Math.max(...data.conditional.density) || 1
        const reach = 58
        context.strokeStyle = palette.series[3]
        context.lineWidth = 2
        context.beginPath()
        data.conditional.density.forEach((value, index) => {
          const px = x + (value / peak) * reach
          const py = yScale(data.grid_y[index])
          if (index === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        })
        context.stroke()

        context.fillStyle = palette.series[3]
        context.beginPath()
        context.arc(x, yScale(data.conditional.mean), 4, 0, Math.PI * 2)
        context.fill()
      }

      context.fillStyle = palette.ink
      context.strokeStyle = palette.surface
      context.lineWidth = 2
      context.beginPath()
      context.arc(xScale(data.mean_x), yScale(data.mean_y), 4.5, 0, Math.PI * 2)
      context.fill()
      context.stroke()
    },
    [data, showDensity, showSamples],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        sampling
      </div>
    )

  return (
    <Plot2D
      base={{ xMin: data.x_min, xMax: data.x_max, yMin: data.y_min, yMax: data.y_max }}
      draw={draw}
      readout={(probe) => `x ${probe.x.toFixed(3)}   y ${probe.y.toFixed(3)}`}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div className="pointer-events-none font-mono text-[10.5px] text-primary">
            &rho; = {data.correlation.toFixed(3)}
          </div>
          <div className="pointer-events-none font-mono text-[9.5px] text-tertiary">
            &mu; ({data.mean_x}, {data.mean_y}) &middot; &sigma; ({data.std_x}, {data.std_y})
          </div>
          <div className="pointer-events-none font-mono text-[9.5px] text-tertiary">
            cov {data.covariance[0][1].toFixed(3)} &middot; slope{' '}
            {data.regression_slope.toFixed(3)}
          </div>
          {data.conditional && (
            <div
              className="pointer-events-none font-mono text-[9.5px]"
              style={{ color: 'currentColor' }}
            >
              y | x={data.conditional.x} &sim; N({data.conditional.mean.toFixed(3)},{' '}
              {data.conditional.std.toFixed(3)}&sup2;)
            </div>
          )}
          <div className="mt-1 flex gap-1">
            <button
              onClick={() => setShowDensity(!showDensity)}
              className={
                showDensity
                  ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                  : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
              }
            >
              density
            </button>
            <button
              onClick={() => setShowSamples(!showSamples)}
              className={
                showSamples
                  ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                  : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
              }
            >
              samples
            </button>
          </div>
        </div>
      }
    />
  )
}
