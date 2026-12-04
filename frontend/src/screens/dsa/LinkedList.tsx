import { useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const BOX = 74
const GAP = 44
const HEIGHT = 190

export default function LinkedList({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const values = (panel.params.values as (number | string)[]) ?? []
  const kind = (panel.params.kind as string) ?? 'singly'
  const circular = (panel.params.circular as boolean) ?? false
  const doubly = kind === 'doubly'

  if (values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No values given
      </div>
    )
  }

  const width = 90 + values.length * (BOX + GAP)
  const y = HEIGHT / 2 - 26

  return (
    <SvgBoard
      width={width}
      height={HEIGHT}
      hint="hover a node to follow its pointer"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {doubly ? 'doubly' : 'singly'} linked{circular ? ', circular' : ''}
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            {values.length} nodes
          </div>
        </div>
      }
    >
      <text x={28} y={y + 26} textAnchor="middle" dominantBaseline="central"
        fontSize="10.5" fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
        head
      </text>

      {values.map((value, index) => {
        const x = 56 + index * (BOX + GAP)
        const lit = hovered === index
        const next = index < values.length - 1 ? x + BOX + GAP : circular ? 56 : null

        return (
          <g
            key={index}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect x={x} y={y} width={BOX} height={52} rx="8"
              fill={lit ? palette.accent : palette.nodeFill}
              stroke={lit ? palette.accent : palette.nodeStroke} strokeWidth="1.4" />
            <line x1={x + BOX * 0.62} y1={y} x2={x + BOX * 0.62} y2={y + 52}
              stroke={lit ? '#FFFFFF' : palette.nodeStroke} strokeWidth="1"
              strokeOpacity="0.5" />
            <text x={x + BOX * 0.31} y={y + 26} textAnchor="middle" dominantBaseline="central"
              fontSize="13" fontFamily="JetBrains Mono, monospace"
              fill={lit ? '#FFFFFF' : palette.ink}>
              {value}
            </text>
            <text x={x + BOX * 0.81} y={y + 26} textAnchor="middle" dominantBaseline="central"
              fontSize="9" fontFamily="JetBrains Mono, monospace"
              fill={lit ? '#FFFFFF' : palette.faint}>
              {next === null ? 'nil' : 'ptr'}
            </text>
            <text x={x + BOX / 2} y={y + 68} textAnchor="middle" fontSize="9"
              fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
              {index}
            </text>

            {next !== null && index < values.length - 1 && (
              <g>
                <line x1={x + BOX} y1={y + 26} x2={next - 6} y2={y + 26}
                  stroke={lit ? palette.accent : palette.edgeIdle}
                  strokeWidth={lit ? 2.2 : 1.4} />
                <path d={`M ${next - 6} ${y + 26} l -7 -4 l 0 8 z`}
                  fill={lit ? palette.accent : palette.edgeIdle} />
              </g>
            )}

            {doubly && index > 0 && (
              <g>
                <path
                  d={`M ${x - 6} ${y + 40} C ${x - 20} ${y + 64}, ${x - BOX - GAP + BOX + 20} ${y + 64}, ${x - GAP} ${y + 40}`}
                  fill="none"
                  stroke={lit ? palette.series[1] : palette.edgeIdle}
                  strokeWidth={lit ? 1.8 : 1.1}
                />
              </g>
            )}

            {circular && index === values.length - 1 && (
              <path
                d={`M ${x + BOX} ${y + 26} C ${x + BOX + 30} ${y - 34}, ${56 - 40} ${y - 34}, ${56} ${y + 20}`}
                fill="none"
                stroke={palette.series[2]}
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}
          </g>
        )
      })}
    </SvgBoard>
  )
}
