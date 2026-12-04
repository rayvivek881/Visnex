import { useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { mix } from '@/render/contour'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { FunnelResponse } from '@/types/api'

const WIDTH = 520
const STAGE_H = 62
const GAP = 10
const TOP = 34
const SIDE = 110

export default function Funnel({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const labels = (panel.params.labels as string[]) ?? []
  const counts = (panel.params.counts as number[]) ?? []

  const [hovered, setHovered] = useState<number | null>(null)

  const { data, error, retry } = useFetch<FunnelResponse>(
    '/visualizations/funnel',
    { labels, counts },
    [JSON.stringify(labels), JSON.stringify(counts)],
  )

  if (labels.length < 2) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        A funnel needs at least two stages
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        measuring
      </div>
    )

  const span = WIDTH - SIDE * 2
  const height = TOP + data.stages.length * (STAGE_H + GAP) + 26
  const format = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 0 })

  return (
    <SvgBoard
      width={WIDTH}
      height={height}
      hint={
        hovered !== null
          ? `${data.stages[hovered].label}: ${format(data.stages[hovered].count)} · ${(data.stages[hovered].from_previous * 100).toFixed(1)}% of the stage before · ${(data.stages[hovered].from_top * 100).toFixed(1)}% of the top`
          : `${format(data.total_dropped)} lost between the first stage and the last`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-2 text-right">
          <div className="font-mono text-[12px] text-accentText">
            {(data.overall_conversion * 100).toFixed(2)}%
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">overall conversion</div>
          {data.worst_step && (
            <div className="mt-1 font-mono text-[9.5px]" style={{ color: palette.series[0] }}>
              biggest drop at {data.worst_step} ({(data.worst_drop_rate * 100).toFixed(0)}%)
            </div>
          )}
        </div>
      }
    >
      {data.stages.map((stage, index) => {
        const lit = hovered === index
        const top = TOP + index * (STAGE_H + GAP)
        const nextWidth =
          index < data.stages.length - 1 ? data.stages[index + 1].width : stage.width
        const half = (span * stage.width) / 2
        const nextHalf = (span * nextWidth) / 2
        const centre = WIDTH / 2
        const colour = mix(palette.series[2], palette.series[0], index / Math.max(1, data.stages.length - 1))

        return (
          <g
            key={stage.label}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <path
              d={`M ${centre - half} ${top} L ${centre + half} ${top} L ${centre + nextHalf} ${top + STAGE_H} L ${centre - nextHalf} ${top + STAGE_H} Z`}
              fill={colour}
              fillOpacity={lit ? 1 : 0.82}
              stroke={lit ? palette.ink : 'none'}
              strokeWidth="1.4"
            />
            <text
              x={centre}
              y={top + STAGE_H / 2 - 7}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="13"
              fontFamily="JetBrains Mono, monospace"
              fill="#FFFFFF"
            >
              {format(stage.count)}
            </text>
            <text
              x={centre}
              y={top + STAGE_H / 2 + 10}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
              fill="#FFFFFF"
              fillOpacity="0.8"
            >
              {(stage.from_top * 100).toFixed(1)}% of top
            </text>

            <text
              x={SIDE - 16}
              y={top + STAGE_H / 2}
              textAnchor="end"
              dominantBaseline="central"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? palette.accent : palette.ink}
            >
              {stage.label}
            </text>

            {index > 0 && (
              <text
                x={WIDTH - SIDE + 16}
                y={top + STAGE_H / 2}
                dominantBaseline="central"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fill={
                  stage.drop_rate > 0.5
                    ? palette.series[0]
                    : stage.drop_rate > 0.25
                      ? palette.series[3]
                      : palette.series[2]
                }
              >
                {(stage.from_previous * 100).toFixed(1)}%
              </text>
            )}
            {index > 0 && (
              <text
                x={WIDTH - SIDE + 16}
                y={top + STAGE_H / 2 + 13}
                dominantBaseline="central"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fill={palette.faint}
              >
                &minus;{format(stage.dropped)}
              </text>
            )}
          </g>
        )
      })}
    </SvgBoard>
  )
}
