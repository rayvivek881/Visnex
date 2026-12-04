import { useCallback, useEffect, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { FourierResponse } from '@/types/api'

export default function FourierSeries({ panel }: ScreenProps) {
  const expression = (panel.params.expression as string) ?? 'sign(x)'
  const period = (panel.params.period as number) ?? Math.PI * 2
  const harmonics = (panel.params.harmonics as number) ?? 10

  const [index, setIndex] = useState(1)
  const [playing, setPlaying] = useState(true)

  const { data, error, retry } = useFetch<FourierResponse>(
    '/visualizations/fourier',
    { expression, period, harmonics, points: 700 },
    [expression, period, harmonics],
  )

  const total = data?.partial_sums.length ?? 0

  useEffect(() => {
    if (!playing || total === 0) return
    const timer = window.setInterval(() => {
      setIndex((current) => {
        if (current + 1 >= total) {
          setPlaying(false)
          return current
        }
        return current + 1
      })
    }, 650)

    return () => window.clearInterval(timer)
  }, [playing, total])

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      context.strokeStyle = palette.ink
      context.lineWidth = 1.8
      context.globalAlpha = 0.55
      context.beginPath()
      data.x.forEach((x, position) => {
        const px = xScale(x)
        const py = yScale(data.y[position])
        if (position === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      })
      context.stroke()
      context.globalAlpha = 1

      const partial = data.partial_sums[Math.min(index, total - 1)]
      if (!partial) return

      context.strokeStyle = palette.accent
      context.lineWidth = 2.4
      context.beginPath()
      data.x.forEach((x, position) => {
        const px = xScale(x)
        const py = yScale(partial.y[position])
        if (position === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      })
      context.stroke()
    },
    [data, index, total],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        decomposing
      </div>
    )
  }

  const [yMin, yMax] = boundsOf([...data.y, ...(data.partial_sums[total - 1]?.y ?? [])], 0.2)
  const partial = data.partial_sums[Math.min(index, total - 1)]

  return (
    <Plot2D
      base={{ xMin: data.x[0], xMax: data.x[data.x.length - 1], yMin, yMax }}
      draw={draw}
      hint="scroll to zoom · drag to pan · double click to expand"
      overlay={
        <>
          <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
            <div className="font-mono text-[11px] text-primary">{expression}</div>
            <div className="font-mono text-[11px] text-accentText">
              {partial?.harmonic ?? 0} harmonic{partial?.harmonic === 1 ? '' : 's'}
            </div>
            <div className="font-mono text-[9.5px] text-tertiary">
              a0 {data.a0.toFixed(4)}
            </div>
            {data.terms[Math.max(index - 1, 0)] && (
              <div className="font-mono text-[9.5px] text-tertiary">
                a{index} {data.terms[index - 1]?.a.toFixed(4)} &middot; b{index}{' '}
                {data.terms[index - 1]?.b.toFixed(4)}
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
              value={index}
              onChange={(event) => {
                setPlaying(false)
                setIndex(Number(event.target.value))
              }}
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
            />
          </div>
        </>
      }
    />
  )
}
