import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { WaterfallResponse } from '@/types/api'

const BAR = 52
const GAP = 22
const LEFT = 68
const TOP = 28
const PLOT_H = 300
const BOTTOM = 56

export default function Waterfall({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const labels = (panel.params.labels as string[]) ?? []
  const values = (panel.params.values as number[]) ?? []
  const totals = (panel.params.totals as number[]) ?? null
  const startLabel = (panel.params.start_label as string) ?? null
  const startValue = (panel.params.start_value as number) ?? 0

  const [hovered, setHovered] = useState<number | null>(null)

  const { data, error, retry } = useFetch<WaterfallResponse>(
    '/visualizations/waterfall',
    {
      labels,
      values,
      totals,
      start_label: startLabel,
      start_value: startValue,
    },
    [JSON.stringify(labels), JSON.stringify(values), JSON.stringify(totals), startLabel, startValue],
  )

  const scale = useMemo(() => {
    if (!data) return null
    const low = Math.min(0, data.min)
    const high = Math.max(0, data.max)
    const pad = (high - low) * 0.12 || 1
    const bottom = low - pad
    const top = high + pad
    return {
      bottom,
      top,
      y: (value: number) => TOP + PLOT_H - ((value - bottom) / (top - bottom)) * PLOT_H,
    }
  }, [data])

  if (labels.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No steps given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data || !scale)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        adding up
      </div>
    )

  const colourOf = (kind: string) =>
    kind === 'increase'
      ? palette.series[2]
      : kind === 'decrease'
        ? palette.series[0]
        : palette.series[1]

  const xOf = (index: number) => LEFT + index * (BAR + GAP)
  const width = LEFT + data.bars.length * (BAR + GAP) - GAP + 28

  const format = (value: number) =>
    Math.abs(value) >= 1000 ? value.toLocaleString(undefined, { maximumFractionDigits: 1 }) : value.toFixed(Math.abs(value) < 10 ? 2 : 1)

  return (
    <SvgBoard
      width={width}
      height={TOP + PLOT_H + BOTTOM}
      hint={
        hovered !== null
          ? `${data.bars[hovered].label}: ${data.bars[hovered].kind === 'total' ? `total ${format(data.bars[hovered].value)}` : `${data.bars[hovered].value >= 0 ? '+' : ''}${format(data.bars[hovered].value)} → running ${format(data.bars[hovered].running)}`}`
          : `net change ${data.net_change >= 0 ? '+' : ''}${format(data.net_change)}`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            total {format(data.total)}
          </div>
          <div className="font-mono text-[10px]" style={{ color: palette.series[2] }}>
            up {format(data.total_increase)}
          </div>
          <div className="font-mono text-[10px]" style={{ color: palette.series[0] }}>
            down {format(Math.abs(data.total_decrease))}
          </div>
        </div>
      }
    >
      <g key="axis">
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const value = scale.bottom + (scale.top - scale.bottom) * ratio
          return (
            <g key={ratio}>
              <line
                x1={LEFT - 10}
                y1={scale.y(value)}
                x2={width - 14}
                y2={scale.y(value)}
                stroke={palette.grid}
                strokeWidth="1"
              />
              <text
                x={LEFT - 16}
                y={scale.y(value)}
                textAnchor="end"
                dominantBaseline="central"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fill={palette.label}
              >
                {format(value)}
              </text>
            </g>
          )
        })}
        {scale.bottom < 0 && scale.top > 0 && (
          <line
            x1={LEFT - 10}
            y1={scale.y(0)}
            x2={width - 14}
            y2={scale.y(0)}
            stroke={palette.axis}
            strokeWidth="1.4"
          />
        )}
      </g>

      <g key="connectors">
        {data.bars.slice(0, -1).map((bar, index) => (
          <line
            key={index}
            x1={xOf(index)}
            y1={scale.y(bar.running)}
            x2={xOf(index + 1) + BAR}
            y2={scale.y(bar.running)}
            stroke={palette.edgeIdle}
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        ))}
      </g>

      {data.bars.map((bar, index) => {
        const lit = hovered === index
        const colour = colourOf(bar.kind)
        const top = scale.y(bar.top)
        const height = Math.max(2, scale.y(bar.base) - scale.y(bar.top))

        return (
          <g
            key={index}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={xOf(index)}
              y={top}
              width={BAR}
              height={height}
              rx="4"
              fill={colour}
              fillOpacity={lit ? 1 : bar.kind === 'total' ? 0.9 : 0.78}
              stroke={lit ? palette.ink : 'none'}
              strokeWidth="1.4"
            />
            <text
              x={xOf(index) + BAR / 2}
              y={top - 7}
              textAnchor="middle"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? palette.ink : colour}
            >
              {bar.kind === 'total'
                ? format(bar.value)
                : `${bar.value >= 0 ? '+' : '−'}${format(Math.abs(bar.value))}`}
            </text>
            <text
              x={xOf(index) + BAR / 2}
              y={TOP + PLOT_H + 18}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? palette.ink : palette.label}
            >
              {bar.label.length > 10 ? `${bar.label.slice(0, 9)}…` : bar.label}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
