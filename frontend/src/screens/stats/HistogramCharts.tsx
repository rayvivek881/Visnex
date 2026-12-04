import { useCallback, useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext, boundsOf } from '@/render/Plot2D'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { SummaryResponse } from '@/types/api'

type Mode = 'histogram' | 'bar' | 'pie' | 'scatter' | 'box'

const PIE_SIZE = 420

export default function HistogramCharts({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const values = (panel.params.values as number[]) ?? []
  const bins = (panel.params.bins as number) ?? 12
  const labels = (panel.params.labels as string[]) ?? []
  const amounts = (panel.params.amounts as number[]) ?? []
  const xs = (panel.params.x as number[]) ?? []
  const ys = (panel.params.y as number[]) ?? []

  const available = useMemo(() => {
    const modes: Mode[] = []
    if (labels.length > 0 && amounts.length > 0) modes.push('bar', 'pie')
    if (xs.length > 0 && ys.length > 0) modes.push('scatter')
    if (values.length > 0) modes.push('histogram', 'box')
    return modes
  }, [labels.length, amounts.length, xs.length, ys.length, values.length])

  const requested = (panel.params.chart as Mode) ?? (panel.active_variant as Mode)
  const [mode, setMode] = useState<Mode>(
    available.includes(requested) ? requested : (available[0] ?? 'histogram'),
  )
  const [hovered, setHovered] = useState<number | null>(null)

  const needsSummary = mode === 'histogram' || mode === 'box'

  const { data, error, retry } = useFetch<SummaryResponse>(
    '/visualizations/summary',
    { values: values.length ? values : [0], bins },
    [JSON.stringify(values), bins],
  )

  const drawHistogram = useCallback(
    ({ context, xScale, yScale, domain }: PlotContext) => {
      if (!data) return
      data.counts.forEach((count, index) => {
        const left = xScale(data.edges[index])
        const right = xScale(data.edges[index + 1])
        const top = yScale(count)
        context.fillStyle = palette.accent
        context.globalAlpha = 0.85
        context.fillRect(left + 1, top, Math.max(right - left - 2, 1), yScale(0) - top)
      })
      context.globalAlpha = 1

      context.strokeStyle = palette.series[1]
      context.lineWidth = 1.4
      context.setLineDash([5, 4])
      context.beginPath()
      context.moveTo(xScale(data.mean), yScale(domain.yMin))
      context.lineTo(xScale(data.mean), yScale(domain.yMax))
      context.stroke()
      context.setLineDash([])
    },
    [data, palette],
  )

  const drawBox = useCallback(
    ({ context, xScale, yScale, domain }: PlotContext) => {
      if (!data) return
      const centre = (domain.yMin + domain.yMax) / 2
      const boxHeight = (domain.yMax - domain.yMin) * 0.3

      context.strokeStyle = palette.ink
      context.lineWidth = 1.4
      context.beginPath()
      context.moveTo(xScale(data.whisker_low), yScale(centre))
      context.lineTo(xScale(data.q1), yScale(centre))
      context.moveTo(xScale(data.q3), yScale(centre))
      context.lineTo(xScale(data.whisker_high), yScale(centre))
      for (const value of [data.whisker_low, data.whisker_high]) {
        context.moveTo(xScale(value), yScale(centre - boxHeight / 3))
        context.lineTo(xScale(value), yScale(centre + boxHeight / 3))
      }
      context.stroke()

      const top = yScale(centre + boxHeight / 2)
      const height = yScale(centre - boxHeight / 2) - top
      context.fillStyle = palette.accent
      context.globalAlpha = 0.5
      context.fillRect(xScale(data.q1), top, xScale(data.q3) - xScale(data.q1), height)
      context.globalAlpha = 1
      context.strokeStyle = palette.accent
      context.lineWidth = 1.6
      context.strokeRect(xScale(data.q1), top, xScale(data.q3) - xScale(data.q1), height)

      context.beginPath()
      context.strokeStyle = palette.ink
      context.lineWidth = 2.2
      context.moveTo(xScale(data.median), top)
      context.lineTo(xScale(data.median), top + height)
      context.stroke()

      context.fillStyle = palette.series[1]
      for (const outlier of data.outliers) {
        context.beginPath()
        context.arc(xScale(outlier), yScale(centre), 3.6, 0, Math.PI * 2)
        context.fill()
      }
    },
    [data, palette],
  )

  const drawScatter = useCallback(
    ({ context, xScale, yScale }: PlotContext) => {
      xs.forEach((x, index) => {
        const y = ys[index]
        if (y === undefined) return
        context.fillStyle = palette.accent
        context.globalAlpha = 0.82
        context.beginPath()
        context.arc(xScale(x), yScale(y), 4.4, 0, Math.PI * 2)
        context.fill()
      })
      context.globalAlpha = 1
    },
    [xs, ys, palette],
  )

  const tabs = available.length > 1 && (
    <div className="flex flex-wrap justify-end gap-1">
      {available.map((option) => (
        <button
          key={option}
          onClick={() => setMode(option)}
          className={
            mode === option
              ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
              : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
          }
        >
          {option}
        </button>
      ))}
    </div>
  )

  if (available.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center text-[12px] text-tertiary">
        Give values for a histogram, labels with amounts for a bar or pie chart,
        or x and y for a scatter plot
      </div>
    )
  }

  if (mode === 'pie' || mode === 'bar') {
    const total = amounts.reduce((sum, value) => sum + value, 0) || 1

    if (mode === 'pie') {
      let angle = -Math.PI / 2
      const centre = PIE_SIZE / 2
      const radius = PIE_SIZE / 2 - 56

      return (
        <SvgBoard
          width={PIE_SIZE}
          height={PIE_SIZE}
          hint="hover a slice for its share"
          overlay={
            <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
              {hovered !== null && (
                <div className="pointer-events-none text-right">
                  <div className="font-mono text-[11px] text-primary">{labels[hovered]}</div>
                  <div className="font-mono text-[10.5px] text-accentText">
                    {amounts[hovered]} &middot; {((amounts[hovered] / total) * 100).toFixed(1)}%
                  </div>
                </div>
              )}
              {tabs}
            </div>
          }
        >
          {amounts.map((amount, index) => {
            const slice = (amount / total) * Math.PI * 2
            const start = angle
            angle += slice
            const large = slice > Math.PI ? 1 : 0
            const lit = hovered === index
            const push = lit ? 8 : 0
            const mid = start + slice / 2
            const cx = centre + Math.cos(mid) * push
            const cy = centre + Math.sin(mid) * push

            return (
              <path
                key={index}
                d={`M ${cx} ${cy} L ${cx + radius * Math.cos(start)} ${cy + radius * Math.sin(start)} A ${radius} ${radius} 0 ${large} 1 ${cx + radius * Math.cos(angle)} ${cy + radius * Math.sin(angle)} Z`}
                fill={palette.series[index % palette.series.length]}
                fillOpacity={lit ? 1 : 0.82}
                stroke={palette.surface}
                strokeWidth="2"
                onMouseEnter={() => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
                style={{ cursor: 'pointer' }}
              />
            )
          })}
          {amounts.map((amount, index) => {
            const share = amount / total
            if (share < 0.05) return null
            let walk = -Math.PI / 2
            for (let i = 0; i < index; i += 1) walk += (amounts[i] / total) * Math.PI * 2
            const mid = walk + (share * Math.PI * 2) / 2
            return (
              <text
                key={`l${index}`}
                x={PIE_SIZE / 2 + Math.cos(mid) * radius * 0.66}
                y={PIE_SIZE / 2 + Math.sin(mid) * radius * 0.66}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="11.5"
                fontFamily="JetBrains Mono, monospace"
                fill="#FFFFFF"
                pointerEvents="none"
              >
                {(share * 100).toFixed(0)}%
              </text>
            )
          })}
        </SvgBoard>
      )
    }

    const width = Math.max(420, 60 + labels.length * 78)
    const height = 340
    const maximum = Math.max(...amounts) || 1

    return (
      <SvgBoard
        width={width}
        height={height}
        hint="hover a bar for its value"
        overlay={
          <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
            {hovered !== null && (
              <div className="pointer-events-none text-right">
                <div className="font-mono text-[11px] text-primary">{labels[hovered]}</div>
                <div className="font-mono text-[10.5px] text-accentText">
                  {amounts[hovered]} &middot; {((amounts[hovered] / total) * 100).toFixed(1)}%
                </div>
              </div>
            )}
            {tabs}
          </div>
        }
      >
        <line x1={44} y1={height - 46} x2={width - 20} y2={height - 46}
          stroke={palette.grid} strokeWidth="1" />
        {labels.map((label, index) => {
          const barWidth = Math.min(56, (width - 80) / labels.length - 14)
          const x = 56 + index * ((width - 80) / labels.length)
          const barHeight = (amounts[index] / maximum) * (height - 110)
          const lit = hovered === index

          return (
            <g
              key={label}
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={x}
                y={height - 46 - barHeight}
                width={barWidth}
                height={barHeight}
                rx="5"
                fill={palette.series[index % palette.series.length]}
                fillOpacity={lit ? 1 : 0.82}
              />
              <text x={x + barWidth / 2} y={height - 52 - barHeight} textAnchor="middle"
                fontSize="10.5" fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
                {amounts[index]}
              </text>
              <text x={x + barWidth / 2} y={height - 28} textAnchor="middle"
                fontSize="11" fill={lit ? palette.ink : palette.faint}>
                {label}
              </text>
            </g>
          )
        })}
      </SvgBoard>
    )
  }

  if (mode === 'scatter') {
    const [xMin, xMax] = boundsOf(xs)
    const [yMin, yMax] = boundsOf(ys)

    return (
      <Plot2D
        base={{ xMin, xMax, yMin, yMax }}
        draw={drawScatter}
        overlay={<div className="absolute right-3 top-3">{tabs}</div>}
      />
    )
  }

  if (needsSummary && error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        binning
      </div>
    )
  }

  const [xMin, xMax] = boundsOf([...data.edges, ...data.outliers], 0.06)
  const [, yMax] = boundsOf(data.counts, 0.18)

  return (
    <Plot2D
      base={{ xMin, xMax, yMin: 0, yMax: mode === 'histogram' ? yMax : 1 }}
      draw={mode === 'histogram' ? drawHistogram : drawBox}
      readout={({ x }) => `x ${x.toFixed(2)}`}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
          <div className="pointer-events-none font-mono text-[10.5px] text-primary">
            n = {values.length}
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-tertiary">
            &mu; {data.mean.toFixed(2)} &middot; &sigma; {data.std_dev.toFixed(2)}
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-tertiary">
            Q1 {data.q1.toFixed(2)} &middot; med {data.median.toFixed(2)} &middot; Q3 {data.q3.toFixed(2)}
          </div>
          {tabs}
        </div>
      }
    />
  )
}
