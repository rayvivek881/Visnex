import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 620
const HEIGHT = 440
const RADIUS = 32

interface Transition {
  from: string
  to: string
  label?: string
}

export default function StateMachine({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<string | null>(null)

  const states = (panel.params.states as string[]) ?? []
  const transitions = (panel.params.transitions as Transition[]) ?? []
  const initial = (panel.params.initial as string | null) ?? states[0] ?? null
  const accepting = (panel.params.accepting as string[]) ?? []

  const positions = useMemo(() => {
    const map: Record<string, { x: number; y: number }> = {}
    const radius = Math.min(WIDTH, HEIGHT) / 2 - RADIUS - 44

    states.forEach((state, index) => {
      const angle = (index / Math.max(states.length, 1)) * Math.PI * 2 - Math.PI / 2
      map[state] = {
        x: WIDTH / 2 + radius * Math.cos(angle),
        y: HEIGHT / 2 + radius * Math.sin(angle),
      }
    })

    return map
  }, [states])

  if (states.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No states given
      </div>
    )
  }

  return (
    <SvgBoard
      width={WIDTH}
      height={HEIGHT}
      hint="hover a state to see its outgoing transitions"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right font-mono text-[10px] text-tertiary">
          {states.length} states &middot; {transitions.length} transitions
        </div>
      }
    >
      <defs>
        <marker id="s-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5"
          markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={palette.edgeIdle} />
        </marker>
        <marker id="s-arrow-lit" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5"
          markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={palette.accent} />
        </marker>
      </defs>

      {transitions.map((transition, index) => {
        const a = positions[transition.from]
        const b = positions[transition.to]
        if (!a || !b) return null
        const lit = hovered === transition.from

        if (transition.from === transition.to) {
          return (
            <g key={index}>
              <circle cx={a.x} cy={a.y - RADIUS - 15} r={16} fill="none"
                stroke={lit ? palette.accent : palette.edgeIdle}
                strokeWidth={lit ? 2.2 : 1.3} />
              <text x={a.x} y={a.y - RADIUS - 37} textAnchor="middle" fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fill={lit ? palette.accent : palette.faint}>
                {transition.label ?? ''}
              </text>
            </g>
          )
        }

        const dx = b.x - a.x
        const dy = b.y - a.y
        const length = Math.hypot(dx, dy) || 1
        const offsetX = (-dy / length) * 16
        const offsetY = (dx / length) * 16
        const midX = (a.x + b.x) / 2 + offsetX
        const midY = (a.y + b.y) / 2 + offsetY

        return (
          <g key={index}>
            <path
              d={`M ${a.x + (dx / length) * RADIUS} ${a.y + (dy / length) * RADIUS} Q ${midX} ${midY} ${b.x - (dx / length) * RADIUS} ${b.y - (dy / length) * RADIUS}`}
              fill="none"
              stroke={lit ? palette.accent : palette.edgeIdle}
              strokeWidth={lit ? 2.4 : 1.4}
              markerEnd={lit ? 'url(#s-arrow-lit)' : 'url(#s-arrow)'}
            />
            {transition.label && (
              <text x={midX} y={midY - 5} textAnchor="middle" fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fill={lit ? palette.accent : palette.faint}>
                {transition.label}
              </text>
            )}
          </g>
        )
      })}

      {states.map((state) => {
        const lit = hovered === state
        const isAccepting = accepting.includes(state)
        const isInitial = state === initial
        const position = positions[state]

        return (
          <g
            key={state}
            onMouseEnter={() => setHovered(state)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            {isInitial && (
              <path
                d={`M ${position.x - RADIUS - 26} ${position.y} L ${position.x - RADIUS - 5} ${position.y}`}
                stroke={palette.nodeStroke}
                strokeWidth="1.6"
                markerEnd="url(#s-arrow)"
              />
            )}
            <circle cx={position.x} cy={position.y} r={RADIUS}
              fill={lit ? palette.accent : palette.nodeFill}
              stroke={lit ? palette.accent : palette.nodeStroke} strokeWidth="1.6" />
            {isAccepting && (
              <circle cx={position.x} cy={position.y} r={RADIUS - 5} fill="none"
                stroke={lit ? '#FFFFFF' : palette.nodeStroke} strokeWidth="1.3" />
            )}
            <text x={position.x} y={position.y} textAnchor="middle" dominantBaseline="central"
              fontSize="12" fontWeight="500" fill={lit ? '#FFFFFF' : palette.ink}>
              {state}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
