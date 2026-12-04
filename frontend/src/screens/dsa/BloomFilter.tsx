import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { BloomFilterResponse } from '@/types/api'

const BIT = 15
const GAP = 3
const MARGIN = 26
const LIST_WIDTH = 150

export default function BloomFilter({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const items = (panel.params.items as string[]) ?? []
  const queries = (panel.params.queries as string[]) ?? []
  const bits = (panel.params.bits as number) ?? 64
  const hashes = (panel.params.hashes as number) ?? 3

  const [focus, setFocus] = useState<{ kind: 'item' | 'query'; index: number } | null>(null)

  const { data, error, retry } = useFetch<BloomFilterResponse>(
    '/visualizations/bloom-filter',
    { items, queries, bits, hashes },
    [JSON.stringify(items), JSON.stringify(queries), bits, hashes],
  )

  const layout = useMemo(() => {
    if (!data) return null

    const columns = Math.min(32, Math.ceil(Math.sqrt(data.bits * 2.2)))
    const rows = Math.ceil(data.bits / columns)
    const gridWidth = columns * (BIT + GAP) - GAP
    const gridHeight = rows * (BIT + GAP) - GAP
    const rowCount = Math.max(items.length, queries.length)

    return {
      columns,
      rows,
      gridWidth,
      gridHeight,
      width: MARGIN * 2 + gridWidth + LIST_WIDTH + 24,
      height: Math.max(MARGIN * 2 + gridHeight + 22, MARGIN * 2 + rowCount * 17 + 44),
    }
  }, [data, items.length, queries.length])

  if (items.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No items given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data || !layout)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        hashing
      </div>
    )

  const active = focus
    ? focus.kind === 'item'
      ? data.items[focus.index]?.positions ?? []
      : data.queries[focus.index]?.positions ?? []
    : []
  const lit = new Set(active)

  const listLeft = MARGIN + layout.gridWidth + 24
  const falseColour = palette.series[0]
  const trueColour = palette.series[2]

  return (
    <SvgBoard
      width={layout.width}
      height={layout.height}
      hint={
        focus
          ? focus.kind === 'item'
            ? `"${data.items[focus.index].item}" sets bits ${active.join(', ')}`
            : `"${data.queries[focus.index].item}" checks bits ${active.join(', ')} → ${
                data.queries[focus.index].false_positive
                  ? 'false positive'
                  : data.queries[focus.index].probably_present
                    ? 'probably present'
                    : 'definitely absent'
              }`
          : `${data.hashes} hash functions over ${data.bits} bits, ${data.bits_per_item.toFixed(1)} bits per item`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {data.filled} of {data.bits} bits set
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            fill {(data.fill_ratio * 100).toFixed(1)}% &middot; {data.item_count} items
          </div>
          <div className="font-mono text-[9.5px] text-accentText">
            false positive rate {(data.predicted_error_rate * 100).toFixed(2)}%
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">
            best k here would be {data.optimal_hashes}
          </div>
        </div>
      }
    >
      <g key="bits">
        {data.array.map((bit, index) => {
          const column = index % layout.columns
          const row = Math.floor(index / layout.columns)
          const highlighted = lit.has(index)

          return (
            <g key={index}>
              <rect
                x={MARGIN + column * (BIT + GAP)}
                y={MARGIN + row * (BIT + GAP)}
                width={BIT}
                height={BIT}
                rx="3"
                fill={
                  highlighted
                    ? palette.accent
                    : bit
                      ? palette.series[1]
                      : palette.nodeFill
                }
                fillOpacity={highlighted ? 1 : bit ? 0.75 : 1}
                stroke={highlighted ? palette.accent : palette.nodeStroke}
                strokeWidth={highlighted ? 1.8 : 0.8}
              />
              {highlighted && (
                <text
                  x={MARGIN + column * (BIT + GAP) + BIT / 2}
                  y={MARGIN + row * (BIT + GAP) + BIT / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="7"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#FFFFFF"
                >
                  {index}
                </text>
              )}
            </g>
          )
        })}
      </g>

      <text
        key="bitlabel"
        x={MARGIN}
        y={MARGIN + layout.gridHeight + 14}
        fontSize="9"
        fontFamily="JetBrains Mono, monospace"
        fill={palette.faint}
      >
        bit array, index 0 at the top left
      </text>

      <g key="items">
        <text
          x={listLeft}
          y={MARGIN - 8}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
          letterSpacing="0.6"
        >
          inserted
        </text>
        {data.items.map((entry, index) => {
          const on = focus?.kind === 'item' && focus.index === index
          return (
            <g
              key={entry.item}
              onMouseEnter={() => setFocus({ kind: 'item', index })}
              onMouseLeave={() => setFocus(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={listLeft - 5}
                y={MARGIN + index * 17 - 1}
                width={LIST_WIDTH - 8}
                height={15}
                rx="4"
                fill={on ? palette.accent : 'transparent'}
                fillOpacity={on ? 0.14 : 0}
              />
              <text
                x={listLeft}
                y={MARGIN + index * 17 + 7}
                dominantBaseline="central"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fill={on ? palette.accent : palette.ink}
              >
                {entry.item}
              </text>
              <text
                x={listLeft + LIST_WIDTH - 16}
                y={MARGIN + index * 17 + 7}
                textAnchor="end"
                dominantBaseline="central"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fill={palette.faint}
              >
                {entry.positions.join(' ')}
              </text>
            </g>
          )
        })}
      </g>

      <g key="queries">
        {data.queries.length > 0 && (
          <text
            x={listLeft}
            y={MARGIN + data.items.length * 17 + 18}
            fontSize="9"
            fontFamily="JetBrains Mono, monospace"
            fill={palette.faint}
            letterSpacing="0.6"
          >
            queried
          </text>
        )}
        {data.queries.map((query, index) => {
          const top = MARGIN + data.items.length * 17 + 28 + index * 17
          const on = focus?.kind === 'query' && focus.index === index
          const colour = query.false_positive
            ? falseColour
            : query.probably_present
              ? trueColour
              : palette.faint

          return (
            <g
              key={query.item + index}
              onMouseEnter={() => setFocus({ kind: 'query', index })}
              onMouseLeave={() => setFocus(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={listLeft - 5}
                y={top - 1}
                width={LIST_WIDTH - 8}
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
                {query.item}
              </text>
              <text
                x={listLeft + LIST_WIDTH - 16}
                y={top + 7}
                textAnchor="end"
                dominantBaseline="central"
                fontSize="8"
                fontFamily="JetBrains Mono, monospace"
                fill={colour}
              >
                {query.false_positive
                  ? 'false positive'
                  : query.probably_present
                    ? 'maybe'
                    : 'absent'}
              </text>
            </g>
          )
        })}
      </g>
    </SvgBoard>
  )
}
