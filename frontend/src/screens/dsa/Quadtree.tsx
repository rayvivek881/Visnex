import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { mix } from '@/render/contour'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { QuadtreeResponse } from '@/types/api'

const SIZE = 560
const MARGIN = 22

export default function Quadtree({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const points = (panel.params.points as number[][]) ?? []
  const capacity = (panel.params.capacity as number) ?? 4
  const query = (panel.params.query as number[]) ?? null

  const [hovered, setHovered] = useState<number | null>(null)
  const [showQuery, setShowQuery] = useState(true)

  const { data, error, retry } = useFetch<QuadtreeResponse>(
    '/visualizations/quadtree',
    { points, capacity, query },
    [JSON.stringify(points), capacity, JSON.stringify(query)],
  )

  const project = useMemo(() => {
    if (!data) return null
    const scale = SIZE / data.bounds.size
    return {
      x: (value: number) => MARGIN + (value - data.bounds.x) * scale,
      y: (value: number) => MARGIN + SIZE - (value - data.bounds.y) * scale,
      length: (value: number) => value * scale,
    }
  }, [data])

  if (points.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No points given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data || !project)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        subdividing
      </div>
    )

  const leaves = data.cells.filter((cell) => cell.leaf)
  const visited = new Set(data.visited)
  const matched = new Set(data.matches)
  const hoveredCell = hovered === null ? null : data.cells[hovered]
  const inHovered = new Set(hoveredCell?.indices ?? [])

  return (
    <SvgBoard
      width={SIZE + MARGIN * 2}
      height={SIZE + MARGIN * 2 + 16}
      stagger={0.004}
      hint={
        hoveredCell
          ? `cell ${hoveredCell.cell_id} · depth ${hoveredCell.depth} · ${hoveredCell.indices.length} point${hoveredCell.indices.length === 1 ? '' : 's'}`
          : data.query
            ? `range query touched ${data.visited.length} cells and found ${data.matches.length} of ${data.points.length} points`
            : `a cell splits once it holds more than ${data.capacity} point${data.capacity === 1 ? '' : 's'}`
      }
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div className="pointer-events-none font-mono text-[11px] text-primary">
            {data.points.length} points &middot; depth {data.depth}
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-tertiary">
            {data.leaf_count} leaves of {data.cell_count} cells
          </div>
          {data.query && (
            <button
              onClick={() => setShowQuery(!showQuery)}
              className={
                showQuery
                  ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                  : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
              }
            >
              range query
            </button>
          )}
        </div>
      }
    >
      <g key="cells">
        {leaves.map((cell) => {
          const ratio = data.depth ? cell.depth / data.depth : 0
          const touched = showQuery && visited.has(cell.cell_id)

          return (
            <rect
              key={cell.cell_id}
              x={project.x(cell.x)}
              y={project.y(cell.y + cell.size)}
              width={project.length(cell.size)}
              height={project.length(cell.size)}
              fill={mix(palette.series[1], palette.series[0], ratio)}
              fillOpacity={cell.indices.length ? 0.1 + ratio * 0.14 : 0.03}
              stroke={
                hovered === cell.cell_id
                  ? palette.accent
                  : touched
                    ? palette.series[2]
                    : palette.edgeIdle
              }
              strokeWidth={hovered === cell.cell_id ? 2 : touched ? 1.4 : 0.8}
              onMouseEnter={() => setHovered(cell.cell_id)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            />
          )
        })}
      </g>

      {showQuery && data.query && (
        <rect
          key="query"
          x={project.x(data.query[0])}
          y={project.y(data.query[1] + data.query[3])}
          width={project.length(data.query[2])}
          height={project.length(data.query[3])}
          fill={palette.series[2]}
          fillOpacity="0.1"
          stroke={palette.series[2]}
          strokeWidth="2"
          strokeDasharray="6 4"
        />
      )}

      <g key="points">
        {data.points.map((point, index) => {
          const hit = showQuery && matched.has(index)
          const inCell = inHovered.has(index)

          return (
            <circle
              key={index}
              cx={project.x(point[0])}
              cy={project.y(point[1])}
              r={inCell ? 4.6 : hit ? 4 : 3}
              fill={inCell ? palette.accent : hit ? palette.series[2] : palette.ink}
              fillOpacity={inCell || hit ? 1 : 0.62}
              stroke={inCell || hit ? palette.surface : 'none'}
              strokeWidth="1.2"
            />
          )
        })}
      </g>

      <text
        key="legend"
        x={MARGIN}
        y={SIZE + MARGIN * 2 + 8}
        fontSize="9"
        fontFamily="JetBrains Mono, monospace"
        fill={palette.faint}
      >
        deeper cells are warmer, so the colour shows where the points crowd
      </text>
    </SvgBoard>
  )
}
