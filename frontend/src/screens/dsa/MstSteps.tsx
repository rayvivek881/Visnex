import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { MstResponse } from '@/types/api'
import PlaybackBar from './PlaybackBar'
import { usePlayback } from './usePlayback'

interface Edge {
  source: string
  target: string
  weight: number
}

const WIDTH = 560
const HEIGHT = 360
const RADIUS = 20

export default function MstSteps({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const edges = (panel.params.edges as Edge[]) ?? []
  const [algorithm, setAlgorithm] = useState(
    (panel.params.algorithm as string) ?? 'kruskal',
  )

  const { data, error, retry } = useFetch<MstResponse>(
    '/visualizations/mst',
    { edges, algorithm },
    [JSON.stringify(edges), algorithm],
  )

  const total = data?.frames.length ?? 0
  const { frame, setFrame, playing, setPlaying } = usePlayback(total, 800)

  const positions = useMemo(() => {
    const names = data?.nodes ?? []
    const map: Record<string, { x: number; y: number }> = {}
    const radius = Math.min(WIDTH, HEIGHT) / 2 - RADIUS - 32

    names.forEach((name, index) => {
      const angle = (index / Math.max(names.length, 1)) * Math.PI * 2 - Math.PI / 2
      map[name] = {
        x: WIDTH / 2 + radius * Math.cos(angle),
        y: HEIGHT / 2 + radius * Math.sin(angle),
      }
    })
    return map
  }, [data])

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
        building
      </div>
    )
  }

  const current = data.frames[Math.min(frame, total - 1)]
  const chosen = new Set(
    (current?.chosen ?? []).map((edge) => `${edge.source}-${edge.target}`),
  )
  const considering = current
    ? `${current.edge.source}-${current.edge.target}`
    : null

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <SvgBoard
          width={WIDTH}
          height={HEIGHT}
          overlay={
            <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
              <div className="pointer-events-none font-mono text-[11px] text-primary">
                weight so far {current?.total ?? 0}
              </div>
              <div className="pointer-events-none font-mono text-[10px] text-tertiary">
                final {data.total_weight} &middot; {data.chosen.length} edges
              </div>
              <div className="flex gap-1">
                {['kruskal', 'prim'].map((option) => (
                  <button
                    key={option}
                    onClick={() => setAlgorithm(option)}
                    className={
                      algorithm === option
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

            const key = `${edge.source}-${edge.target}`
            const reverse = `${edge.target}-${edge.source}`
            const taken = chosen.has(key) || chosen.has(reverse)
            const looking = considering === key || considering === reverse
            const midX = (from.x + to.x) / 2
            const midY = (from.y + to.y) / 2

            return (
              <g key={index}>
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={taken ? palette.accent : looking ? palette.series[1] : palette.edgeIdle}
                  strokeWidth={taken ? 3 : looking ? 2.4 : 1.2}
                  strokeOpacity={taken || looking ? 1 : 0.4}
                  strokeDasharray={looking && !taken ? '5 3' : undefined}
                />
                <circle cx={midX} cy={midY} r={10} fill={palette.chipFill}
                  stroke={taken ? palette.accent : palette.chipStroke} strokeWidth="1" />
                <text x={midX} y={midY} textAnchor="middle" dominantBaseline="central"
                  fontSize="10" fontFamily="JetBrains Mono, monospace"
                  fill={taken ? palette.accent : palette.faint}>
                  {edge.weight}
                </text>
              </g>
            )
          })}

          {data.nodes.map((name) => {
            const position = positions[name]
            if (!position) return null
            const touched = (current?.chosen ?? []).some(
              (edge) => edge.source === name || edge.target === name,
            )

            return (
              <g key={name}>
                <circle cx={position.x} cy={position.y} r={RADIUS}
                  fill={touched ? palette.accent : palette.nodeFill}
                  stroke={touched ? palette.accent : palette.nodeStroke} strokeWidth="1.4" />
                <text x={position.x} y={position.y} textAnchor="middle"
                  dominantBaseline="central" fontSize="12" fontWeight="500"
                  fill={touched ? '#FFFFFF' : palette.ink}>
                  {name}
                </text>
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
          note={
            current
              ? `${current.edge.source}-${current.edge.target} weight ${current.edge.weight}: ${current.note}`
              : undefined
          }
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
