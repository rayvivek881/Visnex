import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 660
const RADIUS = 20

export default function UnionFind({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const size = (panel.params.size as number) ?? 0
  const unions = (panel.params.unions as number[][]) ?? []

  const { parent, groups } = useMemo(() => {
    const table = Array.from({ length: size }, (_, index) => index)

    function find(node: number): number {
      while (table[node] !== node) {
        table[node] = table[table[node]]
        node = table[node]
      }
      return node
    }

    for (const [a, b] of unions) {
      if (a >= size || b >= size) continue
      const rootA = find(a)
      const rootB = find(b)
      if (rootA !== rootB) table[rootB] = rootA
    }

    const buckets: Record<number, number[]> = {}
    for (let i = 0; i < size; i += 1) {
      const root = find(i)
      buckets[root] = buckets[root] ?? []
      buckets[root].push(i)
    }

    return { parent: table, groups: Object.values(buckets) }
  }, [size, unions])

  const rootOf = (node: number) => {
    let current = node
    while (parent[current] !== current) current = parent[current]
    return current
  }

  if (size === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No elements given
      </div>
    )
  }

  const hoveredRoot = hovered !== null ? rootOf(hovered) : null
  let cursorY = 54
  const positions: Record<number, { x: number; y: number }> = {}

  groups.forEach((group) => {
    const step = Math.min(72, (WIDTH - 80) / Math.max(group.length, 1))
    group.forEach((node, index) => {
      positions[node] = { x: 50 + index * step, y: cursorY }
    })
    cursorY += 78
  })

  return (
    <SvgBoard
      width={WIDTH}
      height={cursorY + 20}
      hint="hover an element to light up its set"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {groups.length} disjoint set{groups.length > 1 ? 's' : ''}
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            {size} elements &middot; {unions.length} unions
          </div>
        </div>
      }
    >
      {groups.map((group, groupIndex) => {
        const lit = hoveredRoot !== null && rootOf(group[0]) === hoveredRoot
        const colour = palette.series[groupIndex % palette.series.length]

        return (
          <g key={groupIndex}>
            <text x={18} y={positions[group[0]].y} fontSize="10"
              fontFamily="JetBrains Mono, monospace" dominantBaseline="central"
              fill={lit ? colour : palette.faint}>
              {groupIndex}
            </text>
            {group.map((node) => {
              const isRoot = parent[node] === node
              return (
                <g
                  key={node}
                  onMouseEnter={() => setHovered(node)}
                  onMouseLeave={() => setHovered(null)}
                  style={{ cursor: 'pointer' }}
                >
                  <circle
                    cx={positions[node].x}
                    cy={positions[node].y}
                    r={RADIUS}
                    fill={lit ? colour : palette.nodeFill}
                    fillOpacity={lit ? 0.9 : 1}
                    stroke={lit ? colour : palette.nodeStroke}
                    strokeWidth={isRoot ? 2.4 : 1.3}
                  />
                  <text
                    x={positions[node].x}
                    y={positions[node].y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="11.5"
                    fontFamily="JetBrains Mono, monospace"
                    fill={lit ? '#FFFFFF' : palette.ink}
                  >
                    {node}
                  </text>
                  {isRoot && (
                    <text x={positions[node].x} y={positions[node].y - RADIUS - 8}
                      textAnchor="middle" fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
                      root
                    </text>
                  )}
                </g>
              )
            })}
          </g>
        )
      })}
    </SvgBoard>
  )
}
