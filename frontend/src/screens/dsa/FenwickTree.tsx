import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const CELL = 54
const TOP = 54

export default function FenwickTree({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const values = (panel.params.values as number[]) ?? []

  const tree = useMemo(() => {
    const table = new Array(values.length + 1).fill(0)
    for (let i = 0; i < values.length; i += 1) {
      let index = i + 1
      while (index <= values.length) {
        table[index] += values[i]
        index += index & -index
      }
    }
    return table
  }, [values])

  const covered = useMemo(() => {
    if (hovered === null) return { from: 0, to: 0, total: 0 }
    const span = hovered & -hovered
    return {
      from: hovered - span + 1,
      to: hovered,
      total: tree[hovered],
    }
  }, [hovered, tree])

  if (values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No array given
      </div>
    )
  }

  const width = 60 + values.length * CELL
  const height = TOP + 150

  return (
    <SvgBoard
      width={width}
      height={height}
      hint="hover a tree cell to see the range it stores"
      overlay={
        hovered !== null ? (
          <div className="pointer-events-none absolute right-3 top-3 text-right">
            <div className="font-mono text-[11px] text-primary">tree[{hovered}]</div>
            <div className="font-mono text-[10.5px] text-accentText">
              covers [{covered.from}, {covered.to}] = {covered.total}
            </div>
          </div>
        ) : undefined
      }
    >
      <text x={30} y={26} fontSize="10.5" fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
        values
      </text>
      {values.map((value, index) => {
        const inRange =
          hovered !== null && index + 1 >= covered.from && index + 1 <= covered.to
        return (
          <g key={`v${index}`}>
            <rect
              x={30 + index * CELL}
              y={TOP - 18}
              width={CELL - 6}
              height={30}
              rx="7"
              fill={inRange ? palette.accent : palette.nodeFill}
              fillOpacity={inRange ? 0.75 : 1}
              stroke={inRange ? palette.accent : palette.nodeStroke}
              strokeWidth="1.2"
            />
            <text
              x={30 + index * CELL + (CELL - 6) / 2}
              y={TOP - 3}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11.5"
              fontFamily="JetBrains Mono, monospace"
              fill={inRange ? '#FFFFFF' : palette.ink}
            >
              {value}
            </text>
            <text
              x={30 + index * CELL + (CELL - 6) / 2}
              y={TOP + 24}
              textAnchor="middle"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
              fill={palette.faint}
            >
              {index + 1}
            </text>
          </g>
        )
      })}

      <text x={30} y={TOP + 56} fontSize="10.5" fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
        fenwick tree
      </text>
      {tree.slice(1).map((value, index) => {
        const position = index + 1
        const lit = hovered === position
        const span = position & -position

        return (
          <g
            key={`t${position}`}
            onMouseEnter={() => setHovered(position)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={30 + index * CELL}
              y={TOP + 68}
              width={CELL - 6}
              height={30}
              rx="7"
              fill={lit ? palette.accent : palette.nodeFill}
              stroke={lit ? palette.accent : palette.nodeStroke}
              strokeWidth="1.2"
            />
            <text
              x={30 + index * CELL + (CELL - 6) / 2}
              y={TOP + 83}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11.5"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? '#FFFFFF' : palette.ink}
            >
              {value}
            </text>
            <text
              x={30 + index * CELL + (CELL - 6) / 2}
              y={TOP + 112}
              textAnchor="middle"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
              fill={palette.faint}
            >
              +{span}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
