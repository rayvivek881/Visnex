import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

interface Flow {
  source: string
  target: string
  value: number
}

const WIDTH = 760
const HEIGHT = 440
const NODE_WIDTH = 16
const GAP = 12

export default function Sankey({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<string | null>(null)

  const flows = (panel.params.flows as Flow[]) ?? []

  const layout = useMemo(() => {
    if (flows.length === 0) return null

    const depth: Record<string, number> = {}
    const outgoing: Record<string, Flow[]> = {}
    const incoming: Record<string, Flow[]> = {}

    for (const flow of flows) {
      outgoing[flow.source] = outgoing[flow.source] ?? []
      outgoing[flow.source].push(flow)
      incoming[flow.target] = incoming[flow.target] ?? []
      incoming[flow.target].push(flow)
      depth[flow.source] = depth[flow.source] ?? 0
      depth[flow.target] = depth[flow.target] ?? 0
    }

    for (let pass = 0; pass < flows.length + 1; pass += 1) {
      let changed = false
      for (const flow of flows) {
        const wanted = depth[flow.source] + 1
        if (depth[flow.target] < wanted) {
          depth[flow.target] = wanted
          changed = true
        }
      }
      if (!changed) break
    }

    const columns: Record<number, string[]> = {}
    for (const [node, level] of Object.entries(depth)) {
      columns[level] = columns[level] ?? []
      columns[level].push(node)
    }

    const totalOf = (node: string) =>
      Math.max(
        (outgoing[node] ?? []).reduce((sum, flow) => sum + flow.value, 0),
        (incoming[node] ?? []).reduce((sum, flow) => sum + flow.value, 0),
      )

    const levels = Object.keys(columns).map(Number).sort((a, b) => a - b)
    const tallest = Math.max(
      ...levels.map((level) =>
        columns[level].reduce((sum, node) => sum + totalOf(node), 0),
      ),
    )
    const scale = (HEIGHT - 60 - GAP * 4) / (tallest || 1)

    const boxes: Record<string, { x: number; y: number; height: number; level: number }> = {}
    for (const level of levels) {
      let cursor = 30
      const columnX =
        levels.length > 1
          ? 30 + (level / (levels.length - 1)) * (WIDTH - 60 - NODE_WIDTH)
          : WIDTH / 2
      for (const node of columns[level].sort((a, b) => totalOf(b) - totalOf(a))) {
        const height = Math.max(totalOf(node) * scale, 4)
        boxes[node] = { x: columnX, y: cursor, height, level }
        cursor += height + GAP
      }
    }

    const ribbons: Array<{ flow: Flow; path: string }> = []
    const sourceCursor: Record<string, number> = {}
    const targetCursor: Record<string, number> = {}

    for (const flow of flows) {
      const from = boxes[flow.source]
      const to = boxes[flow.target]
      if (!from || !to) continue

      const thickness = Math.max(flow.value * scale, 1.5)
      const y1 = from.y + (sourceCursor[flow.source] ?? 0)
      const y2 = to.y + (targetCursor[flow.target] ?? 0)
      sourceCursor[flow.source] = (sourceCursor[flow.source] ?? 0) + thickness
      targetCursor[flow.target] = (targetCursor[flow.target] ?? 0) + thickness

      const x1 = from.x + NODE_WIDTH
      const x2 = to.x
      const mid = (x1 + x2) / 2

      ribbons.push({
        flow,
        path:
          `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2} ` +
          `L ${x2} ${y2 + thickness} C ${mid} ${y2 + thickness}, ${mid} ${y1 + thickness}, ${x1} ${y1 + thickness} Z`,
      })
    }

    return { boxes, ribbons, totalOf }
  }, [flows])

  if (!layout) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No flows given
      </div>
    )
  }

  return (
    <SvgBoard
      width={WIDTH}
      height={HEIGHT}
      hint="hover a node to follow its flows"
      overlay={
        hovered ? (
          <div className="pointer-events-none absolute right-3 top-3 text-right">
            <div className="font-mono text-[11px] text-primary">{hovered}</div>
            <div className="font-mono text-[10.5px] text-accentText">
              {layout.totalOf(hovered).toLocaleString()}
            </div>
          </div>
        ) : undefined
      }
    >
      {layout.ribbons.map(({ flow, path }, index) => {
        const lit = hovered === flow.source || hovered === flow.target
        return (
          <path
            key={index}
            d={path}
            fill={palette.series[index % palette.series.length]}
            fillOpacity={hovered === null ? 0.42 : lit ? 0.75 : 0.12}
            style={{ transition: 'fill-opacity 120ms' }}
          />
        )
      })}

      {Object.entries(layout.boxes).map(([node, box]) => {
        const lit = hovered === node
        return (
          <g
            key={node}
            onMouseEnter={() => setHovered(node)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={box.x}
              y={box.y}
              width={NODE_WIDTH}
              height={box.height}
              rx="3"
              fill={lit ? palette.accent : palette.ink}
              fillOpacity={lit ? 1 : 0.72}
            />
            <text
              x={box.level === 0 ? box.x + NODE_WIDTH + 7 : box.x - 7}
              y={box.y + box.height / 2}
              textAnchor={box.level === 0 ? 'start' : 'end'}
              dominantBaseline="central"
              fontSize="11"
              fill={lit ? palette.accent : palette.faint}
            >
              {node}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
