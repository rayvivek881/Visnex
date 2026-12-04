import { useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { ViolinResponse } from '@/types/api'

const HEIGHT = 400
const TOP = 36
const BOTTOM = 46

interface Group {
  label: string
  values: number[]
}

export default function Violin({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const groups = (panel.params.groups as Group[]) ?? []

  const { data, error, retry } = useFetch<ViolinResponse>(
    '/visualizations/violin',
    { groups },
    [JSON.stringify(groups)],
  )

  if (groups.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No groups given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        smoothing
      </div>
    )
  }

  const width = Math.max(420, 90 + data.groups.length * 130)
  const min = Math.min(...data.groups.map((group) => group.min))
  const max = Math.max(...data.groups.map((group) => group.max))
  const span = max - min || 1
  const plotHeight = HEIGHT - TOP - BOTTOM
  const scale = (value: number) => TOP + plotHeight - ((value - min) / span) * plotHeight
  const slot = (width - 70) / data.groups.length
  const active = hovered !== null ? data.groups[hovered] : null

  return (
    <SvgBoard
      width={width}
      height={HEIGHT}
      hint="hover a group for its summary"
      overlay={
        active ? (
          <div className="pointer-events-none absolute right-3 top-3 text-right">
            <div className="font-mono text-[11px] text-primary">{active.label}</div>
            <div className="font-mono text-[10.5px] text-accentText">
              median {active.median.toFixed(2)}
            </div>
            <div className="font-mono text-[10px] text-tertiary">
              Q1 {active.q1.toFixed(2)} &middot; Q3 {active.q3.toFixed(2)}
            </div>
            <div className="font-mono text-[10px] text-tertiary">
              n = {active.count} &middot; mean {active.mean.toFixed(2)}
            </div>
          </div>
        ) : undefined
      }
    >
      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const value = min + span * ratio
        return (
          <g key={ratio}>
            <line x1={46} y1={scale(value)} x2={width - 18} y2={scale(value)}
              stroke={palette.grid} strokeWidth="1" strokeOpacity="0.6" />
            <text x={40} y={scale(value)} textAnchor="end" dominantBaseline="central"
              fontSize="10" fontFamily="JetBrains Mono, monospace" fill={palette.label}>
              {value.toFixed(1)}
            </text>
          </g>
        )
      })}

      {data.groups.map((group, index) => {
        const centre = 56 + index * slot + slot / 2
        const peak = Math.max(...group.density) || 1
        const halfWidth = slot * 0.36
        const lit = hovered === index
        const colour = palette.series[index % palette.series.length]

        const right = group.grid.map(
          (value, position) =>
            `${centre + (group.density[position] / peak) * halfWidth},${scale(value)}`,
        )
        const leftSide = [...group.grid]
          .map(
            (value, position) =>
              `${centre - (group.density[position] / peak) * halfWidth},${scale(value)}`,
          )
          .reverse()

        return (
          <g
            key={group.label}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <polygon
              points={[...right, ...leftSide].join(' ')}
              fill={colour}
              fillOpacity={lit ? 0.46 : 0.26}
              stroke={colour}
              strokeWidth={lit ? 2 : 1.4}
            />
            <line x1={centre} y1={scale(group.min)} x2={centre} y2={scale(group.max)}
              stroke={palette.ink} strokeWidth="1" strokeOpacity="0.5" />
            <rect x={centre - 6} y={scale(group.q3)} width={12}
              height={Math.max(scale(group.q1) - scale(group.q3), 1)} rx="3"
              fill={palette.ink} fillOpacity="0.72" />
            <circle cx={centre} cy={scale(group.median)} r={3.4} fill={palette.surface} />
            <text x={centre} y={HEIGHT - 20} textAnchor="middle" fontSize="11"
              fill={lit ? palette.ink : palette.faint}>
              {group.label}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
