import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { MarkovResponse } from '@/types/api'

const WIDTH = 560
const HEIGHT = 420
const RADIUS = 30

export default function MarkovChain({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const matrix = (panel.params.matrix as number[][]) ?? []
  const states = (panel.params.states as string[]) ?? matrix.map((_, i) => `S${i}`)

  const { data, error, retry } = useFetch<MarkovResponse>(
    '/visualizations/markov',
    { matrix },
    [JSON.stringify(matrix)],
  )

  const positions = useMemo(() => {
    const radius = Math.min(WIDTH, HEIGHT) / 2 - RADIUS - 46
    return states.map((_, index) => {
      const angle = (index / Math.max(states.length, 1)) * Math.PI * 2 - Math.PI / 2
      return {
        x: WIDTH / 2 + radius * Math.cos(angle),
        y: HEIGHT / 2 + radius * Math.sin(angle),
      }
    })
  }, [states.length])

  if (matrix.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No transition matrix given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />

  return (
    <SvgBoard
      width={WIDTH}
      height={HEIGHT}
      hint="hover a state to see where it goes"
      overlay={
        data?.steady_state ? (
          <div className="pointer-events-none absolute right-3 top-3 text-right">
            <div className="font-mono text-[10px] text-tertiary">steady state</div>
            {states.map((state, index) => (
              <div key={state} className="font-mono text-[10.5px] text-primary">
                {state} {data.steady_state![index].toFixed(4)}
              </div>
            ))}
          </div>
        ) : undefined
      }
    >
      <defs>
        <marker id="m-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5"
          markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={palette.edgeIdle} />
        </marker>
        <marker id="m-arrow-lit" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5"
          markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={palette.accent} />
        </marker>
      </defs>

      {matrix.map((row, from) =>
        row.map((probability, to) => {
          if (probability <= 0) return null
          const lit = hovered === from
          const a = positions[from]
          const b = positions[to]

          if (from === to) {
            return (
              <g key={`${from}-${to}`}>
                <circle cx={a.x} cy={a.y - RADIUS - 14} r={15} fill="none"
                  stroke={lit ? palette.accent : palette.edgeIdle}
                  strokeWidth={lit ? 2.2 : 1.3} />
                <text x={a.x} y={a.y - RADIUS - 34} textAnchor="middle" fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fill={lit ? palette.accent : palette.faint}>
                  {probability}
                </text>
              </g>
            )
          }

          const dx = b.x - a.x
          const dy = b.y - a.y
          const length = Math.hypot(dx, dy) || 1
          const offsetX = (-dy / length) * 14
          const offsetY = (dx / length) * 14
          const midX = (a.x + b.x) / 2 + offsetX
          const midY = (a.y + b.y) / 2 + offsetY

          return (
            <g key={`${from}-${to}`}>
              <path
                d={`M ${a.x + (dx / length) * RADIUS} ${a.y + (dy / length) * RADIUS} Q ${midX} ${midY} ${b.x - (dx / length) * RADIUS} ${b.y - (dy / length) * RADIUS}`}
                fill="none"
                stroke={lit ? palette.accent : palette.edgeIdle}
                strokeWidth={lit ? 2.4 : 1.3}
                markerEnd={lit ? 'url(#m-arrow-lit)' : 'url(#m-arrow)'}
              />
              <text x={midX} y={midY - 4} textAnchor="middle" fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fill={lit ? palette.accent : palette.faint}>
                {probability}
              </text>
            </g>
          )
        }),
      )}

      {states.map((state, index) => {
        const lit = hovered === index
        const weight = data?.steady_state?.[index] ?? null

        return (
          <g
            key={state}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <circle
              cx={positions[index].x}
              cy={positions[index].y}
              r={RADIUS}
              fill={lit ? palette.accent : palette.nodeFill}
              stroke={lit ? palette.accent : palette.nodeStroke}
              strokeWidth="1.5"
            />
            <text x={positions[index].x} y={positions[index].y - 4} textAnchor="middle"
              dominantBaseline="central" fontSize="12.5" fontWeight="500"
              fill={lit ? '#FFFFFF' : palette.ink}>
              {state}
            </text>
            {weight !== null && (
              <text x={positions[index].x} y={positions[index].y + 11} textAnchor="middle"
                dominantBaseline="central" fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                fill={lit ? '#FFFFFF' : palette.faint}>
                {weight.toFixed(2)}
              </text>
            )}
          </g>
        )
      })}
    </SvgBoard>
  )
}
