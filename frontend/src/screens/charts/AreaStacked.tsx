import { useCallback, useMemo } from 'react'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { ScreenProps } from '@/registry/screenRegistry'

interface Series {
  label: string
  values: number[]
}

export default function AreaStacked({ panel }: ScreenProps) {
  const labels = (panel.params.labels as string[]) ?? []
  const series = (panel.params.series as Series[]) ?? []

  const stacked = useMemo(() => {
    const count = Math.max(0, ...series.map((item) => item.values.length))
    const running = new Array(count).fill(0)

    return series.map((item) => {
      const lower = [...running]
      for (let i = 0; i < count; i += 1) running[i] += item.values[i] ?? 0
      return { label: item.label, lower, upper: [...running] }
    })
  }, [series])

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      stacked.forEach((band, index) => {
        context.fillStyle = palette.series[index % palette.series.length]
        context.globalAlpha = 0.72
        context.beginPath()
        band.upper.forEach((value, position) => {
          const px = xScale(position)
          const py = yScale(value)
          if (position === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        })
        for (let position = band.lower.length - 1; position >= 0; position -= 1) {
          context.lineTo(xScale(position), yScale(band.lower[position]))
        }
        context.closePath()
        context.fill()
        context.globalAlpha = 1

        context.strokeStyle = palette.series[index % palette.series.length]
        context.lineWidth = 1.6
        context.beginPath()
        band.upper.forEach((value, position) => {
          const px = xScale(position)
          const py = yScale(value)
          if (position === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        })
        context.stroke()
      })
    },
    [stacked],
  )

  if (series.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No series given
      </div>
    )
  }

  const totals = stacked.length ? stacked[stacked.length - 1].upper : [1]
  const [, yMax] = boundsOf([...totals, 0], 0.12)
  const count = totals.length

  return (
    <Plot2D
      base={{ xMin: 0, xMax: Math.max(count - 1, 1), yMin: 0, yMax }}
      draw={draw}
      readout={({ x }) => {
        const position = Math.round(x)
        if (position < 0 || position >= count) return null
        const label = labels[position] ?? String(position)
        return `${label}   total ${totals[position].toLocaleString()}`
      }}
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 flex flex-col items-end gap-0.5">
          {series.map((item, index) => (
            <div key={item.label} className="flex items-center gap-1.5 font-mono text-[10.5px]">
              <span
                className="h-2 w-2 rounded-sm"
                style={{ backgroundColor: ['#C96442', '#3B6EA5', '#4E8F63', '#8A62A8'][index % 4] }}
              />
              <span className="text-primary">{item.label}</span>
            </div>
          ))}
        </div>
      }
    />
  )
}
