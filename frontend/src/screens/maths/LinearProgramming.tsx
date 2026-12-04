import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { LinearProgramResponse } from '@/types/api'

interface Constraint {
  a: number
  b: number
  sign: string
  rhs: number
}

export default function LinearProgramming({ panel }: ScreenProps) {
  const objective = (panel.params.objective as number[]) ?? [3, 5]
  const constraints = (panel.params.constraints as Constraint[]) ?? []
  const maximise = (panel.params.maximise as boolean) ?? true

  const { data, error, retry } = useFetch<LinearProgramResponse>(
    '/visualizations/linear-program',
    { objective, constraints, maximise },
    [JSON.stringify(objective), JSON.stringify(constraints), maximise],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, domain, palette, progress }: PlotContext) => {
      if (!data) return

      if (data.corners.length > 2) {
        context.fillStyle = palette.accent
        context.globalAlpha = 0.18 * progress
        context.beginPath()
        data.corners.forEach(([x, y], index) => {
          const px = xScale(x)
          const py = yScale(y)
          if (index === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        })
        context.closePath()
        context.fill()
        context.globalAlpha = 1

        context.strokeStyle = palette.accent
        context.lineWidth = 2
        context.stroke()
      }

      constraints.forEach((constraint, index) => {
        context.strokeStyle = palette.series[(index + 1) % palette.series.length]
        context.lineWidth = 1.3
        context.setLineDash([5, 4])
        context.beginPath()

        if (Math.abs(constraint.b) > 1e-9) {
          const y1 = (constraint.rhs - constraint.a * domain.xMin) / constraint.b
          const y2 = (constraint.rhs - constraint.a * domain.xMax) / constraint.b
          context.moveTo(xScale(domain.xMin), yScale(y1))
          context.lineTo(xScale(domain.xMax), yScale(y2))
        } else if (Math.abs(constraint.a) > 1e-9) {
          const x = constraint.rhs / constraint.a
          context.moveTo(xScale(x), yScale(domain.yMin))
          context.lineTo(xScale(x), yScale(domain.yMax))
        }

        context.stroke()
        context.setLineDash([])
      })

      data.corners.forEach(([x, y]) => {
        context.fillStyle = palette.accent
        context.beginPath()
        context.arc(xScale(x), yScale(y), 3.8, 0, Math.PI * 2)
        context.fill()
      })

      if (data.optimum) {
        const [x, y] = data.optimum
        context.fillStyle = palette.series[2]
        context.beginPath()
        context.arc(xScale(x), yScale(y), 7, 0, Math.PI * 2)
        context.fill()
        context.strokeStyle = palette.surface
        context.lineWidth = 2
        context.stroke()
      }
    },
    [data, constraints],
  )

  if (error) return <PanelError message={error} onRetry={retry} />

  const limit = Math.max(
    8,
    ...(data?.corners.flat() ?? [8]).map((value) => Math.abs(value) * 1.25),
  )

  return (
    <Plot2D
      base={{ xMin: -limit * 0.08, xMax: limit, yMin: -limit * 0.08, yMax: limit }}
      draw={draw}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          <div className="font-mono text-[11px] text-primary">
            {maximise ? 'max' : 'min'} {objective[0]}x + {objective[1]}y
          </div>
          {data?.optimum && (
            <>
              <div className="font-mono text-[10.5px] text-accentText">
                x = {data.optimum[0].toFixed(3)}, y = {data.optimum[1].toFixed(3)}
              </div>
              <div className="font-mono text-[11px] text-primary">
                value {data.objective_value?.toFixed(3)}
              </div>
            </>
          )}
          {data && !data.feasible && (
            <div className="font-mono text-[10.5px] text-accentText">no feasible solution</div>
          )}
        </div>
      }
    />
  )
}
