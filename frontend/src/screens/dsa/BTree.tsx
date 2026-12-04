import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { BTreeResponse } from '@/types/api'

const CELL = 36
const NODE_H = 32
const GAP = 24
const LEVEL = 86
const MARGIN = 26

export default function BTree({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const keys = (panel.params.keys as number[]) ?? []
  const degree = (panel.params.degree as number) ?? 2
  const searchFor = (panel.params.search_for as number) ?? null

  const [hovered, setHovered] = useState<number | null>(null)

  const { data, error, retry } = useFetch<BTreeResponse>(
    '/visualizations/b-tree',
    { keys, degree, search_for: searchFor },
    [JSON.stringify(keys), degree, searchFor],
  )

  const layout = useMemo(() => {
    if (!data) return null

    const byId = new Map(data.nodes.map((node) => [node.node_id, node]))
    const widthOf = (node: (typeof data.nodes)[number]) =>
      Math.max(CELL, node.keys.length * CELL) + 14

    const positions = new Map<number, { x: number; y: number; width: number }>()
    let cursor = MARGIN

    const place = (nodeId: number): number => {
      const node = byId.get(nodeId)
      if (!node) return cursor

      const width = widthOf(node)
      const y = MARGIN + node.depth * LEVEL

      if (node.leaf) {
        const x = cursor
        cursor += width + GAP
        positions.set(nodeId, { x, y, width })
        return x + width / 2
      }

      const centres = node.children.map(place)
      const centre = (centres[0] + centres[centres.length - 1]) / 2
      const x = centre - width / 2
      positions.set(nodeId, { x, y, width })
      return centre
    }

    place(data.root_id)

    const right = Math.max(
      ...[...positions.values()].map((position) => position.x + position.width),
    )

    return {
      positions,
      byId,
      width: right + MARGIN,
      height: MARGIN * 2 + (data.height - 1) * LEVEL + NODE_H + 18,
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

  const onPath = new Set(data.search_path)

  return (
    <SvgBoard
      width={layout.width}
      height={layout.height}
      hint={
        hovered !== null && layout.byId.get(hovered)
          ? `node ${hovered} · depth ${layout.byId.get(hovered)!.depth} · keys [${layout.byId.get(hovered)!.keys.join(', ')}]`
          : data.search_for !== null
            ? `looking up ${data.search_for}: ${data.found ? 'found' : 'not present'} in ${data.search_path.length} node${data.search_path.length === 1 ? '' : 's'}`
            : `order ${2 * data.degree}, each node holds ${data.degree - 1} to ${data.max_keys} keys`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            B-tree, min degree {data.degree}
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            {data.key_count} keys &middot; {data.node_count} nodes &middot; height{' '}
            {data.height}
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">
            {data.events.filter((event) => event.kind === 'split').length} splits
            {data.balanced ? ' · every leaf level' : ''}
          </div>
        </div>
      }
    >
      <g key="edges">
        {data.nodes.map((node) =>
          node.leaf
            ? null
            : node.children.map((childId, slot) => {
                const parent = layout.positions.get(node.node_id)
                const child = layout.positions.get(childId)
                if (!parent || !child) return null

                const fromX = parent.x + 7 + slot * ((parent.width - 14) / node.children.length)
                const lit = onPath.has(node.node_id) && onPath.has(childId)

                return (
                  <path
                    key={`${node.node_id}-${childId}`}
                    d={`M ${fromX} ${parent.y + NODE_H} C ${fromX} ${parent.y + NODE_H + 28}, ${child.x + child.width / 2} ${child.y - 28}, ${child.x + child.width / 2} ${child.y}`}
                    fill="none"
                    stroke={lit ? palette.accent : palette.edgeIdle}
                    strokeWidth={lit ? 2 : 1.3}
                  />
                )
              }),
        )}
      </g>

      {data.nodes.map((node) => {
        const position = layout.positions.get(node.node_id)
        if (!position) return null

        const lit = hovered === node.node_id
        const path = onPath.has(node.node_id)
        const cellWidth = (position.width - 14) / Math.max(1, node.keys.length)

        return (
          <g
            key={node.node_id}
            onMouseEnter={() => setHovered(node.node_id)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={position.x}
              y={position.y}
              width={position.width}
              height={NODE_H}
              rx="7"
              fill={palette.nodeFill}
              stroke={lit || path ? palette.accent : palette.nodeStroke}
              strokeWidth={lit ? 2.2 : path ? 1.8 : 1.3}
            />

            {node.keys.map((key, index) => {
              const left = position.x + 7 + index * cellWidth
              const target = data.search_for !== null && key === data.search_for

              return (
                <g key={index}>
                  {index > 0 && (
                    <line
                      x1={left}
                      y1={position.y + 4}
                      x2={left}
                      y2={position.y + NODE_H - 4}
                      stroke={palette.nodeStroke}
                      strokeWidth="1"
                      strokeOpacity="0.7"
                    />
                  )}
                  {target && (
                    <rect
                      x={left}
                      y={position.y + 2}
                      width={cellWidth}
                      height={NODE_H - 4}
                      rx="4"
                      fill={palette.accent}
                      fillOpacity="0.18"
                    />
                  )}
                  <text
                    x={left + cellWidth / 2}
                    y={position.y + NODE_H / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fill={target ? palette.accent : palette.ink}
                  >
                    {key}
                  </text>
                </g>
              )
            })}

            {!node.leaf &&
              Array.from({ length: node.keys.length + 1 }).map((_, slot) => (
                <circle
                  key={`slot${slot}`}
                  cx={position.x + 7 + slot * ((position.width - 14) / (node.keys.length + 1))}
                  cy={position.y + NODE_H}
                  r="2"
                  fill={palette.faint}
                />
              ))}
          </g>
        )
      })}
    </SvgBoard>
  )
}
