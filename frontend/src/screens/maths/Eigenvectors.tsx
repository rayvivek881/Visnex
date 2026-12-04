import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { EigenResponse } from '@/types/api'

export default function Eigenvectors({ panel }: ScreenProps) {
  const matrix = (panel.params.matrix as number[][]) ?? [[2, 1], [1, 2]]
  const [blend, setBlend] = useState(1)

  const { data, error, retry } = useFetch<EigenResponse>(
    '/visualizations/eigen',
    { matrix },
    [JSON.stringify(matrix)],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      context.strokeStyle = palette.edgeIdle
      context.lineWidth = 1.5
      context.beginPath()
      data.circle_x.forEach((x, index) => {
        const px = xScale(x)
        const py = yScale(data.circle_y[index])
        if (index === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      })
      context.closePath()
      context.stroke()

      context.strokeStyle = palette.accent
      context.lineWidth = 2.2
      context.beginPath()
      data.circle_x.forEach((x, index) => {
        const mixedX = x + (data.image_x[index] - x) * blend
        const mixedY = data.circle_y[index] + (data.image_y[index] - data.circle_y[index]) * blend
        const px = xScale(mixedX)
        const py = yScale(mixedY)
        if (index === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      })
      context.closePath()
      context.stroke()

      data.eigen.forEach((pair, index) => {
        if (!pair.vector || pair.value === null) return
        const scale = 1 + (pair.value - 1) * blend
        const colour = palette.series[(index + 1) % palette.series.length]

        context.strokeStyle = colour
        context.fillStyle = colour
        context.lineWidth = 2.6
        context.beginPath()
        context.moveTo(xScale(-pair.vector[0] * 3), yScale(-pair.vector[1] * 3))
        context.lineTo(xScale(pair.vector[0] * 3), yScale(pair.vector[1] * 3))
        context.globalAlpha = 0.3
        context.stroke()
        context.globalAlpha = 1

        context.beginPath()
        context.moveTo(xScale(0), yScale(0))
        context.lineTo(xScale(pair.vector[0] * scale), yScale(pair.vector[1] * scale))
        context.stroke()

        context.beginPath()
        context.arc(
          xScale(pair.vector[0] * scale),
          yScale(pair.vector[1] * scale),
          5,
          0,
          Math.PI * 2,
        )
        context.fill()
      })
    },
    [data, blend],
  )

  if (error) return <PanelError message={error} onRetry={retry} />

  return (
    <Plot2D
      base={{ xMin: -4, xMax: 4, yMin: -4, yMax: 4 }}
      draw={draw}
      hint="drag the slider to apply the matrix"
      overlay={
        <>
          <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right font-mono text-[10.5px]">
            <div className="text-primary">
              [{matrix[0]?.[0]} {matrix[0]?.[1]}]
            </div>
            <div className="text-primary">
              [{matrix[1]?.[0]} {matrix[1]?.[1]}]
            </div>
            {data?.eigen.map((pair, index) =>
              pair.value === null ? (
                <div key={index} className="text-tertiary">
                  complex eigenvalue
                </div>
              ) : (
                <div key={index} className="text-accentText">
                  &lambda;{index + 1} = {pair.value.toFixed(4)}
                </div>
              ),
            )}
            {data && (
              <div className="text-tertiary">det {data.determinant.toFixed(3)}</div>
            )}
          </div>

          <div className="absolute bottom-7 left-1/2 flex w-[56%] -translate-x-1/2 items-center gap-2">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={blend}
              onChange={(event) => setBlend(Number(event.target.value))}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
            />
            <span className="font-mono text-[10px] text-tertiary">{blend.toFixed(2)}</span>
          </div>
        </>
      }
    />
  )
}
