import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { AbTestResponse } from '@/types/api'

const PADDING = { left: 46, right: 16, top: 20, bottom: 30 }
const CARD_HEIGHT = 86

export default function AbTest({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const visitorsA = (panel.params.visitors_a as number) ?? 0
  const conversionsA = (panel.params.conversions_a as number) ?? 0
  const visitorsB = (panel.params.visitors_b as number) ?? 0
  const conversionsB = (panel.params.conversions_b as number) ?? 0
  const confidence = (panel.params.confidence as number) ?? 0.95
  const labelA = (panel.params.label_a as string) ?? 'A'
  const labelB = (panel.params.label_b as string) ?? 'B'

  const [hover, setHover] = useState<number | null>(null)

  const { data, error, retry } = useFetch<AbTestResponse>(
    '/visualizations/ab-test',
    {
      visitors_a: visitorsA,
      conversions_a: conversionsA,
      visitors_b: visitorsB,
      conversions_b: conversionsB,
      confidence,
      label_a: labelA,
      label_b: labelB,
    },
    [visitorsA, conversionsA, visitorsB, conversionsB, confidence],
  )

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data) return

      const plotWidth = size.width - PADDING.left - PADDING.right
      const plotHeight = size.height - PADDING.top - PADDING.bottom - CARD_HEIGHT
      if (plotWidth <= 0 || plotHeight <= 20) return

      const low = data.grid[0]
      const high = data.grid[data.grid.length - 1]
      const peak = Math.max(...data.density_a, ...data.density_b) || 1

      const xOf = (value: number) => PADDING.left + ((value - low) / (high - low)) * plotWidth
      const yOf = (value: number) => PADDING.top + plotHeight - (value / peak) * plotHeight

      context.font = '9px JetBrains Mono, monospace'
      context.strokeStyle = palette.grid
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(PADDING.left, PADDING.top + plotHeight)
      context.lineTo(PADDING.left + plotWidth, PADDING.top + plotHeight)
      context.stroke()

      context.fillStyle = palette.label
      context.textAlign = 'center'
      for (let index = 0; index <= 4; index += 1) {
        const value = low + ((high - low) * index) / 4
        context.fillText(
          `${(value * 100).toFixed(1)}%`,
          xOf(value),
          PADDING.top + plotHeight + 15,
        )
      }

      const arms: [number[], string, number[], string][] = [
        [data.density_a, palette.series[1], data.interval_a, data.label_a],
        [data.density_b, palette.series[0], data.interval_b, data.label_b],
      ]

      arms.forEach(([density, colour, interval, name]) => {
        context.beginPath()
        context.moveTo(xOf(low), yOf(0))
        density.forEach((value, index) => context.lineTo(xOf(data.grid[index]), yOf(value)))
        context.lineTo(xOf(high), yOf(0))
        context.closePath()
        context.fillStyle = colour
        context.globalAlpha = 0.16
        context.fill()
        context.globalAlpha = 1

        context.strokeStyle = colour
        context.lineWidth = 2
        context.beginPath()
        density.forEach((value, index) => {
          const x = xOf(data.grid[index])
          const y = yOf(value)
          if (index === 0) context.moveTo(x, y)
          else context.lineTo(x, y)
        })
        context.stroke()

        const bandY = PADDING.top + plotHeight + 5
        context.strokeStyle = colour
        context.lineWidth = 2.4
        context.lineCap = 'round'
        context.beginPath()
        context.moveTo(xOf(interval[0]), bandY)
        context.lineTo(xOf(interval[1]), bandY)
        context.stroke()
        context.lineCap = 'butt'

        const peakIndex = density.indexOf(Math.max(...density))
        context.fillStyle = colour
        context.textAlign = 'center'
        context.fillText(name, xOf(data.grid[peakIndex]), yOf(density[peakIndex]) - 7)
      })

      if (hover !== null) {
        context.strokeStyle = palette.ink
        context.globalAlpha = 0.35
        context.lineWidth = 1
        context.beginPath()
        context.moveTo(xOf(hover), PADDING.top)
        context.lineTo(xOf(hover), PADDING.top + plotHeight)
        context.stroke()
        context.globalAlpha = 1
      }

      const cardTop = PADDING.top + plotHeight + 30
      const half = (plotWidth - 10) / 2

      const cards: [string, string, string, string][] = [
        [
          data.label_a,
          `${(data.rate_a * 100).toFixed(2)}%`,
          `${data.conversions_a} of ${data.visitors_a}`,
          palette.series[1],
        ],
        [
          data.label_b,
          `${(data.rate_b * 100).toFixed(2)}%`,
          `${data.conversions_b} of ${data.visitors_b}`,
          palette.series[0],
        ],
      ]

      cards.forEach(([name, rate, detail, colour], index) => {
        const left = PADDING.left + index * (half + 10)
        context.fillStyle = palette.chipFill
        context.strokeStyle = palette.chipStroke
        context.lineWidth = 1
        context.beginPath()
        context.roundRect(left, cardTop, half, 48, 8)
        context.fill()
        context.stroke()

        context.fillStyle = colour
        context.textAlign = 'left'
        context.font = '9px JetBrains Mono, monospace'
        context.fillText(name, left + 10, cardTop + 15)

        context.fillStyle = palette.ink
        context.font = '17px JetBrains Mono, monospace'
        context.fillText(rate, left + 10, cardTop + 34)

        context.fillStyle = palette.label
        context.font = '9px JetBrains Mono, monospace'
        context.textAlign = 'right'
        context.fillText(detail, left + half - 10, cardTop + 34)
      })
    },
    [data, palette, hover],
  )

  const canvasRef = useCanvas(draw)

  if (!visitorsA || !visitorsB) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        Both arms need a visitor count
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-crosshair select-none"
        onMouseMove={(event) => {
          if (!data) return
          const rect = event.currentTarget.getBoundingClientRect()
          const plotWidth = rect.width - PADDING.left - PADDING.right
          const ratio = (event.clientX - rect.left - PADDING.left) / plotWidth
          const low = data.grid[0]
          const high = data.grid[data.grid.length - 1]
          setHover(ratio >= 0 && ratio <= 1 ? low + ratio * (high - low) : null)
        }}
        onMouseLeave={() => setHover(null)}
      />

      {data && (
        <div className="pointer-events-none absolute right-3 top-2 flex flex-col items-end gap-0.5">
          <div
            className="rounded-full px-2 py-0.5 text-[10px] font-medium"
            style={{
              background: data.significant ? palette.series[2] + '22' : palette.chipFill,
              color: data.significant ? palette.series[2] : palette.faint,
            }}
          >
            {data.significant ? 'significant' : 'not significant'}
          </div>
          <div className="font-mono text-[10px] text-primary">
            lift {data.relative_lift === null ? '—' : `${(data.relative_lift * 100).toFixed(1)}%`}
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">
            p = {data.p_value < 0.0001 ? data.p_value.toExponential(2) : data.p_value.toFixed(4)}
            {'  '}z = {data.statistic.toFixed(3)}
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">
            P({data.label_b} &gt; {data.label_a}) = {(data.probability_b_better * 100).toFixed(1)}%
          </div>
        </div>
      )}

      {data && (
        <div className="pointer-events-none absolute bottom-0.5 left-3 font-mono text-[9.5px] text-tertiary">
          {hover !== null
            ? `rate ${(hover * 100).toFixed(2)}%`
            : `difference ${(data.difference * 100).toFixed(2)}%, ${(data.confidence * 100).toFixed(0)}% CI [${(data.interval[0] * 100).toFixed(2)}%, ${(data.interval[1] * 100).toFixed(2)}%]`}
        </div>
      )}
    </div>
  )
}
