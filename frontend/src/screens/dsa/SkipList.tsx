import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { SkipListResponse } from '@/types/api'

const COLUMN = 46
const ROW = 32
const BOX_W = 34
const BOX_H = 22
const LEFT = 62
const TOP = 30

export default function SkipList({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const keys = (panel.params.keys as number[]) ?? []
  const probability = (panel.params.probability as number) ?? 0.5
  const maxLevel = (panel.params.max_level as number) ?? 5
  const searchFor = (panel.params.search_for as number) ?? null
  const seed = (panel.params.seed as number) ?? null

  const [hovered, setHovered] = useState<number | null>(null)

  const { data, error, retry } = useFetch<SkipListResponse>(
    '/visualizations/skip-list',
    { keys, probability, max_level: maxLevel, search_for: searchFor, seed },
    [JSON.stringify(keys), probability, maxLevel, searchFor, seed],
  )

  const layout = useMemo(() => {
    if (!data) return null
    return {
      width: LEFT + data.towers.length * COLUMN + 46,
      height: TOP + data.levels_used * ROW + 48,
    }
  }, [data])

  if (keys.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No keys given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data || !layout)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        building
      </div>
    )

  const xOf = (rank: number) => LEFT + rank * COLUMN
  const yOf = (level: number) => TOP + (data.levels_used - 1 - level) * ROW

  const advanced = new Map<number, number[]>()
  data.search_trace.forEach((step) => {
    if (step.kind !== 'advance') return
    advanced.set(step.level, [...(advanced.get(step.level) ?? []), step.rank])
  })

  const onPath = new Set(data.search_trace.filter((s) => s.kind === 'advance').map((s) => s.rank))

  return (
    <SvgBoard
      width={layout.width}
      height={layout.height}
      hint={
        hovered !== null
          ? `key ${data.towers[hovered].key} · tower height ${data.towers[hovered].height}`
          : data.search_for !== null
            ? `searching ${data.search_for}: ${data.found ? 'found' : 'not present'} after ${data.comparisons} comparison${data.comparisons === 1 ? '' : 's'}, a scan would take ${data.towers.length / 2 | 0}`
            : `each key is promoted a level with probability ${data.probability}`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {data.towers.length} keys &middot; {data.levels_used} levels
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            lanes {data.lanes.map((lane) => lane.length).join(' / ')}
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">
            expected tower height {data.expected_height.toFixed(2)}
          </div>
        </div>
      }
    >
      <g key="lanes">
        {data.lanes.map((lane, level) => {
          const y = yOf(level) + BOX_H / 2
          const steps = advanced.get(level) ?? []

          return (
            <g key={level}>
              <text
                x={LEFT - 46}
                y={y}
                dominantBaseline="central"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                fill={palette.faint}
              >
                L{level}
              </text>
              <line
                x1={LEFT - 26}
                y1={y}
                x2={xOf(lane.length ? lane[lane.length - 1] : 0) + BOX_W}
                y2={y}
                stroke={palette.edgeIdle}
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              {lane.map((rank, index) => {
                const next = lane[index + 1]
                const litStep = steps.includes(rank)
                const to = next === undefined ? xOf(rank) + BOX_W + 18 : xOf(next)

                return (
                  <g key={rank}>
                    <line
                      x1={xOf(rank) + BOX_W}
                      y1={y}
                      x2={to - 6}
                      y2={y}
                      stroke={litStep ? palette.accent : palette.edgeIdle}
                      strokeWidth={litStep ? 2.2 : 1.2}
                    />
                    <path
                      d={`M ${to - 6} ${y} l -6 -3.5 l 0 7 z`}
                      fill={litStep ? palette.accent : palette.edgeIdle}
                    />
                  </g>
                )
              })}
            </g>
          )
        })}
      </g>

      <g key="head">
        <rect
          x={LEFT - 26}
          y={yOf(data.levels_used - 1)}
          width={18}
          height={(data.levels_used - 1) * ROW + BOX_H}
          rx="5"
          fill={palette.chipFill}
          stroke={palette.nodeStroke}
          strokeWidth="1.2"
        />
        <text
          x={LEFT - 17}
          y={yOf(0) + BOX_H + 13}
          textAnchor="middle"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          head
        </text>
      </g>

      {data.towers.map((tower, rank) => {
        const lit = hovered === rank
        const path = onPath.has(rank)
        const target = data.search_for !== null && tower.key === data.search_for

        return (
          <g
            key={rank}
            onMouseEnter={() => setHovered(rank)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            {Array.from({ length: tower.height }).map((_, level) => (
              <rect
                key={level}
                x={xOf(rank)}
                y={yOf(level)}
                width={BOX_W}
                height={BOX_H}
                rx="4"
                fill={target ? palette.accent : lit || path ? palette.chipFill : palette.nodeFill}
                fillOpacity={target ? 0.9 : 1}
                stroke={
                  target || lit ? palette.accent : path ? palette.series[2] : palette.nodeStroke
                }
                strokeWidth={target || lit ? 2 : path ? 1.6 : 1.1}
              />
            ))}
            <text
              x={xOf(rank) + BOX_W / 2}
              y={yOf(0) + BOX_H / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
              fill={target ? '#FFFFFF' : palette.ink}
            >
              {tower.key}
            </text>
            <text
              x={xOf(rank) + BOX_W / 2}
              y={yOf(0) + BOX_H + 13}
              textAnchor="middle"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? palette.accent : palette.faint}
            >
              h{tower.height}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
