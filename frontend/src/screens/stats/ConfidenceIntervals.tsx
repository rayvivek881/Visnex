import { useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { ConfidenceResponse } from '@/types/api'

const WIDTH = 640

export default function ConfidenceIntervals({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const mean = (panel.params.mean as number) ?? 100
  const stdDev = (panel.params.std_dev as number) ?? 15
  const sampleSize = (panel.params.sample_size as number) ?? 30
  const confidence = (panel.params.confidence as number) ?? 0.95
  const runs = (panel.params.runs as number) ?? 100

  const { data, error, retry } = useFetch<ConfidenceResponse>(
    '/visualizations/confidence-intervals',
    { mean, std_dev: stdDev, sample_size: sampleSize, confidence, runs, seed: 11 },
    [mean, stdDev, sampleSize, confidence, runs],
  )

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        simulating
      </div>
    )
  }

  const lows = data.intervals.map((item) => item.low)
  const highs = data.intervals.map((item) => item.high)
  const min = Math.min(...lows)
  const max = Math.max(...highs)
  const span = max - min || 1
  const left = 46
  const plotWidth = WIDTH - left - 26
  const rowHeight = Math.max(3, Math.min(8, 320 / data.intervals.length))
  const height = 46 + data.intervals.length * rowHeight
  const scale = (value: number) => left + ((value - min) / span) * plotWidth
  const missed = data.runs - data.covered

  return (
    <SvgBoard
      width={WIDTH}
      height={height}
      stagger={0.002}
      hint="each line is one sample's interval"
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
          <div className="font-mono text-[11px] text-primary">
            {(confidence * 100).toFixed(0)}% intervals, n = {sampleSize}
          </div>
          <div className="font-mono text-[12px] text-accentText">
            {data.covered} of {data.runs} covered
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            {(data.coverage * 100).toFixed(1)}% &middot; {missed} missed
          </div>
          {hovered !== null && (
            <div className="font-mono text-[10px] text-primary">
              [{data.intervals[hovered].low.toFixed(2)}, {data.intervals[hovered].high.toFixed(2)}]
            </div>
          )}
        </div>
      }
    >
      <line x1={scale(data.true_mean)} y1={18} x2={scale(data.true_mean)} y2={height - 14}
        stroke={palette.ink} strokeWidth="1.6" strokeDasharray="4 3" />
      <text x={scale(data.true_mean)} y={12} textAnchor="middle" fontSize="10"
        fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
        true mean {data.true_mean}
      </text>

      {data.intervals.map((interval, index) => {
        const y = 26 + index * rowHeight
        const lit = hovered === index

        return (
          <g
            key={index}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <line
              x1={scale(interval.low)}
              y1={y}
              x2={scale(interval.high)}
              y2={y}
              stroke={interval.covers ? palette.edgeIdle : palette.accent}
              strokeWidth={lit ? 3.4 : interval.covers ? 1.8 : 2.4}
              strokeLinecap="round"
            />
            <circle cx={scale(interval.centre)} cy={y} r={lit ? 2.6 : 1.6}
              fill={interval.covers ? palette.faint : palette.accent} />
          </g>
        )
      })}
    </SvgBoard>
  )
}
