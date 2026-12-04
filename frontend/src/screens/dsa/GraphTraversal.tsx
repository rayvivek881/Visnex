import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { TraversalResponse } from '@/types/api'
import PlaybackBar from './PlaybackBar'
import { usePlayback } from './usePlayback'

interface Edge {
  source: string
  target: string
}

const WIDTH = 560
const HEIGHT = 360
const RADIUS = 21

export default function GraphTraversal({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const edges = (panel.params.edges as Edge[]) ?? []
  const start = (panel.params.start as string) ?? edges[0]?.source ?? ''
  const directed = (panel.params.directed as boolean) ?? false
  const [mode, setMode] = useState((panel.params.mode as string) ?? 'bfs')

  const { data, error, retry } = useFetch<TraversalResponse>(
    '/visualizations/traversal',
    { edges, start, mode, directed },
    [JSON.stringify(edges), start, mode, directed],
  )

  const total = data?.frames.length ?? 0
  const { frame, setFrame, playing, setPlaying } = usePlayback(total, 750)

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
    const radius = Math.min(WIDTH, HEIGHT) / 2 - RADIUS - 32
    nodes.forEach((name, index) => {
      const angle = (index / Math.max(nodes.length, 1)) * Math.PI * 2 - Math.PI / 2
      map[name] = {
        x: WIDTH / 2 + radius * Math.cos(angle),
        y: HEIGHT / 2 + radius * Math.sin(angle),
      }
    })
    return map
  }, [nodes])

  if (edges.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No edges given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        walking
      </div>
    )
  }

  const current = data.frames[Math.min(frame, total - 1)]
  const visited = new Set(current?.visited ?? [])
  const frontier = new Set(current?.frontier ?? [])

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <SvgBoard
          width={WIDTH}
          height={HEIGHT}
          overlay={
            <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
              <div className="pointer-events-none font-mono text-[10.5px] text-primary">
                {current?.visited.join(' → ')}
              </div>
              <div className="pointer-events-none font-mono text-[10px] text-tertiary">
                {mode === 'bfs' ? 'queue' : 'stack'}: {current?.frontier.join(', ') || 'empty'}
              </div>
              <div className="flex gap-1">
                {['bfs', 'dfs'].map((option) => (
                  <button
                    key={option}
                    onClick={() => setMode(option)}
                    className={
                      mode === option
                        ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                        : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
                    }
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          {edges.map((edge, index) => {
            const from = positions[edge.source]
            const to = positions[edge.target]
            if (!from || !to) return null
            const walked = visited.has(edge.source) && visited.has(edge.target)

            return (
              <line
                key={index}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={walked ? palette.accent : palette.edgeIdle}
                strokeWidth={walked ? 2.3 : 1.3}
                strokeOpacity={walked ? 0.85 : 0.5}
              />
            )
          })}

          {nodes.map((name) => {
            const position = positions[name]
            const isCurrent = current?.current === name
            const seen = visited.has(name)
            const queued = frontier.has(name)

            return (
              <g key={name}>
                {isCurrent && (
                  <circle cx={position.x} cy={position.y} r={RADIUS + 7}
                    fill={palette.accent} opacity="0.2" />
                )}
                <circle
                  cx={position.x}
                  cy={position.y}
                  r={isCurrent ? RADIUS + 2 : RADIUS}
                  fill={
                    isCurrent
                      ? palette.accent
                      : seen
                        ? palette.chipStroke
                        : queued
                          ? palette.nodeFill
                          : palette.nodeFill
                  }
                  stroke={isCurrent || seen ? palette.accent : queued ? palette.series[1] : palette.nodeStroke}
                  strokeWidth={queued && !seen ? 2.2 : 1.4}
                  strokeDasharray={queued && !seen ? '3 2' : undefined}
                />
                <text x={position.x} y={position.y} textAnchor="middle"
                  dominantBaseline="central" fontSize="12.5" fontWeight="500"
                  fill={isCurrent ? '#FFFFFF' : palette.ink}>
                  {name}
                </text>
                {seen && (
                  <text x={position.x} y={position.y - RADIUS - 8} textAnchor="middle"
                    fontSize="9" fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
                    {current.visited.indexOf(name) + 1}
                  </text>
                )}
              </g>
            )
          })}
        </SvgBoard>
      </div>

      <div className="pb-4">
        <PlaybackBar
          frame={frame}
          total={total}
          playing={playing}
          note={current?.note}
          onToggle={() => setPlaying(!playing)}
          onScrub={(value) => {
            setPlaying(false)
            setFrame(value)
          }}
        />
      </div>
    </div>
  )
}
