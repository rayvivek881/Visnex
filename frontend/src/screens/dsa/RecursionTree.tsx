import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 860
const LEVEL = 76

interface Call {
  label: string
  result?: number | string
  children?: Call[]
}

interface Placed {
  id: string
  label: string
  result?: number | string
  x: number
  depth: number
  parent: string | null
}

export default function RecursionTree({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<string | null>(null)

  const root = (panel.params.root as Call | null) ?? null

  const { nodes, depth, repeats } = useMemo(() => {
    const placed: Placed[] = []
    const seen: Record<string, number> = {}
    let maxDepth = 0

    function walk(call: Call, level: number, parent: string | null, low: number, high: number) {
      const id = `${parent ?? 'r'}/${call.label}/${placed.length}`
      maxDepth = Math.max(maxDepth, level)
      seen[call.label] = (seen[call.label] ?? 0) + 1

      placed.push({
        id,
        label: call.label,
        result: call.result,
        x: (low + high) / 2,
        depth: level,
        parent,
      })

      const children = call.children ?? []
      const slice = (high - low) / Math.max(children.length, 1)
      children.forEach((child, index) =>
        walk(child, level + 1, id, low + slice * index, low + slice * (index + 1)),
      )
    }

    if (root) walk(root, 0, null, 24, WIDTH - 24)

    return {
      nodes: placed,
      depth: maxDepth,
      repeats: Object.entries(seen).filter(([, count]) => count > 1).length,
    }
  }, [root])

  if (!root) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No call tree given
      </div>
    )
  }

  const byId = Object.fromEntries(nodes.map((node) => [node.id, node]))
  const sameLabel = hovered ? byId[hovered]?.label : null

  return (
    <SvgBoard
      width={WIDTH}
      height={90 + depth * LEVEL}
      hint="hover a call to highlight every repeat of it"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">{nodes.length} calls</div>
          {repeats > 0 && (
            <div className="font-mono text-[10px] text-accentText">
              {repeats} recomputed subproblems
            </div>
          )}
        </div>
      }
    >
      {nodes.map((node) => {
        if (!node.parent) return null
        const parent = byId[node.parent]
        return (
          <line
            key={`e${node.id}`}
            x1={parent.x}
            y1={40 + parent.depth * LEVEL}
            x2={node.x}
            y2={40 + node.depth * LEVEL}
            stroke={palette.edgeIdle}
            strokeWidth="1.2"
          />
        )
      })}

      {nodes.map((node) => {
        const lit = sameLabel !== null && node.label === sameLabel
        return (
          <g
            key={node.id}
            onMouseEnter={() => setHovered(node.id)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={node.x - 34}
              y={40 + node.depth * LEVEL - 14}
              width={68}
              height={28}
              rx="8"
              fill={lit ? palette.accent : palette.nodeFill}
              stroke={lit ? palette.accent : palette.nodeStroke}
              strokeWidth="1.3"
            />
            <text
              x={node.x}
              y={40 + node.depth * LEVEL}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? '#FFFFFF' : palette.ink}
            >
              {node.label}
            </text>
            {node.result !== undefined && (
              <text
                x={node.x}
                y={40 + node.depth * LEVEL + 24}
                textAnchor="middle"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                fill={palette.faint}
              >
                = {node.result}
              </text>
            )}
          </g>
        )
      })}
    </SvgBoard>
  )
}
