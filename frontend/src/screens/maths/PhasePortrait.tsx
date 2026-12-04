import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { contourSegments } from '@/render/contour'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { PhasePortraitResponse } from '@/types/api'

const MARKERS: Record<string, string> = {
  'stable node': 'sink',
  'unstable node': 'source',
  'stable spiral': 'spiral in',
  'unstable spiral': 'spiral out',
  saddle: 'saddle',
  center: 'centre',
  degenerate: 'degenerate',
}

export default function PhasePortrait({ panel }: ScreenProps) {
  const u = (panel.params.u_expression as string) ?? 'y'
  const v = (panel.params.v_expression as string) ?? '-x'
  const xMin = (panel.params.x_min as number) ?? -4
  const xMax = (panel.params.x_max as number) ?? 4
  const yMin = (panel.params.y_min as number) ?? -4
  const yMax = (panel.params.y_max as number) ?? 4

  const [showNullclines, setShowNullclines] = useState(true)
  const [showTrajectories, setShowTrajectories] = useState(true)

  const { data, error, retry } = useFetch<PhasePortraitResponse>(
    '/visualizations/phase-portrait',
    {
      u_expression: u,
      v_expression: v,
      x_min: xMin,
      x_max: xMax,
      y_min: yMin,
      y_max: yMax,
      density: 17,
      trajectories: 12,
      duration: 14,
    },
    [u, v, xMin, xMax, yMin, yMax],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette, progress }: PlotContext) => {
      if (!data) return

      const cell = Math.abs(xScale(data.contour_x[1]) - xScale(data.contour_x[0])) * 3.6
      const reach = Math.max(10, Math.min(cell, 26))

      data.arrows.forEach((arrow) => {
        const length = Math.hypot(arrow.u, arrow.v)
        if (length < 1e-9) return

        const strength = Math.min(1, arrow.magnitude / (data.max_magnitude || 1))
        const scaled = reach * (0.35 + 0.65 * Math.sqrt(strength)) * progress
        const dx = (arrow.u / length) * scaled
        const dy = (arrow.v / length) * scaled

        const x0 = xScale(arrow.x) - dx / 2
        const y0 = yScale(arrow.y) + dy / 2
        const x1 = xScale(arrow.x) + dx / 2
        const y1 = yScale(arrow.y) - dy / 2

        context.strokeStyle = palette.edgeIdle
        context.globalAlpha = 0.45 + 0.55 * strength
        context.lineWidth = 1 + strength
        context.beginPath()
        context.moveTo(x0, y0)
        context.lineTo(x1, y1)
        context.stroke()

        const angle = Math.atan2(y1 - y0, x1 - x0)
        const head = 3.4 + 1.6 * strength
        context.fillStyle = palette.edgeIdle
        context.beginPath()
        context.moveTo(x1, y1)
        context.lineTo(
          x1 - head * Math.cos(angle - 0.42),
          y1 - head * Math.sin(angle - 0.42),
        )
        context.lineTo(
          x1 - head * Math.cos(angle + 0.42),
          y1 - head * Math.sin(angle + 0.42),
        )
        context.closePath()
        context.fill()
        context.globalAlpha = 1
      })

      if (showNullclines) {
        const draws: [typeof data.u_field, string, number[]][] = [
          [data.u_field, palette.series[1], [5, 4]],
          [data.v_field, palette.series[2], [2, 3]],
        ]

        draws.forEach(([field, colour, dash]) => {
          const segments = contourSegments(field, data.contour_x, data.contour_y, 0)
          context.strokeStyle = colour
          context.lineWidth = 1.8
          context.setLineDash(dash)
          context.globalAlpha = 0.9 * progress
          context.beginPath()
          segments.forEach(([ax, ay, bx, by]) => {
            context.moveTo(xScale(ax), yScale(ay))
            context.lineTo(xScale(bx), yScale(by))
          })
          context.stroke()
          context.setLineDash([])
          context.globalAlpha = 1
        })
      }

      if (showTrajectories) {
        data.trajectories.forEach((path, index) => {
          const shown = Math.max(2, Math.floor(path.length * progress))
          context.strokeStyle = palette.accent
          context.globalAlpha = 0.55
          context.lineWidth = 1.5
          context.beginPath()
          for (let step = 0; step < shown; step += 1) {
            const [px, py] = path[step]
            if (step === 0) context.moveTo(xScale(px), yScale(py))
            else context.lineTo(xScale(px), yScale(py))
          }
          context.stroke()
          context.globalAlpha = 1

          if (shown > 1 && index % 2 === 0) {
            const [hx, hy] = path[shown - 1]
            const [bx, by] = path[Math.max(0, shown - 4)]
            const angle = Math.atan2(yScale(hy) - yScale(by), xScale(hx) - xScale(bx))
            context.fillStyle = palette.accent
            context.beginPath()
            context.moveTo(xScale(hx), yScale(hy))
            context.lineTo(
              xScale(hx) - 6 * Math.cos(angle - 0.4),
              yScale(hy) - 6 * Math.sin(angle - 0.4),
            )
            context.lineTo(
              xScale(hx) - 6 * Math.cos(angle + 0.4),
              yScale(hy) - 6 * Math.sin(angle + 0.4),
            )
            context.closePath()
            context.fill()
          }
        })
      }

      data.fixed_points.forEach((point) => {
        const x = xScale(point.x)
        const y = yScale(point.y)
        const stable = point.kind.startsWith('stable')
        const colour = stable
          ? palette.series[2]
          : point.kind === 'saddle'
            ? palette.series[0]
            : point.kind === 'center'
              ? palette.series[3]
              : palette.series[1]

        context.strokeStyle = colour
        context.globalAlpha = 0.3
        context.lineWidth = 1
        context.beginPath()
        context.arc(x, y, 12 * progress, 0, Math.PI * 2)
        context.stroke()
        context.globalAlpha = 1

        context.fillStyle = stable ? colour : palette.surface
        context.strokeStyle = colour
        context.lineWidth = 2
        context.beginPath()
        context.arc(x, y, 5.2, 0, Math.PI * 2)
        context.fill()
        context.stroke()

        context.fillStyle = palette.ink
        context.font = '10px JetBrains Mono, monospace'
        context.textAlign = 'left'
        context.fillText(MARKERS[point.kind] ?? point.kind, x + 9, y - 7)
      })
    },
    [data, showNullclines, showTrajectories],
  )

  if (error) return <PanelError message={error} onRetry={retry} />

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      hint="drag to pan, scroll to zoom"
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div className="pointer-events-none font-mono text-[10.5px] text-primary">
            x&#39; = {data?.u_expression ?? u}
          </div>
          <div className="pointer-events-none font-mono text-[10.5px] text-primary">
            y&#39; = {data?.v_expression ?? v}
          </div>
          <div className="pointer-events-none mt-0.5 font-mono text-[9.5px] text-tertiary">
            {data?.fixed_points.length ?? 0} fixed point
            {(data?.fixed_points.length ?? 0) === 1 ? '' : 's'}
          </div>
          <div className="mt-1 flex gap-1">
            <button
              onClick={() => setShowNullclines(!showNullclines)}
              className={
                showNullclines
                  ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                  : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
              }
            >
              nullclines
            </button>
            <button
              onClick={() => setShowTrajectories(!showTrajectories)}
              className={
                showTrajectories
                  ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                  : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
              }
            >
              flow
            </button>
          </div>
        </div>
      }
    />
  )
}
