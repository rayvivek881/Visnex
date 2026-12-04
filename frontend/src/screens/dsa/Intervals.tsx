import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 660
const ROW = 34
const LEFT = 48
const RIGHT = 28

interface Interval {
  start: number
  end: number
  label?: string
}

export default function Intervals({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const intervals = (panel.params.intervals as Interval[]) ?? []
  const merged = (panel.params.merged as Interval[]) ?? []

  const { min, max } = useMemo(() => {
    const all = [...intervals, ...merged]
    if (all.length === 0) return { min: 0, max: 1 }
    return {
      min: Math.min(...all.map((item) => item.start)),
      max: Math.max(...all.map((item) => item.end)),
    }
  }, [intervals, merged])

  const span = max - min || 1
  const plotWidth = WIDTH - LEFT - RIGHT
  const scale = (value: number) => LEFT + ((value - min) / span) * plotWidth

  const overlaps = useMemo(() => {
    const set = new Set<number>()
    for (let i = 0; i < intervals.length; i += 1) {
      for (let j = i + 1; j < intervals.length; j += 1) {
        if (intervals[i].start < intervals[j].end && intervals[j].start < intervals[i].end) {
          set.add(i)
          set.add(j)
        }
      }
    }
    return set
  }, [intervals])

  const height = 56 + intervals.length * ROW + (merged.length ? merged.length * ROW + 30 : 0)

  if (intervals.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No intervals given
      </div>
    )
  }

  return (
    <SvgBoard
      width={WIDTH}
      height={height}
      hint="hover an interval to see its bounds"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right font-mono text-[10px] text-tertiary">
          {intervals.length} intervals
          {overlaps.size > 0 && ` · ${overlaps.size} overlapping`}
        </div>
      }
    >
      <line x1={LEFT} y1={28} x2={WIDTH - RIGHT} y2={28} stroke={palette.grid} strokeWidth="1" />
      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const value = min + span * ratio
        return (
          <g key={ratio}>
            <line x1={scale(value)} y1={24} x2={scale(value)} y2={32} stroke={palette.axis} strokeWidth="1" />
            <text x={scale(value)} y={16} textAnchor="middle" fontSize="10"
              fontFamily="JetBrains Mono, monospace" fill={palette.label}>
              {Number.isInteger(value) ? value : value.toFixed(1)}
            </text>
          </g>
        )
      })}

      {intervals.map((interval, index) => {
        const y = 50 + index * ROW
        const active = hovered === index
        const clash = overlaps.has(index)

        return (
          <g
            key={index}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={scale(interval.start)}
              y={y}
              width={Math.max(scale(interval.end) - scale(interval.start), 3)}
              height={22}
              rx="6"
              fill={clash ? palette.series[1] : palette.accent}
              fillOpacity={active ? 0.95 : 0.6}
              stroke={clash ? palette.series[1] : palette.accent}
              strokeWidth={active ? 1.6 : 0}
            />
            <text x={LEFT - 10} y={y + 11} textAnchor="end" dominantBaseline="central"
              fontSize="10.5" fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
              {interval.label ?? index}
            </text>
            {active && (
              <text x={scale(interval.end) + 8} y={y + 11} dominantBaseline="central"
                fontSize="10.5" fontFamily="JetBrains Mono, monospace" fill={palette.ink}>
                [{interval.start}, {interval.end}]
              </text>
            )}
          </g>
        )
      })}

      {merged.length > 0 && (
        <g>
          <text x={LEFT} y={62 + intervals.length * ROW} fontSize="10.5"
            fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
            merged
          </text>
          {merged.map((interval, index) => {
            const y = 74 + intervals.length * ROW + index * ROW
            return (
              <rect
                key={index}
                x={scale(interval.start)}
                y={y}
                width={Math.max(scale(interval.end) - scale(interval.start), 3)}
                height={22}
                rx="6"
                fill={palette.series[2]}
                fillOpacity="0.75"
              />
            )
          })}
        </g>
      )}
    </SvgBoard>
  )
}
