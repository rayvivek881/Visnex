import { useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { PoissonProcessResponse } from '@/types/api'

const WIDTH = 700
const HEIGHT = 300

export default function PoissonProcess({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const rate = (panel.params.rate as number) ?? 3
  const duration = (panel.params.duration as number) ?? 20

  const { data, error, retry } = useFetch<PoissonProcessResponse>(
    '/visualizations/poisson-process',
    { rate, duration, seed: 5 },
    [rate, duration],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        simulating
      </div>
    )
  }

  const left = 44
  const plotWidth = WIDTH - left - 26
  const scale = (time: number) => left + (time / data.duration) * plotWidth
  const peak = Math.max(...data.counts, 1)
  const barWidth = plotWidth / Math.max(data.counts.length, 1)

  return (
    <SvgBoard
      width={WIDTH}
      height={HEIGHT}
      stagger={0.004}
      hint="hover an event to see the gap before it"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          <div className="font-mono text-[11px] text-primary">
            rate {data.rate} per unit
          </div>
          <div className="font-mono text-[12px] text-accentText">
            {data.total} events
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            expected {data.expected_total.toFixed(0)}
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            mean gap {data.mean_gap.toFixed(4)} &middot; 1/&lambda; ={' '}
            {(1 / data.rate).toFixed(4)}
          </div>
          {hovered !== null && (
            <div className="font-mono text-[10px] text-primary">
              gap {data.gaps[hovered].toFixed(4)}
            </div>
          )}
        </div>
      }
    >
      <line x1={left} y1={96} x2={WIDTH - 26} y2={96} stroke={palette.axis} strokeWidth="1.4" />
      <text x={left} y={118} fontSize="10" fontFamily="JetBrains Mono, monospace" fill={palette.label}>
        0
      </text>
      <text x={WIDTH - 26} y={118} textAnchor="end" fontSize="10"
        fontFamily="JetBrains Mono, monospace" fill={palette.label}>
        {data.duration}
      </text>

      {data.times.map((time, index) => {
        const lit = hovered === index
        return (
          <g
            key={index}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <line x1={scale(time)} y1={74} x2={scale(time)} y2={96}
              stroke={lit ? palette.accent : palette.edgeIdle}
              strokeWidth={lit ? 2.6 : 1.4} />
            <circle cx={scale(time)} cy={70} r={lit ? 5 : 3}
              fill={lit ? palette.accent : palette.series[0]} />
          </g>
        )
      })}

      <text x={left} y={152} fontSize="10.5" fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
        events per unit of time
      </text>
      {data.counts.map((count, index) => {
        const barHeight = (count / peak) * 94
        return (
          <g key={index}>
            <rect x={left + index * barWidth + 1} y={HEIGHT - 32 - barHeight}
              width={Math.max(barWidth - 2, 1)} height={barHeight} rx="3"
              fill={palette.accent} fillOpacity="0.72" />
            <text x={left + index * barWidth + barWidth / 2} y={HEIGHT - 36 - barHeight}
              textAnchor="middle" fontSize="9" fontFamily="JetBrains Mono, monospace"
              fill={palette.faint}>
              {count}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
