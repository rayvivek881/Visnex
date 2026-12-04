import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 680
const LEVEL_HEIGHT = 72
const RADIUS = 20

interface Placed {
  index: number
  value: number
  x: number
  y: number
  depth: number
  parent: number | null
}

export default function TreeHeap({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const values = (panel.params.values as number[]) ?? []
  const kind = (panel.params.kind as string) ?? 'min_heap'

  const { nodes, height } = useMemo(() => {
    const depthOf = (index: number) => Math.floor(Math.log2(index + 1))
    const maxDepth = values.length ? depthOf(values.length - 1) : 0

    const placed: Placed[] = values.map((value, index) => {
      const depth = depthOf(index)
      const countAtDepth = 2 ** depth
      const positionInRow = index - (2 ** depth - 1)
      const slot = (positionInRow + 0.5) / countAtDepth

      return {
        index,
        value,
        x: slot * WIDTH,
        y: 42 + depth * LEVEL_HEIGHT,
        depth,
        parent: index === 0 ? null : Math.floor((index - 1) / 2),
      }
    })

    return { nodes: placed, height: 84 + maxDepth * LEVEL_HEIGHT }
  }, [values])

  const related = useMemo(() => {
    if (hovered === null) return new Set<number>()
    const set = new Set<number>([hovered])
    const parent = Math.floor((hovered - 1) / 2)
    if (hovered > 0) set.add(parent)
    if (hovered * 2 + 1 < values.length) set.add(hovered * 2 + 1)
    if (hovered * 2 + 2 < values.length) set.add(hovered * 2 + 2)
    return set
  }, [hovered, values.length])

  const violations = useMemo(() => {
    const bad = new Set<number>()
    for (let i = 1; i < values.length; i += 1) {
      const parent = Math.floor((i - 1) / 2)
      const broken =
        kind === 'max_heap' ? values[parent] < values[i] : values[parent] > values[i]
      if (kind.includes('heap') && broken) bad.add(i)
    }
    return bad
  }, [values, kind])

  if (values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No values given
      </div>
    )
  }

  return (
    <SvgBoard
      width={WIDTH}
      height={height}
      hint="hover a node to trace its parent and children"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">{kind.replace('_', ' ')}</div>
          <div className="font-mono text-[10px] text-tertiary">
            {values.length} nodes
            {violations.size > 0 && ` · ${violations.size} violating`}
          </div>
        </div>
      }
    >
      {nodes.map((node) => {
        if (node.parent === null) return null
        const parent = nodes[node.parent]
        const active = related.has(node.index) && related.has(node.parent)
        return (
          <line
            key={`e${node.index}`}
            x1={parent.x}
            y1={parent.y}
            x2={node.x}
            y2={node.y}
            stroke={active ? palette.accent : palette.edgeIdle}
            strokeWidth={active ? 2.4 : 1.4}
            strokeLinecap="round"
          />
        )
      })}

      {nodes.map((node) => {
        const active = hovered === node.index
        const near = related.has(node.index)
        const bad = violations.has(node.index)

        return (
          <g
            key={node.index}
            onMouseEnter={() => setHovered(node.index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            {active && (
              <circle cx={node.x} cy={node.y} r={RADIUS + 5} fill={palette.accent} opacity="0.12" />
            )}
            <circle
              cx={node.x}
              cy={node.y}
              r={RADIUS}
              fill={active ? palette.accent : near ? palette.chipStroke : palette.nodeFill}
              stroke={bad ? palette.series[1] : near ? palette.accent : palette.nodeStroke}
              strokeWidth={bad ? 2.2 : near ? 1.9 : 1.3}
            />
            <text
              x={node.x}
              y={node.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="12.5"
              fontFamily="JetBrains Mono, monospace"
              fill={active ? '#FFFFFF' : palette.ink}
            >
              {node.value}
            </text>
            {active && (
              <text
                x={node.x}
                y={node.y - RADIUS - 9}
                textAnchor="middle"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fill={palette.faint}
              >
                i={node.index}
              </text>
            )}
          </g>
        )
      })}
    </SvgBoard>
  )
}
