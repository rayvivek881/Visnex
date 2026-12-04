import { useEffect, useMemo, useRef, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { AvlResponse } from '@/types/api'

const RADIUS = 18
const LEVEL = 72
const TOP = 42
const MARGIN = 34
const FRAME_MS = 1000

const NAMES: Record<string, string> = {
  LL: 'right rotation',
  RR: 'left rotation',
  LR: 'left, then right',
  RL: 'right, then left',
}

export default function AvlRotations({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const keys = (panel.params.keys as number[]) ?? []
  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [hovered, setHovered] = useState<number | null>(null)
  const timerRef = useRef(0)

  const { data, error, retry } = useFetch<AvlResponse>(
    '/visualizations/avl',
    { keys },
    [JSON.stringify(keys)],
  )

  useEffect(() => {
    if (!data) return
    setCursor(data.frames.length - 1)
    setPlaying(false)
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

    const frame = data.frames[Math.min(cursor, data.frames.length - 1)]
    if (!frame.nodes.length) return null

    const deepest = Math.max(...frame.nodes.map((node) => node.depth))
    const childOf = (key: number, side: string) =>
      frame.nodes.find((node) => node.parent === key && node.side === side)

    const slot = Math.max(50, Math.min(84, 640 / frame.nodes.length))
    const position = new Map<number, { x: number; y: number }>()
    let column = 0

    const place = (key: number) => {
      const node = frame.nodes.find((entry) => entry.key === key)
      if (!node) return

      const left = childOf(key, 'left')
      if (left) place(left.key)

      position.set(key, {
        x: MARGIN + RADIUS + column * slot,
        y: TOP + node.depth * LEVEL,
      })
      column += 1

      const right = childOf(key, 'right')
      if (right) place(right.key)
    }

    const root = frame.nodes.find((node) => node.depth === 0)
    if (root) place(root.key)

    const xs = [...position.values()].map((spot) => spot.x)

    return {
      frame,
      position,
      width: Math.max(Math.max(...xs, MARGIN) + MARGIN + RADIUS, 360),
      height: TOP + deepest * LEVEL + RADIUS + 48,
    }
  }, [data, cursor])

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
        balancing
      </div>
    )

  const { frame, position } = layout
  const rotated = new Set(frame.rotations.map((rotation) => rotation.pivot))

  return (
    <SvgBoard
      width={layout.width}
      height={layout.height}
      stagger={0}
      hint={
        hovered !== null
          ? `key ${hovered} · height ${frame.nodes.find((n) => n.key === hovered)?.height} · balance ${frame.nodes.find((n) => n.key === hovered)?.balance}`
          : frame.note
      }
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div className="pointer-events-none font-mono text-[10.5px] text-primary">
            {frame.nodes.length} keys &middot; height {frame.height}
          </div>
          <div className="pointer-events-none font-mono text-[9.5px] text-tertiary">
            {data.rotation_count} rotation{data.rotation_count === 1 ? '' : 's'} in all
          </div>
          {frame.rotations.length > 0 && (
            <div className="pointer-events-none font-mono text-[9.5px]" style={{ color: palette.accent }}>
              {NAMES[frame.rotations[0].kind]} at {frame.rotations[0].pivot}
            </div>
          )}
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
        {frame.nodes.map((node) => {
          if (node.parent === null) return null
          const from = position.get(node.parent)
          const to = position.get(node.key)
          if (!from || !to) return null

          return (
            <line
              key={`${node.parent}-${node.key}`}
              x1={from.x}
              y1={from.y + RADIUS}
              x2={to.x}
              y2={to.y - RADIUS}
              stroke={rotated.has(node.parent) ? palette.accent : palette.edgeIdle}
              strokeWidth={rotated.has(node.parent) ? 2.2 : 1.3}
            />
          )
        })}
      </g>

      {frame.nodes.map((node) => {
        const spot = position.get(node.key)
        if (!spot) return null

        const fresh = node.key === frame.inserted
        const pivot = rotated.has(node.key)
        const heavy = Math.abs(node.balance) === 1

        return (
          <g
            key={node.key}
            onMouseEnter={() => setHovered(node.key)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            {pivot && (
              <circle
                cx={spot.x}
                cy={spot.y}
                r={RADIUS + 6}
                fill="none"
                stroke={palette.accent}
                strokeWidth="1.6"
                strokeDasharray="3 3"
              />
            )}
            <circle
              cx={spot.x}
              cy={spot.y}
              r={RADIUS}
              fill={fresh ? palette.accent : palette.nodeFill}
              stroke={
                hovered === node.key ? palette.ink : pivot ? palette.accent : palette.nodeStroke
              }
              strokeWidth={hovered === node.key ? 2.2 : 1.3}
            />
            <text
              x={spot.x}
              y={spot.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11.5"
              fontFamily="JetBrains Mono, monospace"
              fill={fresh ? '#FFFFFF' : palette.ink}
            >
              {node.key}
            </text>
            <text
              x={spot.x + RADIUS + 3}
              y={spot.y - RADIUS + 3}
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
              fill={heavy ? palette.series[3] : palette.faint}
            >
              {node.balance > 0 ? `+${node.balance}` : node.balance}
            </text>
          </g>
        )
      })}

      <g key="tape">
        <text
          x={MARGIN}
          y={layout.height - 16}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          inserting
        </text>
        {data.keys.map((key, index) => (
          <text
            key={index}
            x={MARGIN + 62 + index * 26}
            y={layout.height - 16}
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
            fill={
              index === cursor ? palette.accent : index < cursor ? palette.ink : palette.faint
            }
            fillOpacity={index > cursor ? 0.45 : 1}
          >
            {key}
          </text>
        ))}
      </g>
    </SvgBoard>
  )
}
