import { useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

interface Series {
  label: string
  values: number[]
}

const SIZE = 420
const CENTRE = SIZE / 2
const RADIUS = SIZE / 2 - 64

export default function Radar({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<string | null>(null)

  const axes = (panel.params.axes as string[]) ?? []
  const series = (panel.params.series as Series[]) ?? []
  const maximum =
    (panel.params.max as number) ??
    Math.max(1, ...series.flatMap((item) => item.values))

  if (axes.length < 3 || series.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center text-[12px] text-tertiary">
        A radar chart needs at least three axes and one series
      </div>
    )
  }

  const angleOf = (index: number) =>
    (index / axes.length) * Math.PI * 2 - Math.PI / 2

  const pointOf = (index: number, value: number) => {
    const radius = (Math.min(value / maximum, 1.15)) * RADIUS
    return [
      CENTRE + radius * Math.cos(angleOf(index)),
      CENTRE + radius * Math.sin(angleOf(index)),
    ]
  }

  return (
    <SvgBoard
      width={SIZE}
      height={SIZE}
      hint="hover a series to bring it forward"
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          {series.map((item, index) => (
            <button
              key={item.label}
              onMouseEnter={() => setHovered(item.label)}
              onMouseLeave={() => setHovered(null)}
              className="flex items-center gap-1.5 font-mono text-[10.5px]"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: palette.series[index % palette.series.length] }}
              />
              <span className="text-primary">{item.label}</span>
            </button>
          ))}
        </div>
      }
    >
      {[0.25, 0.5, 0.75, 1].map((ratio) => (
        <polygon
          key={ratio}
          points={axes
            .map((_, index) => {
              const radius = ratio * RADIUS
              return `${CENTRE + radius * Math.cos(angleOf(index))},${CENTRE + radius * Math.sin(angleOf(index))}`
            })
            .join(' ')}
          fill="none"
          stroke={palette.grid}
          strokeWidth="1"
        />
      ))}

      {axes.map((axis, index) => {
        const [x, y] = pointOf(index, maximum)
        const labelX = CENTRE + (RADIUS + 26) * Math.cos(angleOf(index))
        const labelY = CENTRE + (RADIUS + 26) * Math.sin(angleOf(index))

        return (
          <g key={axis}>
            <line x1={CENTRE} y1={CENTRE} x2={x} y2={y} stroke={palette.grid} strokeWidth="1" />
            <text x={labelX} y={labelY} textAnchor="middle" dominantBaseline="central"
              fontSize="11" fill={palette.faint}>
              {axis}
            </text>
          </g>
        )
      })}

      {series.map((item, index) => {
        const lit = hovered === item.label
        const colour = palette.series[index % palette.series.length]
        const points = axes
          .map((_, position) => pointOf(position, item.values[position] ?? 0).join(','))
          .join(' ')

        return (
          <g
            key={item.label}
            onMouseEnter={() => setHovered(item.label)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <polygon
              points={points}
              fill={colour}
              fillOpacity={hovered === null ? 0.22 : lit ? 0.4 : 0.07}
              stroke={colour}
              strokeWidth={lit ? 2.6 : 1.8}
              strokeOpacity={hovered === null || lit ? 1 : 0.3}
            />
            {axes.map((_, position) => {
              const [x, y] = pointOf(position, item.values[position] ?? 0)
              return <circle key={position} cx={x} cy={y} r={lit ? 4 : 2.8} fill={colour} />
            })}
          </g>
        )
      })}
    </SvgBoard>
  )
}
