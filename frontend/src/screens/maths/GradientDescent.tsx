import { useCallback, useEffect, useRef, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { contourSegments, mix } from '@/render/contour'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { GradientDescentResponse } from '@/types/api'

const LEVELS = 14
const FRAME_MS = 90

export default function GradientDescent({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'x**2 + 3*y**2'
  const startX = (panel.params.start_x as number) ?? 3
  const startY = (panel.params.start_y as number) ?? 2
  const rate = (panel.params.learning_rate as number) ?? 0.1
  const steps = (panel.params.steps as number) ?? 40
  const momentum = (panel.params.momentum as number) ?? 0

  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(true)
  const timerRef = useRef(0)

  const { data, error, retry } = useFetch<GradientDescentResponse>(
    '/visualizations/gradient-descent',
    {
      expression,
      start_x: startX,
      start_y: startY,
      learning_rate: rate,
      steps,
      momentum,
    },
    [expression, startX, startY, rate, steps, momentum],
  )

  useEffect(() => {
    if (!data) return
    setCursor(0)
    setPlaying(true)
  }, [data])

  useEffect(() => {
    if (!data || !playing) return
    if (cursor >= data.path.length - 1) {
      setPlaying(false)
      return
    }

    timerRef.current = window.setTimeout(() => setCursor((value) => value + 1), FRAME_MS)
    return () => window.clearTimeout(timerRef.current)
  }, [data, playing, cursor])

  const draw = useCallback(
    ({ context, xScale, yScale, palette: chart }: PlotContext) => {
      if (!data) return

      const span = data.surface_max - data.surface_min || 1
      const cold = chart.series[1]
      const warm = chart.series[0]

      const cellWidth =
        Math.abs(xScale(data.surface_x[1]) - xScale(data.surface_x[0])) + 1
      const cellHeight =
        Math.abs(yScale(data.surface_y[1]) - yScale(data.surface_y[0])) + 1

      for (let row = 0; row < data.surface.length; row += 1) {
        for (let column = 0; column < data.surface[row].length; column += 1) {
          const value = data.surface[row][column]
          if (value === null) continue
          const ratio = Math.sqrt((value - data.surface_min) / span)
          context.fillStyle = mix(cold, warm, ratio)
          context.globalAlpha = 0.22
          context.fillRect(
            xScale(data.surface_x[column]) - cellWidth / 2,
            yScale(data.surface_y[row]) - cellHeight / 2,
            cellWidth,
            cellHeight,
          )
        }
      }
      context.globalAlpha = 1

      for (let index = 1; index <= LEVELS; index += 1) {
        const ratio = Math.pow(index / (LEVELS + 1), 2)
        const level = data.surface_min + span * ratio
        const segments = contourSegments(
          data.surface,
          data.surface_x,
          data.surface_y,
          level,
        )

        context.strokeStyle = mix(cold, warm, ratio)
        context.globalAlpha = 0.65
        context.lineWidth = 1
        context.beginPath()
        segments.forEach(([ax, ay, bx, by]) => {
          context.moveTo(xScale(ax), yScale(ay))
          context.lineTo(xScale(bx), yScale(by))
        })
        context.stroke()
        context.globalAlpha = 1
      }

      const visible = data.path.slice(0, cursor + 1)

      context.strokeStyle = chart.ink
      context.lineWidth = 2.2
      context.beginPath()
      visible.forEach((point, index) => {
        if (index === 0) context.moveTo(xScale(point.x), yScale(point.y))
        else context.lineTo(xScale(point.x), yScale(point.y))
      })
      context.stroke()

      visible.forEach((point, index) => {
        const last = index === visible.length - 1
        context.fillStyle = last ? chart.accent : chart.surface
        context.strokeStyle = last ? chart.accent : chart.ink
        context.lineWidth = last ? 2 : 1.2
        context.beginPath()
        context.arc(xScale(point.x), yScale(point.y), last ? 5.5 : 2.6, 0, Math.PI * 2)
        context.fill()
        context.stroke()
      })

      const head = visible[visible.length - 1]
      if (head && head.gradient_norm > 1e-9) {
        const length = Math.hypot(head.gradient_x, head.gradient_y)
        const reach = 34
        const dx = (-head.gradient_x / length) * reach
        const dy = (-head.gradient_y / length) * reach
        const x0 = xScale(head.x)
        const y0 = yScale(head.y)
        const x1 = x0 + dx
        const y1 = y0 - dy

        context.strokeStyle = chart.series[2]
        context.lineWidth = 2
        context.beginPath()
        context.moveTo(x0, y0)
        context.lineTo(x1, y1)
        context.stroke()

        const angle = Math.atan2(y1 - y0, x1 - x0)
        context.fillStyle = chart.series[2]
        context.beginPath()
        context.moveTo(x1, y1)
        context.lineTo(x1 - 7 * Math.cos(angle - 0.4), y1 - 7 * Math.sin(angle - 0.4))
        context.lineTo(x1 - 7 * Math.cos(angle + 0.4), y1 - 7 * Math.sin(angle + 0.4))
        context.closePath()
        context.fill()
      }
    },
    [data, cursor],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        descending
      </div>
    )

  const head = data.path[Math.min(cursor, data.path.length - 1)]

  return (
    <Plot2D
      base={{ xMin: data.x_min, xMax: data.x_max, yMin: data.y_min, yMax: data.y_max }}
      draw={draw}
      hint={`step ${head.step} of ${data.steps}   ∇f = (${head.gradient_x.toFixed(3)}, ${head.gradient_y.toFixed(3)})`}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div className="pointer-events-none font-mono text-[10.5px] text-primary">
            f = {data.expression}
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-accentText">
            f(x, y) = {head.value === null ? '—' : head.value.toFixed(6)}
          </div>
          <div className="pointer-events-none font-mono text-[9.5px] text-tertiary">
            lr {data.learning_rate}
            {data.momentum > 0 ? ` · momentum ${data.momentum}` : ''} ·{' '}
            {data.converged ? 'converged' : `${data.steps} steps`}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <button
              onClick={() => {
                if (cursor >= data.path.length - 1) setCursor(0)
                setPlaying(!playing)
              }}
              className="rounded-full bg-accentSoft px-2.5 py-0.5 text-[10px] font-medium text-accentText transition-opacity hover:opacity-80"
            >
              {playing ? 'pause' : cursor >= data.path.length - 1 ? 'replay' : 'play'}
            </button>
            <input
              type="range"
              min={0}
              max={data.path.length - 1}
              value={cursor}
              onChange={(event) => {
                setPlaying(false)
                setCursor(Number(event.target.value))
              }}
              className="h-1 w-24 accent-accentText"
            />
          </div>
        </div>
      }
    />
  )
}
