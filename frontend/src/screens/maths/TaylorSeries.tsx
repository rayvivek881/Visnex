import { useCallback, useEffect, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { TaylorResponse } from '@/types/api'

export default function TaylorSeries({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'sin(x)'
  const centre = (panel.params.centre as number) ?? 0
  const maxDegree = (panel.params.max_degree as number) ?? 8
  const xMin = (panel.params.x_min as number) ?? -8
  const xMax = (panel.params.x_max as number) ?? 8

  const [degree, setDegree] = useState(1)
  const [playing, setPlaying] = useState(true)

  const { data, error, retry } = useFetch<TaylorResponse>(
    '/visualizations/taylor',
    { expression, centre, max_degree: maxDegree, x_min: xMin, x_max: xMax, points: 800 },
    [expression, centre, maxDegree, xMin, xMax],
  )

  const total = data?.approximations.length ?? 0

  useEffect(() => {
    if (!playing || total === 0) return
    const timer = window.setInterval(() => {
      setDegree((current) => {
        if (current + 1 >= total) {
          setPlaying(false)
          return current
        }
        return current + 1
      })
    }, 620)

    return () => window.clearInterval(timer)
  }, [playing, total])

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      const trace = (values: (number | null)[], colour: string, width: number) => {
        context.strokeStyle = colour
        context.lineWidth = width
        context.beginPath()
        let move = true
        data.x.forEach((x, index) => {
          const y = values[index]
          if (y === null || !Number.isFinite(y)) {
            move = true
            return
          }
          const px = xScale(x)
          const py = yScale(y)
          if (move) {
            context.moveTo(px, py)
            move = false
          } else {
            context.lineTo(px, py)
          }
        })
        context.stroke()
      }

      const previous = data.approximations[Math.max(degree - 1, 0)]
      if (previous && degree > 0) {
        context.globalAlpha = 0.3
        trace(previous.y, palette.series[1], 1.4)
        context.globalAlpha = 1
      }

      trace(data.y, palette.ink, 2.2)

      const current = data.approximations[degree]
      if (current) trace(current.y, palette.accent, 2.4)

      context.fillStyle = palette.series[2]
      context.beginPath()
      context.arc(xScale(data.centre), yScale(0), 4.5, 0, Math.PI * 2)
      context.fill()
    },
    [data, degree],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        expanding
      </div>
    )
  }

  const real = data.y.filter((value): value is number => value !== null)
  const [yMin, yMax] = boundsOf(real.length ? real : [-1, 1], 0.25)
  const current = data.approximations[degree]

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      hint="scroll to zoom · drag to pan · double click to expand"
      overlay={
        <>
          <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
            <div className="font-mono text-[11px] text-primary">f(x) = {expression}</div>
            <div className="font-mono text-[11px] text-accentText">
              degree {current?.degree ?? 0}
            </div>
            <div className="max-w-[240px] font-mono text-[9.5px] leading-relaxed text-tertiary">
              {current?.expression}
            </div>
          </div>

          <div className="absolute bottom-7 left-1/2 flex w-[64%] -translate-x-1/2 items-center gap-2.5">
            <button
              onClick={() => setPlaying(!playing)}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 font-mono text-[10.5px] text-primary transition-colors hover:border-strong"
            >
              {playing ? 'pause' : 'play'}
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(total - 1, 0)}
              value={degree}
              onChange={(event) => {
                setPlaying(false)
                setDegree(Number(event.target.value))
              }}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
            />
          </div>
        </>
      }
    />
  )
}
