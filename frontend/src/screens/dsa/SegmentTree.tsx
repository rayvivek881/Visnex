import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 760
const LEVEL = 74

interface Node {
  id: number
  low: number
  high: number
  value: number
  depth: number
  x: number
  parent: number | null
}

export default function SegmentTree({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const values = (panel.params.values as number[]) ?? []
  const operation = (panel.params.operation as string) ?? 'sum'
  const queryLow = (panel.params.query_low as number | null) ?? null
  const queryHigh = (panel.params.query_high as number | null) ?? null

  const combine = (a: number, b: number) =>
    operation === 'min' ? Math.min(a, b) : operation === 'max' ? Math.max(a, b) : a + b

  const { nodes, depth } = useMemo(() => {
    const built: Node[] = []
    let maxDepth = 0
    let counter = 0

    function build(low: number, high: number, level: number, parent: number | null, left: number, right: number): number {
      const id = counter
      counter += 1
      maxDepth = Math.max(maxDepth, level)
      const centre = (left + right) / 2

      if (low === high) {
        built.push({ id, low, high, value: values[low], depth: level, x: centre, parent })
        return values[low]
      }

      const mid = Math.floor((low + high) / 2)
      const placeholder = built.length
      built.push({ id, low, high, value: 0, depth: level, x: centre, parent })

      const leftValue = build(low, mid, level + 1, id, left, centre)
      const rightValue = build(mid + 1, high, level + 1, id, centre, right)
      const combined = combine(leftValue, rightValue)
      built[placeholder].value = combined

      return combined
    }

    if (values.length > 0) build(0, values.length - 1, 0, null, 30, WIDTH - 30)
    return { nodes: built, depth: maxDepth }
  }, [values, operation])

  const inQuery = (node: Node) =>
    queryLow !== null && queryHigh !== null && node.low >= queryLow && node.high <= queryHigh

  if (values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No array given
      </div>
    )
  }

  const byId = Object.fromEntries(nodes.map((node) => [node.id, node]))
  const active = hovered !== null ? byId[hovered] : null
  const height = 86 + depth * LEVEL

  return (
    <SvgBoard
      width={WIDTH}
      height={height}
      hint="hover a node to see the range it covers"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">{operation} segment tree</div>
          {active && (
            <div className="font-mono text-[10.5px] text-accentText">
              [{active.low}, {active.high}] = {active.value}
            </div>
          )}
        </div>
      }
    >
      {nodes.map((node) => {
        if (node.parent === null) return null
        const parent = byId[node.parent]
        return (
          <line
            key={`e${node.id}`}
            x1={parent.x}
            y1={34 + parent.depth * LEVEL}
            x2={node.x}
            y2={34 + node.depth * LEVEL}
            stroke={palette.edgeIdle}
            strokeWidth="1.2"
          />
        )
      })}

      {nodes.map((node) => {
        const lit = hovered === node.id
        const covered = inQuery(node)

        return (
          <g
            key={node.id}
            onMouseEnter={() => setHovered(node.id)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={node.x - 26}
              y={34 + node.depth * LEVEL - 14}
              width={52}
              height={28}
              rx="7"
              fill={lit || covered ? palette.accent : palette.nodeFill}
              fillOpacity={covered && !lit ? 0.72 : 1}
              stroke={lit || covered ? palette.accent : palette.nodeStroke}
              strokeWidth="1.3"
            />
            <text
              x={node.x}
              y={34 + node.depth * LEVEL}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
              fill={lit || covered ? '#FFFFFF' : palette.ink}
            >
              {node.value}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
