import { useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { mix } from '@/render/contour'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { SunburstResponse } from '@/types/api'

const SIZE = 460
const CENTRE = SIZE / 2
const HOLE = 58

function arcPath(start: number, end: number, inner: number, outer: number): string {
  const point = (angle: number, radius: number) => {
    const turned = angle - Math.PI / 2
    return [CENTRE + radius * Math.cos(turned), CENTRE + radius * Math.sin(turned)]
  }

  if (end - start >= Math.PI * 2 - 1e-9) {
    return (
      `M ${CENTRE - outer} ${CENTRE} A ${outer} ${outer} 0 1 1 ${CENTRE + outer} ${CENTRE}` +
      ` A ${outer} ${outer} 0 1 1 ${CENTRE - outer} ${CENTRE} Z` +
      ` M ${CENTRE - inner} ${CENTRE} A ${inner} ${inner} 0 1 0 ${CENTRE + inner} ${CENTRE}` +
      ` A ${inner} ${inner} 0 1 0 ${CENTRE - inner} ${CENTRE} Z`
    )
  }

  const [x1, y1] = point(start, outer)
  const [x2, y2] = point(end, outer)
  const [x3, y3] = point(end, inner)
  const [x4, y4] = point(start, inner)
  const large = end - start > Math.PI ? 1 : 0

  return `M ${x1} ${y1} A ${outer} ${outer} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${inner} ${inner} 0 ${large} 0 ${x4} ${y4} Z`
}

export default function Sunburst({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const items = (panel.params.items as Record<string, unknown>[]) ?? []
  const [hovered, setHovered] = useState<number | null>(null)

  const { data, error, retry } = useFetch<SunburstResponse>(
    '/visualizations/sunburst',
    { items },
    [JSON.stringify(items)],
  )

  const ancestry = useMemo(() => {
    if (!data) return new Map<number, number[]>()
    const byId = new Map(data.nodes.map((node) => [node.node_id, node]))
    const chains = new Map<number, number[]>()

    data.nodes.forEach((node) => {
      const chain: number[] = []
      let current: number | null = node.node_id
      while (current !== null && current !== undefined) {
        chain.push(current)
        current = byId.get(current)?.parent_id ?? null
      }
      chains.set(node.node_id, chain)
    })

    return chains
  }, [data])

  if (items.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No hierarchy given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        arranging
      </div>
    )

  const ring = (CENTRE - HOLE - 12) / data.rings
  const lit = hovered === null ? null : ancestry.get(hovered) ?? []
  const focused = hovered === null ? null : data.nodes.find((n) => n.node_id === hovered) ?? null

  const roots = data.nodes.filter((node) => node.parent_id === null)
  const colourOf = (node: (typeof data.nodes)[number]) => {
    let top = node
    while (top.parent_id !== null) {
      top = data.nodes.find((n) => n.node_id === top.parent_id) as typeof node
    }
    const index = roots.findIndex((r) => r.node_id === top.node_id)
    const base = palette.series[index % palette.series.length]
    return node.depth === 0 ? base : mix(base, palette.surface, node.depth * 0.22)
  }

  return (
    <SvgBoard
      width={SIZE}
      height={SIZE}
      stagger={0.006}
      hint={
        focused
          ? `${focused.label}: ${focused.value.toLocaleString()} · ${(focused.share * 100).toFixed(2)}% of everything`
          : `${data.leaves} leaves across ${data.rings} ring${data.rings === 1 ? '' : 's'}`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {data.total.toLocaleString()} total
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            {data.nodes.length} slices &middot; depth {data.depth + 1}
          </div>
        </div>
      }
    >
      <g key="centre">
        <circle cx={CENTRE} cy={CENTRE} r={HOLE - 4} fill={palette.chipFill} />
        <text
          x={CENTRE}
          y={CENTRE - 7}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="13"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.ink}
        >
          {focused
            ? focused.value.toLocaleString(undefined, { maximumFractionDigits: 1 })
            : data.total.toLocaleString(undefined, { maximumFractionDigits: 1 })}
        </text>
        <text
          x={CENTRE}
          y={CENTRE + 10}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          {focused ? `${(focused.share * 100).toFixed(1)}%` : 'total'}
        </text>
      </g>

      {data.nodes.map((node) => {
        const inner = HOLE + node.depth * ring
        const outer = inner + ring - 2
        const onPath = lit ? lit.includes(node.node_id) : true
        const span = node.end_angle - node.start_angle
        const middle = (node.start_angle + node.end_angle) / 2
        const radius = (inner + outer) / 2
        const turned = middle - Math.PI / 2
        const lx = CENTRE + radius * Math.cos(turned)
        const ly = CENTRE + radius * Math.sin(turned)
        const flip = middle > Math.PI

        return (
          <g
            key={node.node_id}
            onMouseEnter={() => setHovered(node.node_id)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <path
              d={arcPath(node.start_angle, node.end_angle, inner, outer)}
              fill={colourOf(node)}
              fillOpacity={onPath ? 1 : 0.22}
              stroke={palette.surface}
              strokeWidth="1.2"
            />
            {span * radius > 28 && (
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={node.depth === 0 ? 10.5 : 9}
                fontFamily="JetBrains Mono, monospace"
                fill="#FFFFFF"
                fillOpacity={onPath ? 0.95 : 0.3}
                transform={`rotate(${(middle * 180) / Math.PI - 90 + (flip ? 180 : 0)}, ${lx}, ${ly})`}
              >
                {node.label.length > 11 ? `${node.label.slice(0, 10)}…` : node.label}
              </text>
            )}
          </g>
        )
      })}
    </SvgBoard>
  )
}
