import { useEffect, useMemo, useRef, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { TopologicalResponse } from '@/types/api'

const RADIUS = 19
const LAYER = 92
const SPREAD = 86
const TOP = 46
const SIDE = 46
const STRIP = 62
const FRAME_MS = 900

export default function TopologicalSort({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const edges = (panel.params.edges as { source: string; target: string }[]) ?? []
  const nodes = (panel.params.nodes as string[]) ?? []

  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [hovered, setHovered] = useState<string | null>(null)
  const timerRef = useRef(0)

  const { data, error, retry } = useFetch<TopologicalResponse>(
    '/visualizations/topological',
    { edges, nodes },
    [JSON.stringify(edges), JSON.stringify(nodes)],
  )

  useEffect(() => {
    if (!data) return
    setCursor(0)
    setPlaying(true)
  }, [data])

  useEffect(() => {
    if (!data || !playing) return
    if (cursor >= data.frames.length - 1) {
      setPlaying(false)
      return
    }
    timerRef.current = window.setTimeout(() => setCursor((value) => value + 1), FRAME_MS)
    return () => window.clearTimeout(timerRef.current)
  }, [data, playing, cursor])

  const layout = useMemo(() => {
    if (!data) return null

    const byLayer = new Map<number, string[]>()
    data.nodes.forEach((name) => {
      const level = data.levels[name] ?? 0
      byLayer.set(level, [...(byLayer.get(level) ?? []), name])
    })

    const widest = Math.max(...[...byLayer.values()].map((row) => row.length), 1)
    const depth = Math.max(...byLayer.keys(), 0)
    const width = SIDE * 2 + Math.max(widest - 1, 0) * SPREAD + RADIUS * 2
    const position = new Map<string, { x: number; y: number }>()

    byLayer.forEach((row, level) => {
      const span = (row.length - 1) * SPREAD
      row.forEach((name, index) => {
        position.set(name, {
          x: width / 2 - span / 2 + index * SPREAD,
          y: TOP + level * LAYER,
        })
      })
    })

    return {
      position,
      width,
      height: TOP + depth * LAYER + RADIUS + STRIP,
    }
  }, [data])

  if (edges.length === 0 && nodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No edges given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data || !layout)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        ordering
      </div>
    )

  const frame = data.frames[Math.min(cursor, data.frames.length - 1)]
  const taken = new Set(frame.order)
  const ready = new Set(frame.ready)
  const relaxed = new Set(frame.relaxed)
  const stuck = new Set(data.cycle)

  const colourOf = (name: string) =>
    stuck.has(name) && cursor === data.frames.length - 1
      ? palette.series[0]
      : name === frame.removed
        ? palette.accent
        : taken.has(name)
          ? palette.faint
          : ready.has(name)
            ? palette.series[2]
            : palette.nodeFill

  const textOf = (name: string) =>
    taken.has(name) || ready.has(name) || name === frame.removed ? '#FFFFFF' : palette.ink

  return (
    <SvgBoard
      width={layout.width}
      height={layout.height}
      stagger={0}
      hint={
        hovered
          ? `${hovered} · ${frame.indegree[hovered] ?? 0} edge${(frame.indegree[hovered] ?? 0) === 1 ? '' : 's'} still pointing at it`
          : frame.note
      }
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div className="pointer-events-none font-mono text-[10.5px] text-primary">
            {data.acyclic ? 'acyclic' : 'has a cycle'} &middot; {data.nodes.length} vertices
          </div>
          {!data.acyclic && (
            <div className="pointer-events-none font-mono text-[9.5px]" style={{ color: palette.series[0] }}>
              stuck on {data.cycle.join(', ')}
            </div>
          )}
          <div className="pointer-events-none font-mono text-[9.5px] text-tertiary">
            step {cursor} of {data.frames.length - 1}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <button
              onClick={() => {
                if (cursor >= data.frames.length - 1) setCursor(0)
                setPlaying(!playing)
              }}
              className="rounded-full bg-accentSoft px-2.5 py-0.5 text-[10px] font-medium text-accentText transition-opacity hover:opacity-80"
            >
              {playing ? 'pause' : cursor >= data.frames.length - 1 ? 'replay' : 'play'}
            </button>
            <input
              type="range"
              min={0}
              max={data.frames.length - 1}
              value={cursor}
              onChange={(event) => {
                setPlaying(false)
                setCursor(Number(event.target.value))
              }}
              className="h-1 w-20 accent-accentText"
            />
          </div>
        </div>
      }
    >
      <g key="edges">
        {data.edges.map((edge) => {
          const from = layout.position.get(edge.source)
          const to = layout.position.get(edge.target)
          if (!from || !to) return null

          const live = edge.source === frame.removed && relaxed.has(edge.target)
          const done = taken.has(edge.source)
          const angle = Math.atan2(to.y - from.y, to.x - from.x)
          const sx = from.x + Math.cos(angle) * RADIUS
          const sy = from.y + Math.sin(angle) * RADIUS
          const tx = to.x - Math.cos(angle) * (RADIUS + 7)
          const ty = to.y - Math.sin(angle) * (RADIUS + 7)

          return (
            <g key={`${edge.source}-${edge.target}`}>
              <line
                x1={sx}
                y1={sy}
                x2={tx}
                y2={ty}
                stroke={live ? palette.accent : done ? palette.edgeIdle : palette.nodeStroke}
                strokeWidth={live ? 2.4 : 1.3}
                strokeOpacity={done && !live ? 0.35 : 1}
              />
              <path
                d={`M ${tx} ${ty} l ${-8 * Math.cos(angle - 0.4)} ${-8 * Math.sin(angle - 0.4)} l ${-8 * Math.cos(angle + 0.4) + 8 * Math.cos(angle - 0.4)} ${-8 * Math.sin(angle + 0.4) + 8 * Math.sin(angle - 0.4)} z`}
                fill={live ? palette.accent : done ? palette.edgeIdle : palette.nodeStroke}
                fillOpacity={done && !live ? 0.35 : 1}
              />
            </g>
          )
        })}
      </g>

      {data.nodes.map((name) => {
        const spot = layout.position.get(name)
        if (!spot) return null

        const count = frame.indegree[name] ?? 0
        const lit = hovered === name
        const isReady = ready.has(name)

        return (
          <g
            key={name}
            onMouseEnter={() => setHovered(name)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            {isReady && (
              <circle
                cx={spot.x}
                cy={spot.y}
                r={RADIUS + 5}
                fill="none"
                stroke={palette.series[2]}
                strokeWidth="1.4"
                strokeDasharray="3 3"
              />
            )}
            <circle
              cx={spot.x}
              cy={spot.y}
              r={RADIUS}
              fill={colourOf(name)}
              fillOpacity={taken.has(name) && name !== frame.removed ? 0.45 : 1}
              stroke={lit ? palette.ink : palette.nodeStroke}
              strokeWidth={lit ? 2.2 : 1.2}
            />
            <text
              x={spot.x}
              y={spot.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11.5"
              fontFamily="JetBrains Mono, monospace"
              fill={textOf(name)}
            >
              {name.length > 5 ? `${name.slice(0, 4)}…` : name}
            </text>
            {!taken.has(name) && (
              <>
                <circle
                  cx={spot.x + RADIUS - 2}
                  cy={spot.y - RADIUS + 2}
                  r="8"
                  fill={count === 0 ? palette.series[2] : palette.chipFill}
                  stroke={palette.nodeStroke}
                  strokeWidth="0.8"
                />
                <text
                  x={spot.x + RADIUS - 2}
                  y={spot.y - RADIUS + 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                  fill={count === 0 ? '#FFFFFF' : palette.faint}
                >
                  {count}
                </text>
              </>
            )}
          </g>
        )
      })}

      <g key="strip">
        <text
          x={SIDE - 24}
          y={layout.height - STRIP + 22}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
          letterSpacing="0.6"
        >
          order so far
        </text>
        {frame.order.map((name, index) => (
          <g key={name}>
            <rect
              x={SIDE - 24 + index * 46}
              y={layout.height - STRIP + 30}
              width={40}
              height={22}
              rx="5"
              fill={name === frame.removed ? palette.accent : palette.chipFill}
              stroke={palette.nodeStroke}
              strokeWidth="1"
            />
            <text
              x={SIDE - 24 + index * 46 + 20}
              y={layout.height - STRIP + 41}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fill={name === frame.removed ? '#FFFFFF' : palette.ink}
            >
              {name.length > 5 ? `${name.slice(0, 4)}…` : name}
            </text>
          </g>
        ))}
      </g>
    </SvgBoard>
  )
}
