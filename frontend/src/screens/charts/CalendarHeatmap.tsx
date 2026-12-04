import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { mix } from '@/render/contour'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { CalendarHeatmapResponse } from '@/types/api'

const CELL = 14
const GAP = 3
const LEFT = 34
const TOP = 36

export default function CalendarHeatmap({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const dates = (panel.params.dates as string[]) ?? []
  const values = (panel.params.values as number[]) ?? []
  const weekStart = (panel.params.week_start as string) ?? 'sunday'
  const scheme = (panel.params.scheme as string) ?? 'quantile'
  const bins = (panel.params.bins as number) ?? 5

  const [hovered, setHovered] = useState<number | null>(null)

  const { data, error, retry } = useFetch<CalendarHeatmapResponse>(
    '/visualizations/calendar-heatmap',
    { dates, values, week_start: weekStart, scheme, bins },
    [JSON.stringify(dates), JSON.stringify(values), weekStart, scheme, bins],
  )

  const palette5 = useMemo(() => {
    const classes = (data?.breaks.length ?? 2) - 1
    return Array.from({ length: Math.max(1, classes) }, (_, index) =>
      mix(palette.chipFill, palette.series[2], 0.18 + (0.82 * index) / Math.max(1, classes - 1)),
    )
  }, [data, palette])

  if (dates.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No dates given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        placing days
      </div>
    )

  const dayNames =
    weekStart === 'monday'
      ? ['Mon', '', 'Wed', '', 'Fri', '', 'Sun']
      : ['Sun', '', 'Tue', '', 'Thu', '', 'Sat']

  const width = LEFT + data.weeks * (CELL + GAP) + 24
  const height = TOP + 7 * (CELL + GAP) + 46
  const hoveredCell = hovered === null ? null : data.cells[hovered]

  return (
    <SvgBoard
      width={Math.max(width, 420)}
      height={height}
      stagger={0.0015}
      hint={
        hoveredCell
          ? `${hoveredCell.date}  ·  ${hoveredCell.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
          : `${data.start} to ${data.end}  ·  busiest ${data.best_day}`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-2 text-right">
          <div className="font-mono text-[11px] text-primary">
            {data.total.toLocaleString(undefined, { maximumFractionDigits: 1 })} total
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            {data.cells.length} days &middot; mean{' '}
            {data.mean.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
        </div>
      }
    >
      <g key="months">
        {data.months.map((month, index) => (
          <text
            key={`${month.label}${month.year}${index}`}
            x={LEFT + month.week * (CELL + GAP)}
            y={TOP - 8}
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
            fill={palette.faint}
          >
            {month.label}
          </text>
        ))}
      </g>

      <g key="days">
        {dayNames.map((name, index) =>
          name ? (
            <text
              key={index}
              x={LEFT - 8}
              y={TOP + index * (CELL + GAP) + CELL / 2}
              textAnchor="end"
              dominantBaseline="central"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
              fill={palette.faint}
            >
              {name}
            </text>
          ) : null,
        )}
      </g>

      <g key="cells">
        {data.cells.map((cell, index) => {
          const lit = hovered === index
          return (
            <rect
              key={cell.date}
              x={LEFT + cell.week * (CELL + GAP)}
              y={TOP + cell.weekday * (CELL + GAP)}
              width={CELL}
              height={CELL}
              rx="3"
              fill={palette5[Math.min(cell.bin, palette5.length - 1)]}
              stroke={lit ? palette.accent : 'transparent'}
              strokeWidth="1.8"
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            />
          )
        })}
      </g>

      <g key="legend">
        <text
          x={LEFT}
          y={TOP + 7 * (CELL + GAP) + 20}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          less
        </text>
        {palette5.map((colour, index) => (
          <rect
            key={index}
            x={LEFT + 32 + index * (CELL + 3)}
            y={TOP + 7 * (CELL + GAP) + 11}
            width={CELL}
            height={CELL}
            rx="3"
            fill={colour}
          />
        ))}
        <text
          x={LEFT + 36 + palette5.length * (CELL + 3)}
          y={TOP + 7 * (CELL + GAP) + 20}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          more
        </text>
        <text
          x={LEFT + 36 + palette5.length * (CELL + 3) + 44}
          y={TOP + 7 * (CELL + GAP) + 20}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          {data.scheme} breaks at{' '}
          {data.breaks
            .slice(1, -1)
            .map((value) => value.toLocaleString(undefined, { maximumFractionDigits: 1 }))
            .join(', ')}
        </text>
      </g>
    </SvgBoard>
  )
}
