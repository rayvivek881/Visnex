import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

interface Series {
  label: string
  values: number[]
}

const HEIGHT = 380

export default function GroupedBar({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const categories = (panel.params.categories as string[]) ?? []
  const series = (panel.params.series as Series[]) ?? []
  const [stacked, setStacked] = useState((panel.params.stacked as boolean) ?? false)
  const [hovered, setHovered] = useState<[number, number] | null>(null)

  const width = Math.max(460, 90 + categories.length * 96)
  const plotHeight = HEIGHT - 86
  const groupWidth = (width - 110) / Math.max(categories.length, 1)

  const maximum = useMemo(() => {
    if (stacked) {
      return Math.max(
        1,
        ...categories.map((_, index) =>
          series.reduce((sum, item) => sum + (item.values[index] ?? 0), 0),
        ),
      )
    }
    return Math.max(1, ...series.flatMap((item) => item.values))
  }, [categories, series, stacked])

  if (series.length === 0 || categories.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        Give categories and at least one series
      </div>
    )
  }

  const active = hovered ? series[hovered[0]]?.values[hovered[1]] : null

  return (
    <SvgBoard
      width={width}
      height={HEIGHT}
      hint="hover a bar for its value"
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          {hovered && (
            <div className="pointer-events-none text-right">
              <div className="font-mono text-[11px] text-primary">
                {categories[hovered[1]]}
              </div>
              <div className="font-mono text-[10.5px] text-accentText">
                {series[hovered[0]].label} {active}
              </div>
            </div>
          )}
          <div className="flex gap-1">
            {series.map((item, index) => (
              <span key={item.label} className="flex items-center gap-1 font-mono text-[10px]">
                <span
                  className="h-2 w-2 rounded-sm"
                  style={{ backgroundColor: palette.series[index % palette.series.length] }}
                />
                <span className="text-primary">{item.label}</span>
              </span>
            ))}
          </div>
          <button
            onClick={() => setStacked(!stacked)}
            className={
              stacked
                ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
            }
          >
            stacked
          </button>
        </div>
      }
    >
      <line x1={56} y1={HEIGHT - 52} x2={width - 24} y2={HEIGHT - 52}
        stroke={palette.grid} strokeWidth="1" />

      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
        <g key={ratio}>
          <line x1={56} y1={HEIGHT - 52 - ratio * plotHeight} x2={width - 24}
            y2={HEIGHT - 52 - ratio * plotHeight} stroke={palette.grid}
            strokeWidth="1" strokeOpacity="0.5" />
          <text x={48} y={HEIGHT - 52 - ratio * plotHeight} textAnchor="end"
            dominantBaseline="central" fontSize="10"
            fontFamily="JetBrains Mono, monospace" fill={palette.label}>
            {Math.round(maximum * ratio).toLocaleString()}
          </text>
        </g>
      ))}

      {categories.map((category, categoryIndex) => {
        const groupLeft = 62 + categoryIndex * groupWidth
        let stackBase = 0

        return (
          <g key={category}>
            {series.map((item, seriesIndex) => {
              const value = item.values[categoryIndex] ?? 0
              const barHeight = (value / maximum) * plotHeight
              const lit = hovered?.[0] === seriesIndex && hovered?.[1] === categoryIndex

              const barWidth = stacked
                ? groupWidth * 0.52
                : (groupWidth * 0.78) / series.length
              const x = stacked
                ? groupLeft + groupWidth * 0.14
                : groupLeft + groupWidth * 0.11 + seriesIndex * barWidth

              const y = stacked
                ? HEIGHT - 52 - stackBase - barHeight
                : HEIGHT - 52 - barHeight

              if (stacked) stackBase += barHeight

              return (
                <rect
                  key={item.label}
                  x={x}
                  y={y}
                  width={Math.max(barWidth - 2, 2)}
                  height={Math.max(barHeight, 0)}
                  rx="4"
                  fill={palette.series[seriesIndex % palette.series.length]}
                  fillOpacity={lit ? 1 : 0.84}
                  onMouseEnter={() => setHovered([seriesIndex, categoryIndex])}
                  onMouseLeave={() => setHovered(null)}
                  style={{ cursor: 'pointer' }}
                />
              )
            })}
            <text x={groupLeft + groupWidth / 2} y={HEIGHT - 32} textAnchor="middle"
              fontSize="11" fill={palette.faint}>
              {category}
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
