import { useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { ChordResponse } from '@/types/api'

const SIZE = 520
const CENTRE = SIZE / 2
const OUTER = 198
const INNER = 180

function point(angle: number, radius: number): [number, number] {
  const turned = angle - Math.PI / 2
  return [CENTRE + radius * Math.cos(turned), CENTRE + radius * Math.sin(turned)]
}

function arcPath(start: number, end: number, outer: number, inner: number): string {
  const [x1, y1] = point(start, outer)
  const [x2, y2] = point(end, outer)
  const [x3, y3] = point(end, inner)
  const [x4, y4] = point(start, inner)
  const large = end - start > Math.PI ? 1 : 0

  return `M ${x1} ${y1} A ${outer} ${outer} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${inner} ${inner} 0 ${large} 0 ${x4} ${y4} Z`
}

function ribbonPath(
  sourceStart: number,
  sourceEnd: number,
  targetStart: number,
  targetEnd: number,
): string {
  const [sx1, sy1] = point(sourceStart, INNER)
  const [sx2, sy2] = point(sourceEnd, INNER)
  const [tx1, ty1] = point(targetStart, INNER)
  const [tx2, ty2] = point(targetEnd, INNER)
  const sourceLarge = sourceEnd - sourceStart > Math.PI ? 1 : 0
  const targetLarge = targetEnd - targetStart > Math.PI ? 1 : 0

  return (
    `M ${sx1} ${sy1} A ${INNER} ${INNER} 0 ${sourceLarge} 1 ${sx2} ${sy2}` +
    ` Q ${CENTRE} ${CENTRE} ${tx1} ${ty1}` +
    ` A ${INNER} ${INNER} 0 ${targetLarge} 1 ${tx2} ${ty2}` +
    ` Q ${CENTRE} ${CENTRE} ${sx1} ${sy1} Z`
  )
}

export default function ChordDiagram({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const names = (panel.params.names as string[]) ?? []
  const matrix = (panel.params.matrix as number[][]) ?? []
  const padding = (panel.params.padding as number) ?? 0.025
  const sortGroups = (panel.params.sort_groups as boolean) ?? false

  const [hovered, setHovered] = useState<number | null>(null)

  const { data, error, retry } = useFetch<ChordResponse>(
    '/visualizations/chord',
    { names, matrix, padding, sort_groups: sortGroups },
    [JSON.stringify(names), JSON.stringify(matrix), padding, sortGroups],
  )

  if (names.length < 2) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least two groups are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        laying out
      </div>
    )

  const colourOf = (index: number) => palette.series[index % palette.series.length]
  const hoveredGroup = hovered === null ? null : data.groups.find((g) => g.index === hovered)

  return (
    <SvgBoard
      width={SIZE}
      height={SIZE}
      hint={
        hoveredGroup
          ? `${hoveredGroup.name}: ${hoveredGroup.outgoing.toLocaleString()} out, ${hoveredGroup.incoming.toLocaleString()} in`
          : `${data.total.toLocaleString()} total flow across ${data.groups.length} groups`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {data.ribbons.length} connections
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            {data.balanced ? 'inflow matches outflow' : 'inflow and outflow differ'}
          </div>
        </div>
      }
    >
      <g key="ribbons">
        {data.ribbons.map((ribbon) => {
          const touched =
            hovered === null || ribbon.source === hovered || ribbon.target === hovered
          const dominant = ribbon.forward >= ribbon.backward ? ribbon.source : ribbon.target

          return (
            <path
              key={`${ribbon.source}-${ribbon.target}`}
              d={ribbonPath(
                ribbon.source_arc.start_angle,
                ribbon.source_arc.end_angle,
                ribbon.target_arc.start_angle,
                ribbon.target_arc.end_angle,
              )}
              fill={colourOf(dominant)}
              fillOpacity={hovered === null ? 0.34 : touched ? 0.6 : 0.06}
              stroke={colourOf(dominant)}
              strokeOpacity={touched ? 0.5 : 0.05}
              strokeWidth="0.6"
              style={{ transition: 'fill-opacity 180ms, stroke-opacity 180ms' }}
            />
          )
        })}
      </g>

      {data.groups.map((group) => {
        const lit = hovered === group.index
        const middle = (group.start_angle + group.end_angle) / 2
        const [lx, ly] = point(middle, OUTER + 16)
        const flip = middle > Math.PI

        return (
          <g
            key={group.index}
            onMouseEnter={() => setHovered(group.index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <path
              d={arcPath(group.start_angle, group.end_angle, OUTER, INNER)}
              fill={colourOf(group.index)}
              fillOpacity={lit ? 1 : 0.85}
              stroke={lit ? palette.ink : 'none'}
              strokeWidth="1.2"
            />
            <text
              x={lx}
              y={ly}
              textAnchor={flip ? 'end' : 'start'}
              dominantBaseline="central"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? colourOf(group.index) : palette.ink}
              transform={`rotate(${(middle * 180) / Math.PI - 90 + (flip ? 180 : 0)}, ${lx}, ${ly})`}
            >
              {group.name}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
