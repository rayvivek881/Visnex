import { useCallback, useMemo, useState } from 'react'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import { ScreenProps } from '@/registry/screenRegistry'

interface Series {
  label: string
  values: number[]
}

export default function LineSeries({ panel }: ScreenProps) {
  const labels = (panel.params.labels as string[]) ?? []
  const series = (panel.params.series as Series[]) ?? []
  const [hidden, setHidden] = useState<Set<string>>(new Set())

  const visible = useMemo(
    () => series.filter((item) => !hidden.has(item.label)),
    [series, hidden],
  )

  const draw = useCallback(
    ({ context, xScale, yScale, palette }: PlotContext) => {
      visible.forEach((item) => {
        const index = series.findIndex((candidate) => candidate.label === item.label)
        const colour = palette.series[index % palette.series.length]

        context.strokeStyle = colour
        context.lineWidth = 2.2
        context.lineJoin = 'round'
        context.beginPath()
        item.values.forEach((value, position) => {
          const px = xScale(position)
          const py = yScale(value)
          if (position === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        })
        context.stroke()

        context.fillStyle = colour
        item.values.forEach((value, position) => {
          context.beginPath()
          context.arc(xScale(position), yScale(value), 3.2, 0, Math.PI * 2)
          context.fill()
        })
      })
    },
    [visible, series],
  )

  if (series.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No series given
      </div>
    )
  }

  const all = visible.flatMap((item) => item.values)
  const [yMin, yMax] = boundsOf(all.length ? all : [0, 1])
  const count = Math.max(...series.map((item) => item.values.length))

  function toggle(label: string) {
    setHidden((current) => {
      const next = new Set(current)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  return (
    <Plot2D
      base={{ xMin: -0.4, xMax: count - 0.6, yMin, yMax }}
      draw={draw}
      readout={({ x }) => {
        const position = Math.round(x)
        if (position < 0 || position >= count) return null
        const label = labels[position] ?? String(position)
        const parts = visible.map(
          (item) => `${item.label} ${item.values[position] ?? '-'}`,
        )
        return `${label}   ${parts.join('   ')}`
      }}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          {series.map((item, index) => (
            <button
              key={item.label}
              onClick={() => toggle(item.label)}
              className="flex items-center gap-1.5 font-mono text-[10.5px] transition-opacity"
              style={{ opacity: hidden.has(item.label) ? 0.35 : 1 }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  background: `var(--series-${index})`,
                  backgroundColor: ['#C96442', '#3B6EA5', '#4E8F63', '#8A62A8'][index % 4],
                }}
              />
              <span className="text-primary">{item.label}</span>
            </button>
          ))}
        </div>
      }
    />
  )
}
