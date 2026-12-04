import { useEffect, useMemo, useState } from 'react'
import { post } from '@/api/client'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { TrieNode, TrieResponse } from '@/types/api'

const NODE_RADIUS = 17
const LEVEL_HEIGHT = 68
const VIEW_WIDTH = 660

export default function Trie({ panel }: ScreenProps) {
  const [data, setData] = useState<TrieResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [hovered, setHovered] = useState<number | null>(null)
  const { palette } = useTheme()

  const words = (panel.params.words as string[]) ?? []
  const prefix = (panel.params.prefix as string | null) ?? null

  useEffect(() => {
    if (words.length === 0) return
    let active = true

    post<TrieResponse>('/visualizations/trie', { words, prefix })
      .then((response) => {
        if (active) setData(response)
      })
      .catch((caught) => {
        if (active) setError((caught as Error).message)
      })

    return () => {
      active = false
    }
  }, [words.join('|'), prefix, attempt])

  const layout = useMemo(() => {
    if (!data) return { positions: {} as Record<number, { x: number; y: number }>, height: 0 }

    const byDepth: Record<number, number[]> = {}
    for (const node of data.nodes) {
      byDepth[node.depth] = byDepth[node.depth] ?? []
      byDepth[node.depth].push(node.node_id)
    }

    const positions: Record<number, { x: number; y: number }> = {}
    const maxDepth = Math.max(...data.nodes.map((node) => node.depth))

    for (let depth = 0; depth <= maxDepth; depth += 1) {
      const row = byDepth[depth] ?? []
      const gap = VIEW_WIDTH / (row.length + 1)
      row.forEach((nodeId, index) => {
        positions[nodeId] = { x: gap * (index + 1), y: 36 + depth * LEVEL_HEIGHT }
      })
    }

    return { positions, height: 76 + maxDepth * LEVEL_HEIGHT }
  }, [data])

  const byId = useMemo(() => {
    const map: Record<number, TrieNode> = {}
    for (const node of data?.nodes ?? []) map[node.node_id] = node
    return map
  }, [data])

  const ancestry = useMemo(() => {
    const set = new Set<number>()
    let current = hovered
    while (current !== null && current !== undefined) {
      set.add(current)
      current = byId[current]?.parent_id ?? null
    }
    return set
  }, [hovered, byId])

  const hoveredWord = useMemo(() => {
    if (hovered === null) return null
    const letters: string[] = []
    let current: number | null = hovered
    while (current !== null && current !== undefined) {
      const node: TrieNode | undefined = byId[current]
      if (!node) break
      if (node.char) letters.unshift(node.char)
      current = node.parent_id
    }
    return letters.join('')
  }, [hovered, byId])

  const descendantWords = useMemo(() => {
    if (!data || !hoveredWord) return []
    return data.words.filter((word) => word.startsWith(hoveredWord))
  }, [data, hoveredWord])

  if (error) {
    return <PanelError message={error} onRetry={() => setAttempt((count) => count + 1)} />
  }

  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        building trie
      </div>
    )
  }

  return (
    <SvgBoard
      width={VIEW_WIDTH}
      height={layout.height}
      hint="hover a node to trace the string it spells"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          {hoveredWord ? (
            <>
              <div className="font-mono text-[12px] text-primary">
                {hoveredWord || 'root'}
              </div>
              <div className="font-mono text-[10px] text-accentText">
                {descendantWords.length} word{descendantWords.length === 1 ? '' : 's'} below
              </div>
              <div className="font-mono text-[10px] text-tertiary">
                {descendantWords.slice(0, 4).join(', ')}
              </div>
            </>
          ) : (
            <>
              <div className="font-mono text-[11px] text-primary">
                {data.words.length} words &middot; {data.nodes.length} nodes
              </div>
              {data.prefix && (
                <div className="font-mono text-[10px] text-accentText">
                  prefix "{data.prefix}" &rarr; {data.matches.join(', ')}
                </div>
              )}
            </>
          )}
        </div>
      }
    >
      {data.nodes.map((node) => {
        if (node.parent_id === null) return null
        const from = layout.positions[node.parent_id]
        const to = layout.positions[node.node_id]
        if (!from || !to) return null

        const traced = ancestry.has(node.node_id) && ancestry.has(node.parent_id)

        return (
          <line
            key={`edge-${node.node_id}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={traced ? palette.accent : node.in_prefix ? palette.accent : palette.edgeIdle}
            strokeOpacity={traced || node.in_prefix ? 1 : 0.55}
            strokeWidth={traced ? 2.8 : node.in_prefix ? 2.2 : 1.3}
            strokeLinecap="round"
          />
        )
      })}

      {data.nodes.map((node) => {
        const position = layout.positions[node.node_id]
        if (!position) return null

        const traced = ancestry.has(node.node_id)
        const active = hovered === node.node_id

        return (
          <g
            key={node.node_id}
            onMouseEnter={() => setHovered(node.node_id)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            {active && (
              <circle
                cx={position.x}
                cy={position.y}
                r={NODE_RADIUS + 6}
                fill={palette.accent}
                opacity="0.16"
              />
            )}
            <circle
              cx={position.x}
              cy={position.y}
              r={active ? NODE_RADIUS + 1.5 : NODE_RADIUS}
              fill={
                traced || node.in_prefix
                  ? palette.accent
                  : node.is_word_end
                    ? palette.chipStroke
                    : palette.nodeFill
              }
              stroke={traced || node.in_prefix ? palette.accent : palette.nodeStroke}
              strokeWidth={node.is_word_end ? 2.2 : 1.3}
            />
            <text
              x={position.x}
              y={position.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="12"
              fontFamily="JetBrains Mono, monospace"
              fill={traced || node.in_prefix ? '#FFFFFF' : palette.ink}
            >
              {node.char || '●'}
            </text>
            {node.is_word_end && !traced && (
              <circle
                cx={position.x + NODE_RADIUS - 3}
                cy={position.y - NODE_RADIUS + 3}
                r={3}
                fill={palette.series[2]}
              />
            )}
          </g>
        )
      })}
    </SvgBoard>
  )
}
