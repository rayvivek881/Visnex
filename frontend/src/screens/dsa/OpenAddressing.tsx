import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { OpenAddressingResponse } from '@/types/api'

const SLOT = 44
const GAP = 5
const TOP = 72
const MARGIN = 26
const LIST_W = 168

const RULES: Record<string, string> = {
  linear: 'h(k) + i',
  quadratic: 'h(k) + i²',
  double: 'h(k) + i·h₂(k)',
}

export default function OpenAddressing({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const keys = (panel.params.keys as number[]) ?? []
  const size = (panel.params.size as number) ?? 11
  const probe = (panel.params.probe as string) ?? 'linear'
  const lookups = (panel.params.lookups as number[]) ?? []

  const [focus, setFocus] = useState<{ kind: 'place' | 'look'; index: number } | null>(null)

  const { data, error, retry } = useFetch<OpenAddressingResponse>(
    '/visualizations/open-addressing',
    { keys, size, probe, lookups },
    [JSON.stringify(keys), size, probe, JSON.stringify(lookups)],
  )

  const layout = useMemo(() => {
    if (!data) return null
    const columns = Math.min(data.size, 16)
    const rows = Math.ceil(data.size / columns)
    const gridWidth = columns * (SLOT + GAP) - GAP
    const rowCount = data.placements.length + data.lookups.length + 2

    return {
      columns,
      rows,
      gridWidth,
      width: MARGIN * 2 + gridWidth + LIST_W + 20,
      height: Math.max(TOP + rows * (SLOT + 26) + 30, MARGIN * 2 + rowCount * 17 + 30),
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
        probing
      </div>
    )

  const trail = focus
    ? focus.kind === 'place'
      ? data.placements[focus.index]?.trail ?? []
      : data.lookups[focus.index]?.trail ?? []
    : []
  const landing = focus?.kind === 'place' ? data.placements[focus.index]?.slot : null
  const trailOrder = new Map(trail.map((slot, index) => [slot, index]))

  const slotPosition = (index: number) => ({
    x: MARGIN + (index % layout.columns) * (SLOT + GAP),
    y: TOP + Math.floor(index / layout.columns) * (SLOT + 26),
  })

  const listLeft = MARGIN + layout.gridWidth + 20

  return (
    <SvgBoard
      width={layout.width}
      height={layout.height}
      hint={
        focus
          ? focus.kind === 'place'
            ? `${data.placements[focus.index].key}: home ${data.placements[focus.index].home}, probed ${trail.join(' → ')} — landed at ${landing}`
            : `${data.lookups[focus.index].key}: probed ${trail.join(' → ')} — ${data.lookups[focus.index].outcome}`
          : `${probe} probing, slot = ${RULES[probe] ?? probe} mod ${data.size}`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            load factor {(data.load_factor * 100).toFixed(0)}%
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            {data.occupied} of {data.size} slots filled
          </div>
          <div className="font-mono text-[9.5px] text-accentText">
            {data.average_probes.toFixed(2)} probes on average, worst {data.worst_probes}
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">
            longest run {data.longest_cluster}
          </div>
        </div>
      }
    >
      <g key="slots">
        {data.table.map((value, index) => {
          const position = slotPosition(index)
          const order = trailOrder.get(index)
          const visited = order !== undefined
          const landed = landing === index && focus?.kind === 'place'

          return (
            <g key={index}>
              <rect
                x={position.x}
                y={position.y}
                width={SLOT}
                height={SLOT}
                rx="7"
                fill={
                  landed
                    ? palette.accent
                    : visited
                      ? palette.chipFill
                      : value === null
                        ? 'transparent'
                        : palette.nodeFill
                }
                stroke={
                  landed
                    ? palette.accent
                    : visited
                      ? palette.series[2]
                      : value === null
                        ? palette.edgeIdle
                        : palette.nodeStroke
                }
                strokeWidth={landed ? 2.4 : visited ? 1.8 : 1.1}
                strokeDasharray={value === null && !visited ? '4 4' : undefined}
              />
              {value !== null && (
                <text
                  x={position.x + SLOT / 2}
                  y={position.y + SLOT / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="13"
                  fontFamily="JetBrains Mono, monospace"
                  fill={landed ? '#FFFFFF' : palette.ink}
                >
                  {value}
                </text>
              )}
              {visited && !landed && (
                <circle
                  cx={position.x + SLOT - 7}
                  cy={position.y + 7}
                  r="7"
                  fill={palette.series[2]}
                />
              )}
              {visited && !landed && (
                <text
                  x={position.x + SLOT - 7}
                  y={position.y + 7}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="8"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#FFFFFF"
                >
                  {order! + 1}
                </text>
              )}
              <text
                x={position.x + SLOT / 2}
                y={position.y + SLOT + 13}
                textAnchor="middle"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                fill={visited ? palette.series[2] : palette.faint}
              >
                {index}
              </text>
            </g>
          )
        })}
      </g>

      <g key="placements">
        <text
          x={listLeft}
          y={MARGIN}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
          letterSpacing="0.6"
        >
          inserted
        </text>
        {data.placements.map((placement, index) => {
          const on = focus?.kind === 'place' && focus.index === index
          const top = MARGIN + 14 + index * 17

          return (
            <g
              key={placement.key}
              onMouseEnter={() => setFocus({ kind: 'place', index })}
              onMouseLeave={() => setFocus(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={listLeft - 5}
                y={top - 1}
                width={LIST_W - 10}
                height={15}
                rx="4"
                fill={on ? palette.accent : 'transparent'}
                fillOpacity={on ? 0.14 : 0}
              />
              <text
                x={listLeft}
                y={top + 7}
                dominantBaseline="central"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fill={on ? palette.accent : palette.ink}
              >
                {placement.key}
              </text>
              <text
                x={listLeft + 46}
                y={top + 7}
                dominantBaseline="central"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fill={palette.faint}
              >
                h={placement.home}
              </text>
              <text
                x={listLeft + LIST_W - 18}
                y={top + 7}
                textAnchor="end"
                dominantBaseline="central"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fill={placement.probes > 1 ? palette.series[0] : palette.faint}
              >
                {placement.probes} probe{placement.probes === 1 ? '' : 's'}
              </text>
            </g>
          )
        })}
      </g>

      <g key="lookups">
        {data.lookups.length > 0 && (
          <text
            x={listLeft}
            y={MARGIN + 24 + data.placements.length * 17}
            fontSize="9"
            fontFamily="JetBrains Mono, monospace"
            fill={palette.faint}
            letterSpacing="0.6"
          >
            looked up
          </text>
        )}
        {data.lookups.map((lookup, index) => {
          const top = MARGIN + 38 + data.placements.length * 17 + index * 17
          const on = focus?.kind === 'look' && focus.index === index
          const colour = lookup.outcome === 'found' ? palette.series[2] : palette.faint

          return (
            <g
              key={`${lookup.key}-${index}`}
              onMouseEnter={() => setFocus({ kind: 'look', index })}
              onMouseLeave={() => setFocus(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={listLeft - 5}
                y={top - 1}
                width={LIST_W - 10}
                height={15}
                rx="4"
                fill={on ? colour : 'transparent'}
                fillOpacity={on ? 0.16 : 0}
              />
              <text
                x={listLeft}
                y={top + 7}
                dominantBaseline="central"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fill={colour}
              >
                {lookup.key}
              </text>
              <text
                x={listLeft + LIST_W - 18}
                y={top + 7}
                textAnchor="end"
                dominantBaseline="central"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fill={colour}
              >
                {lookup.outcome} in {lookup.probes}
              </text>
            </g>
          )
        })}
      </g>
    </SvgBoard>
  )
}
