import { useCallback } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { BinomialNormalResponse } from '@/types/api'

export default function BinomialVsNormal({ panel }: ScreenProps) {
  const n = (panel.params.n as number) ?? 40
  const p = (panel.params.p as number) ?? 0.3
  const lower = (panel.params.lower as number | null) ?? null
  const upper = (panel.params.upper as number | null) ?? null

  const { data, error, retry } = useFetch<BinomialNormalResponse>(
    '/visualizations/binomial-normal',
    { n, p, lower, upper },
    [n, p, lower, upper],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      if (!data) return

      const barWidth = Math.max(2, Math.abs(xScale(1) - xScale(0)) * 0.72)

      data.k.forEach((value, index) => {
        const inside =
          (lower === null || value >= lower) && (upper === null || value <= upper)
        context.fillStyle = inside ? palette.accent : palette.edgeIdle
        context.globalAlpha = inside ? 0.92 : 0.55
        const top = yScale(data.pmf[index])
        context.fillRect(xScale(value) - barWidth / 2, top, barWidth, yScale(0) - top)
      })
      context.globalAlpha = 1

      context.strokeStyle = palette.ink
      context.lineWidth = 2
      context.beginPath()
      data.curve_x.forEach((value, index) => {
        const px = xScale(value)
        const py = yScale(data.curve_y[index])
        if (index === 0) context.moveTo(px, py)
        else context.lineTo(px, py)
      })
      context.stroke()
    },
    [data, lower, upper],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) return <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">sampling</div>

  const [, yMax] = boundsOf([...data.pmf, ...data.curve_y], 0.18)

  return (
    <Plot2D
      base={{ xMin: -0.5, xMax: data.k.length - 0.5, yMin: 0, yMax }}
      draw={draw}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          <div className="font-mono text-[11px] text-primary">
            B({n}, {p}) vs N({data.mean.toFixed(1)}, {data.std_dev.toFixed(2)}&sup2;)
          </div>
          {data.exact !== null && (
            <>
              <div className="font-mono text-[10.5px] text-accentText">
                exact {data.exact.toFixed(4)}
              </div>
              <div className="font-mono text-[10.5px] text-secondary">
                normal {data.approximate?.toFixed(4)}
              </div>
              <div className="font-mono text-[9.5px] text-tertiary">
                error {Math.abs((data.exact ?? 0) - (data.approximate ?? 0)).toFixed(5)}
              </div>
            </>
          )}
        </div>
      }
    />
  )
}
