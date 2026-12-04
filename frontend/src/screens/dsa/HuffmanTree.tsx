import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { HuffmanResponse } from '@/types/api'

const WIDTH = 720
const LEVEL = 72

export default function HuffmanTree({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<string | null>(null)

  const symbols = (panel.params.symbols as string[]) ?? []
  const weights = (panel.params.weights as number[]) ?? []

  const { data, error, retry } = useFetch<HuffmanResponse>(
    '/visualizations/huffman',
    { symbols, weights },
    [JSON.stringify(symbols), JSON.stringify(weights)],
  )

  const layout = useMemo(() => {
    if (!data) return null

    const nodes = data.nodes
    const positions: Record<number, { x: number; y: number; depth: number }> = {}
    let leafCursor = 0
    let maxDepth = 0

    function place(id: number, depth: number): number {
      const node = nodes[id]
      maxDepth = Math.max(maxDepth, depth)

      if (node.left === null && node.right === null) {
        const x = 40 + leafCursor * ((WIDTH - 80) / Math.max(symbols.length - 1, 1))
        leafCursor += 1
        positions[id] = { x, y: 36 + depth * LEVEL, depth }
        return x
      }

      const left = node.left !== null ? place(node.left, depth + 1) : 0
      const right = node.right !== null ? place(node.right, depth + 1) : 0
      const x = (left + right) / 2
      positions[id] = { x, y: 36 + depth * LEVEL, depth }
      return x
    }

    place(data.root, 0)
    return { positions, height: 80 + maxDepth * LEVEL }
  }, [data, symbols.length])

  if (symbols.length < 2) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least two symbols are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data || !layout) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        building
      </div>
    )
  }

  const litPath = new Set<number>()
  if (hovered) {
    const nodes = data.nodes

    const walk = (id: number): boolean => {
      const node = nodes[id]
      if (node.symbol === hovered) {
        litPath.add(id)
        return true
      }
      if (node.left !== null && walk(node.left)) {
        litPath.add(id)
        return true
      }
      if (node.right !== null && walk(node.right)) {
        litPath.add(id)
        return true
      }
      return false
    }

    walk(data.root)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <SvgBoard
          width={WIDTH}
          height={layout.height}
          hint="hover a symbol below to trace its code"
          overlay={
            <div className="pointer-events-none absolute right-3 top-3 text-right">
              <div className="font-mono text-[11px] text-primary">
                {data.average_length.toFixed(4)} bits average
              </div>
              <div className="font-mono text-[10px] text-tertiary">
                fixed width would need {Math.ceil(Math.log2(symbols.length))} bits
              </div>
            </div>
          }
        >
          {data.nodes.map((node) => {
            const here = layout.positions[node.id]
            if (!here) return null

            return [node.left, node.right].map((child, side) => {
              if (child === null) return null
              const there = layout.positions[child]
              if (!there) return null
              const lit = litPath.has(node.id) && litPath.has(child)

              return (
                <g key={`${node.id}-${child}`}>
                  <line x1={here.x} y1={here.y} x2={there.x} y2={there.y}
                    stroke={lit ? palette.accent : palette.edgeIdle}
                    strokeWidth={lit ? 2.6 : 1.3} />
                  <text x={(here.x + there.x) / 2 + (side === 0 ? -9 : 9)}
                    y={(here.y + there.y) / 2} fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    fill={lit ? palette.accent : palette.faint}>
                    {side}
                  </text>
                </g>
              )
            })
          })}

          {data.nodes.map((node) => {
            const position = layout.positions[node.id]
            if (!position) return null
            const leaf = node.symbol !== null
            const lit = litPath.has(node.id)

            return (
              <g
                key={node.id}
                onMouseEnter={() => leaf && setHovered(node.symbol)}
                onMouseLeave={() => setHovered(null)}
                style={{ cursor: leaf ? 'pointer' : 'default' }}
              >
                <circle cx={position.x} cy={position.y} r={leaf ? 17 : 13}
                  fill={lit ? palette.accent : leaf ? palette.chipStroke : palette.nodeFill}
                  stroke={lit ? palette.accent : palette.nodeStroke}
                  strokeWidth={leaf ? 1.8 : 1.2} />
                <text x={position.x} y={position.y} textAnchor="middle"
                  dominantBaseline="central" fontSize={leaf ? '12' : '9.5'}
                  fontFamily="JetBrains Mono, monospace"
                  fill={lit ? '#FFFFFF' : palette.ink}>
                  {leaf ? node.symbol : node.weight}
                </text>
                {leaf && (
                  <text x={position.x} y={position.y + 28} textAnchor="middle"
                    fontSize="9" fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
                    {node.weight}
                  </text>
                )}
              </g>
            )
          })}
        </SvgBoard>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 px-4 pb-4">
        {Object.entries(data.codes)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([symbol, code]) => (
            <button
              key={symbol}
              onMouseEnter={() => setHovered(symbol)}
              onMouseLeave={() => setHovered(null)}
              className={
                hovered === symbol
                  ? 'rounded-lg bg-accent px-2.5 py-1 font-mono text-[11px] text-white'
                  : 'rounded-lg border border-line px-2.5 py-1 font-mono text-[11px] text-secondary transition-colors hover:border-strong'
              }
            >
              {symbol} {code}
            </button>
          ))}
      </div>
    </div>
  )
}
