import { useCallback, useState } from 'react'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { ScreenProps } from '@/registry/screenRegistry'

const UNIT_SQUARE: Array<[number, number]> = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
]

export default function MatrixTransform({ panel }: ScreenProps) {
  const matrix = (panel.params.matrix as number[][]) ?? [
    [2, 1],
    [1, 2],
  ]
  const shape = (panel.params.shape as Array<[number, number]>) ?? UNIT_SQUARE

  const [t, setT] = useState(1)

  const a = matrix[0]?.[0] ?? 1
  const b = matrix[0]?.[1] ?? 0
  const c = matrix[1]?.[0] ?? 0
  const d = matrix[1]?.[1] ?? 1
  const determinant = a * d - b * c

  const apply = useCallback(
    ([x, y]: [number, number], amount: number): [number, number] => {
      const mixA = 1 + (a - 1) * amount
      const mixB = b * amount
      const mixC = c * amount
      const mixD = 1 + (d - 1) * amount
      return [mixA * x + mixB * y, mixC * x + mixD * y]
    },
    [a, b, c, d],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      const outline = (points: Array<[number, number]>, colour: string, fill: boolean) => {
        context.strokeStyle = colour
        context.fillStyle = colour
        context.lineWidth = 1.8
        context.beginPath()
        points.forEach(([x, y], index) => {
          if (index === 0) context.moveTo(xScale(x), yScale(y))
          else context.lineTo(xScale(x), yScale(y))
        })
        context.closePath()
        if (fill) {
          context.globalAlpha = 0.18
          context.fill()
          context.globalAlpha = 1
        }
        context.stroke()
      }

      outline(shape, palette.edgeIdle, false)
      outline(
        shape.map((point) => apply(point, t)),
        palette.accent,
        true,
      )

      const basis: Array<[[number, number], string]> = [
        [apply([1, 0], t), palette.series[0]],
        [apply([0, 1], t), palette.series[1]],
      ]

      for (const [[x, y], colour] of basis) {
        context.strokeStyle = colour
        context.fillStyle = colour
        context.lineWidth = 2.4
        context.beginPath()
        context.moveTo(xScale(0), yScale(0))
        context.lineTo(xScale(x), yScale(y))
        context.stroke()

        const angle = Math.atan2(yScale(y) - yScale(0), xScale(x) - xScale(0))
        context.beginPath()
        context.moveTo(xScale(x), yScale(y))
        context.lineTo(xScale(x) - 9 * Math.cos(angle - 0.4), yScale(y) - 9 * Math.sin(angle - 0.4))
        context.lineTo(xScale(x) - 9 * Math.cos(angle + 0.4), yScale(y) - 9 * Math.sin(angle + 0.4))
        context.closePath()
        context.fill()
      }
    },
    [shape, apply, t],
  )

  return (
    <Plot2D
      base={{ xMin: -4, xMax: 4, yMin: -4, yMax: 4 }}
      draw={draw}
      hint="drag the slider to apply the transform"
      overlay={
        <>
          <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right font-mono text-[10.5px]">
            <div className="text-primary">
              [{a} {b}]
            </div>
            <div className="text-primary">
              [{c} {d}]
            </div>
            <div className="text-accentText">det = {determinant.toFixed(3)}</div>
            <div className="text-tertiary">
              area &times; {Math.abs(determinant).toFixed(2)}
            </div>
          </div>
          <div className="absolute bottom-7 left-1/2 flex w-[60%] -translate-x-1/2 items-center gap-2">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={t}
              onChange={(event) => setT(Number(event.target.value))}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
            />
            <span className="font-mono text-[10px] text-tertiary">{t.toFixed(2)}</span>
          </div>
        </>
      }
    />
  )
}
