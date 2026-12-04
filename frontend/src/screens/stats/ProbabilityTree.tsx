import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 640
const LEVEL = 130

interface Branch {
  label: string
  probability: number
  children?: Branch[]
}

interface Placed {
  id: string
  label: string
  probability: number
  cumulative: number
  x: number
  y: number
  parent: string | null
  leaf: boolean
}

export default function ProbabilityTree({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<string | null>(null)

  const branches = (panel.params.branches as Branch[]) ?? []

  const { nodes, depth } = useMemo(() => {
    const placed: Placed[] = []
    let maxDepth = 0

    function walk(
      items: Branch[],
      level: number,
      parent: string | null,
      cumulative: number,
      low: number,
      high: number,
    ) {
      maxDepth = Math.max(maxDepth, level)
      const slice = (high - low) / Math.max(items.length, 1)

      items.forEach((branch, index) => {
        const id = `${parent ?? 'root'}-${index}`
        const centre = low + slice * (index + 0.5)
        const chance = cumulative * branch.probability

        placed.push({
          id,
          label: branch.label,
          probability: branch.probability,
          cumulative: chance,
          x: centre,
          y: 46 + level * LEVEL,
          parent,
          leaf: !branch.children || branch.children.length === 0,
        })

        if (branch.children?.length) {
          walk(branch.children, level + 1, id, chance, low + slice * index, low + slice * (index + 1))
        }
      })
    }

    walk(branches, 0, null, 1, 30, WIDTH - 30)
    return { nodes: placed, depth: maxDepth }
  }, [branches])

  const byId = useMemo(
    () => Object.fromEntries(nodes.map((node) => [node.id, node])),
    [nodes],
  )

  const ancestry = useMemo(() => {
    const set = new Set<string>()
    let current = hovered
    while (current) {
      set.add(current)
      current = byId[current]?.parent ?? null
    }
    return set
  }, [hovered, byId])

  if (branches.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No branches given
      </div>
    )
  }

  const height = 100 + depth * LEVEL
  const active = hovered ? byId[hovered] : null

  return (
    <SvgBoard
      width={WIDTH}
      height={height}
      hint="hover an outcome to trace its path"
      overlay={
        active ? (
          <div className="pointer-events-none absolute right-3 top-3 text-right">
            <div className="font-mono text-[11px] text-primary">{active.label}</div>
            <div className="font-mono text-[10.5px] text-accentText">
              P = {active.cumulative.toFixed(4)}
            </div>
          </div>
        ) : undefined
      }
    >
      {nodes.map((node) => {
        const parent = node.parent ? byId[node.parent] : null
        const x1 = parent ? parent.x : WIDTH / 2
        const y1 = parent ? parent.y : 14
        const lit = ancestry.has(node.id)

        return (
          <g key={`e-${node.id}`}>
            <line
              x1={x1}
              y1={y1}
              x2={node.x}
              y2={node.y}
              stroke={lit ? palette.accent : palette.edgeIdle}
              strokeWidth={lit ? 2.4 : 1.3}
            />
            <text
              x={(x1 + node.x) / 2}
              y={(y1 + node.y) / 2 - 5}
              textAnchor="middle"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? palette.accent : palette.faint}
            >
              {node.probability}
            </text>
          </g>
        )
      })}

      <circle cx={WIDTH / 2} cy={14} r={6} fill={palette.nodeStroke} />

      {nodes.map((node) => {
        const lit = ancestry.has(node.id)
        return (
          <g
            key={node.id}
            onMouseEnter={() => setHovered(node.id)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={node.x - 34}
              y={node.y - 14}
              width={68}
              height={28}
              rx="8"
              fill={lit ? palette.accent : palette.nodeFill}
              stroke={lit ? palette.accent : palette.nodeStroke}
              strokeWidth="1.3"
            />
            <text
              x={node.x}
              y={node.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fill={lit ? '#FFFFFF' : palette.ink}
            >
              {node.label}
            </text>
            {node.leaf && (
              <text
                x={node.x}
                y={node.y + 26}
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fill={palette.faint}
              >
                {node.cumulative.toFixed(3)}
              </text>
            )}
          </g>
        )
      })}
    </SvgBoard>
  )
}
