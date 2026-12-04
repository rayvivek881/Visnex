import { useCallback, useEffect, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { NewtonResponse } from '@/types/api'

export default function NewtonMethod({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'x**3 - 2*x - 5'
  const guess = (panel.params.guess as number) ?? 2
  const xMin = (panel.params.x_min as number) ?? -1
  const xMax = (panel.params.x_max as number) ?? 4

  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(true)

  const { data, error, retry } = useFetch<NewtonResponse>(
    '/visualizations/newton',
    { expression, guess, iterations: 14, tolerance: 1e-10 },
    [expression, guess],
  )

  const curve = useFetch<{ series: { x: number[]; y: (number | null)[] }[] }>(
    '/visualizations/function-plot',
    { expressions: [expression], viewport: { x_min: xMin, x_max: xMax }, points: 700 },
    [expression, xMin, xMax],
  )

  const total = data?.steps.length ?? 0

  useEffect(() => {
    if (!playing || total === 0) return
    const timer = window.setInterval(() => {
      setStep((current) => {
        if (current + 1 >= total) {
          setPlaying(false)
          return current
        }
        return current + 1
      })
    }, 900)

    return () => window.clearInterval(timer)
  }, [playing, total])

  const draw = useCallback(
    ({ context, xScale, yScale, domain, palette }: PlotContext) => {
      const series = curve.data?.series?.[0]
      if (series) {
        context.strokeStyle = palette.ink
        context.lineWidth = 2.2
        context.beginPath()
        let move = true
        series.x.forEach((x, index) => {
          const y = series.y[index]
          if (y === null) {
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

      if (!data) return

      data.steps.slice(0, step + 1).forEach((item, index) => {
        const fading = index < step
        context.globalAlpha = fading ? 0.28 : 1

        context.strokeStyle = palette.series[1]
        context.lineWidth = 1.2
        context.setLineDash([4, 3])
        context.beginPath()
        context.moveTo(xScale(item.x), yScale(0))
        context.lineTo(xScale(item.x), yScale(item.y))
        context.stroke()
        context.setLineDash([])

        context.strokeStyle = palette.accent
        context.lineWidth = 1.8
        context.beginPath()
        context.moveTo(xScale(item.x), yScale(item.y))
        context.lineTo(xScale(item.next_x), yScale(0))
        context.stroke()

        context.fillStyle = palette.accent
        context.beginPath()
        context.arc(xScale(item.x), yScale(item.y), 4.2, 0, Math.PI * 2)
        context.fill()

        context.fillStyle = palette.series[2]
        context.beginPath()
        context.arc(xScale(item.next_x), yScale(0), 4.2, 0, Math.PI * 2)
        context.fill()

        context.globalAlpha = 1
      })

      context.strokeStyle = palette.axis
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(xScale(domain.xMin), yScale(0))
      context.lineTo(xScale(domain.xMax), yScale(0))
      context.stroke()
    },
    [data, curve.data, step],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        iterating
      </div>
    )
  }

  const ys = (curve.data?.series?.[0]?.y ?? []).filter(
    (value): value is number => value !== null,
  )
  const [yMin, yMax] = boundsOf([...ys.slice(0, 700), 0], 0.15)
  const current = data.steps[step]

  return (
    <Plot2D
      base={{ xMin, xMax, yMin, yMax }}
      draw={draw}
      hint="scroll to zoom · drag to pan · double click to expand"
      overlay={
        <>
          <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
            <div className="font-mono text-[11px] text-primary">f(x) = {expression}</div>
            <div className="font-mono text-[10px] text-tertiary">
              f'(x) = {data.derivative}
            </div>
            {current && (
              <div className="font-mono text-[10.5px] text-accentText">
                x{step} = {current.x.toFixed(8)}
              </div>
            )}
            {data.root !== null && (
              <div className="font-mono text-[10.5px] text-primary">
                root {data.root.toFixed(8)}
              </div>
            )}
          </div>

          <div className="absolute bottom-7 left-1/2 flex w-[58%] -translate-x-1/2 items-center gap-2.5">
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
              value={step}
              onChange={(event) => {
                setPlaying(false)
                setStep(Number(event.target.value))
              }}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
            />
            <span className="font-mono text-[10px] text-tertiary">
              {step + 1}/{total}
            </span>
          </div>
        </>
      }
    />
  )
}
