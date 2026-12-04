import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 640
const ROW = 44
const BUCKET_WIDTH = 64
const CHIP = 54

export default function HashChaining({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const buckets = (panel.params.buckets as number) ?? 7
  const keys = (panel.params.keys as number[]) ?? []

  const table = useMemo(() => {
    const slots: number[][] = Array.from({ length: buckets }, () => [])
    for (const key of keys) slots[((key % buckets) + buckets) % buckets].push(key)
    return slots
  }, [buckets, keys])

  const longest = Math.max(1, ...table.map((slot) => slot.length))
  const height = 30 + buckets * ROW

  return (
    <SvgBoard
      width={Math.max(WIDTH, BUCKET_WIDTH + 40 + longest * CHIP)}
      height={height}
      hint="hover a bucket to highlight its chain"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right font-mono text-[10px] text-tertiary">
          {keys.length} keys &middot; {buckets} buckets
          <br />
          load factor {(keys.length / buckets).toFixed(2)}
        </div>
      }
    >
      {table.map((slot, index) => {
        const y = 18 + index * ROW
        const active = hovered === index

        return (
          <g
            key={index}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={14}
              y={y}
              width={BUCKET_WIDTH}
              height={32}
              rx="7"
              fill={active ? palette.accent : palette.chipFill}
              stroke={active ? palette.accent : palette.nodeStroke}
              strokeWidth="1.3"
            />
            <text
              x={14 + BUCKET_WIDTH / 2}
              y={y + 16}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11.5"
              fontFamily="JetBrains Mono, monospace"
              fill={active ? '#FFFFFF' : palette.faint}
            >
              {index}
            </text>

            {slot.map((key, position) => {
              const x = 14 + BUCKET_WIDTH + 22 + position * CHIP
              return (
                <g key={key}>
                  <line
                    x1={x - 22}
                    y1={y + 16}
                    x2={x}
                    y2={y + 16}
                    stroke={active ? palette.accent : palette.edgeIdle}
                    strokeWidth={active ? 2 : 1.3}
                  />
                  <rect
                    x={x}
                    y={y + 2}
                    width={CHIP - 14}
                    height={28}
                    rx="7"
                    fill={active ? palette.accent : palette.nodeFill}
                    fillOpacity={active ? 0.9 : 1}
                    stroke={active ? palette.accent : palette.nodeStroke}
                    strokeWidth="1.2"
                  />
                  <text
                    x={x + (CHIP - 14) / 2}
                    y={y + 16}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fill={active ? '#FFFFFF' : palette.ink}
                  >
                    {key}
                  </text>
                </g>
              )
            })}

            {slot.length > 1 && (
              <text
                x={14 + BUCKET_WIDTH + 22 + slot.length * CHIP + 2}
                y={y + 16}
                dominantBaseline="central"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fill={palette.series[1]}
              >
                {slot.length - 1} collision{slot.length > 2 ? 's' : ''}
              </text>
            )}
          </g>
        )
      })}
    </SvgBoard>
  )
}
