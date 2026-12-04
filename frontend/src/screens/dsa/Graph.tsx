import { useEffect, useMemo, useState } from 'react'
import { post } from '@/api/client'
import PanelError from '@/components/PanelError'
import { ScreenProps } from '@/registry/screenRegistry'
import { ShortestPathResponse } from '@/types/api'
import { useTheme } from '@/theme/ThemeProvider'

interface EdgeInput {
  source: string
  target: string
  weight?: number | null
}

const NODE_RADIUS = 19
const VIEW_WIDTH = 640
const VIEW_HEIGHT = 420

export default function Graph({ panel }: ScreenProps) {
  const [result, setResult] = useState<ShortestPathResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [hovered, setHovered] = useState<string | null>(null)
  const { palette } = useTheme()

  const edges = (panel.params.edges as EdgeInput[]) ?? []
  const source = (panel.params.source as string) ?? ''
  const target = (panel.params.target as string) ?? ''
  const directed = (panel.params.directed as boolean) ?? true

  const nodes = useMemo(() => {
    const names: string[] = []
    for (const edge of edges) {
      if (!names.includes(edge.source)) names.push(edge.source)
      if (!names.includes(edge.target)) names.push(edge.target)
    }
    return names
  }, [edges])

  const positions = useMemo(() => {
    const map: Record<string, { x: number; y: number }> = {}
    const radius = Math.min(VIEW_WIDTH, VIEW_HEIGHT) / 2 - NODE_RADIUS - 34
    const centreX = VIEW_WIDTH / 2
    const centreY = VIEW_HEIGHT / 2

    nodes.forEach((name, index) => {
      const angle = (index / Math.max(nodes.length, 1)) * Math.PI * 2 - Math.PI / 2
      map[name] = {
        x: centreX + radius * Math.cos(angle),
        y: centreY + radius * Math.sin(angle),
      }
    })

    return map
  }, [nodes])

  useEffect(() => {
    if (edges.length === 0 || !source || !target) return
    let active = true

    post<ShortestPathResponse>('/visualizations/shortest-path', {
      edges,
      source,
      target,
      directed,
    })
      .then((response) => {
        if (active) setResult(response)
      })
      .catch((caught) => {
        if (active) setError(caught.message)
      })

    return () => {
      active = false
    }
  }, [JSON.stringify(edges), source, target, directed, attempt])

  const pathEdges = useMemo(() => {
    const set = new Set<string>()
    if (!result) return set
    for (let i = 0; i < result.path.length - 1; i += 1) {
      set.add(`${result.path[i]}->${result.path[i + 1]}`)
    }
    return set
  }, [result])

  if (error) {
    return <PanelError message={error} onRetry={() => setAttempt((count) => count + 1)} />
  }

  return (
    <div className="relative h-full w-full">
      <svg viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} className="h-full w-full">
        <defs>
          <marker
            id="arrow-idle"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={palette.edgeIdle} />
          </marker>
          <marker
            id="arrow-path"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={palette.accent} />
          </marker>
        </defs>

        {edges.map((edge) => {
          const from = positions[edge.source]
          const to = positions[edge.target]
          if (!from || !to) return null

          const onPath = pathEdges.has(`${edge.source}->${edge.target}`)
          const touched =
            hovered !== null && (edge.source === hovered || edge.target === hovered)
          const showWeight = edge.weight !== undefined && edge.weight !== null
          const midX = (from.x + to.x) / 2
          const midY = (from.y + to.y) / 2

          return (
            <g key={`${edge.source}-${edge.target}`}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={onPath || touched ? palette.accent : palette.edgeIdle}
                strokeWidth={onPath ? 2.6 : touched ? 2.2 : 1.4}
                strokeOpacity={hovered !== null && !touched && !onPath ? 0.35 : 1}
                strokeLinecap="round"
                markerEnd={directed ? (onPath ? 'url(#arrow-path)' : 'url(#arrow-idle)') : undefined}
              />
              {showWeight && (
                <g>
                  <rect
                    x={midX - 12}
                    y={midY - 9}
                    width="24"
                    height="18"
                    rx="5"
                    fill={palette.chipFill}
                    stroke={onPath ? palette.accent : palette.chipStroke}
                    strokeWidth={onPath ? 1.2 : 1}
                  />
                  <text
                    x={midX}
                    y={midY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10.5"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                    fill={onPath ? palette.accent : palette.faint}
                  >
                    {edge.weight}
                  </text>
                </g>
              )}
            </g>
          )
        })}

        {nodes.map((name) => {
          const position = positions[name]
          const onPath = result?.path.includes(name) ?? false
          const isEndpoint = name === source || name === target
          const active = hovered === name
          const neighbour =
            hovered !== null &&
            edges.some(
              (edge) =>
                (edge.source === hovered && edge.target === name) ||
                (edge.target === hovered && edge.source === name),
            )

          return (
            <g
              key={name}
              onMouseEnter={() => setHovered(name)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            >
              {active && (
                <circle
                  cx={position.x}
                  cy={position.y}
                  r={NODE_RADIUS + 7}
                  fill={palette.accent}
                  opacity="0.15"
                />
              )}
              {onPath && (
                <circle
                  cx={position.x}
                  cy={position.y}
                  r={NODE_RADIUS + 4}
                  fill={palette.accent}
                  opacity="0.08"
                />
              )}
              <circle
                cx={position.x}
                cy={position.y}
                r={active ? NODE_RADIUS + 2 : NODE_RADIUS}
                fill={
                  isEndpoint || active
                    ? palette.accent
                    : neighbour
                      ? palette.chipStroke
                      : palette.nodeFill
                }
                fillOpacity={hovered !== null && !active && !neighbour && !onPath ? 0.5 : 1}
                stroke={onPath || active || neighbour ? palette.accent : palette.nodeStroke}
                strokeWidth={onPath || active ? 1.9 : 1.3}
              />
              <text
                x={position.x}
                y={position.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="12.5"
                fontWeight="500"
                fill={isEndpoint || active ? '#FFFFFF' : palette.ink}
              >
                {name}
              </text>
              {active && result?.distances?.[name] !== undefined && (
                <text
                  x={position.x}
                  y={position.y - NODE_RADIUS - 9}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  fill={palette.faint}
                >
                  d = {result.distances[name]}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {result && result.reachable && (
        <div className="pointer-events-none absolute left-3.5 top-3 space-y-0.5">
          <div className="font-mono text-[11px] text-primary">{result.path.join(' → ')}</div>
          {result.weighted && (
            <div className="font-mono text-[10px] text-tertiary">cost {result.total_cost}</div>
          )}
        </div>
      )}
    </div>
  )
}
