import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { CandlestickResponse } from '@/types/api'

const PADDING = { left: 56, right: 14, top: 20, bottom: 30 }
const VOLUME_SHARE = 0.2

export default function Candlestick({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const labels = (panel.params.labels as string[]) ?? []
  const opens = (panel.params.opens as number[]) ?? []
  const highs = (panel.params.highs as number[]) ?? []
  const lows = (panel.params.lows as number[]) ?? []
  const closes = (panel.params.closes as number[]) ?? []
  const volumes = (panel.params.volumes as number[]) ?? null
  const averages = (panel.params.averages as number[]) ?? [5]

  const [hover, setHover] = useState<number | null>(null)

  const { data, error, retry } = useFetch<CandlestickResponse>(
    '/visualizations/candlestick',
    { labels, opens, highs, lows, closes, volumes, averages },
    [JSON.stringify(opens), JSON.stringify(closes), JSON.stringify(averages)],
  )

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data) return

      const hasVolume = data.max_volume !== null && data.max_volume > 0
      const volumeHeight = hasVolume ? size.height * VOLUME_SHARE : 0
      const plotWidth = size.width - PADDING.left - PADDING.right
      const plotHeight = size.height - PADDING.top - PADDING.bottom - volumeHeight
      if (plotWidth <= 0 || plotHeight <= 10) return

      const count = data.bars.length
      const pad = (data.high - data.low) * 0.06 || 1
      const top = data.high + pad
      const bottom = data.low - pad

      const step = plotWidth / count
      const body = Math.max(2, Math.min(step * 0.62, 20))
      const xOf = (index: number) => PADDING.left + (index + 0.5) * step
      const yOf = (price: number) =>
        PADDING.top + plotHeight - ((price - bottom) / (top - bottom)) * plotHeight

      context.font = '9.5px JetBrains Mono, monospace'
      context.strokeStyle = palette.grid
      context.lineWidth = 1
      context.textAlign = 'right'

      for (let tick = 0; tick <= 4; tick += 1) {
        const price = bottom + ((top - bottom) * tick) / 4
        context.beginPath()
        context.moveTo(PADDING.left, yOf(price))
        context.lineTo(PADDING.left + plotWidth, yOf(price))
        context.stroke()
        context.fillStyle = palette.label
        context.fillText(price.toFixed(2), PADDING.left - 8, yOf(price) + 3.5)
      }

      const up = palette.series[2]
      const down = palette.series[0]

      data.bars.forEach((bar, index) => {
        const colour = bar.direction === 'up' ? up : down
        const x = xOf(index)
        const lit = hover === index

        context.strokeStyle = colour
        context.lineWidth = lit ? 2 : 1.2
        context.beginPath()
        context.moveTo(x, yOf(bar.high))
        context.lineTo(x, yOf(bar.low))
        context.stroke()

        const bodyTop = yOf(Math.max(bar.open, bar.close))
        const bodyHeight = Math.max(1.5, Math.abs(yOf(bar.close) - yOf(bar.open)))

        context.fillStyle = bar.direction === 'up' ? colour : colour
        context.globalAlpha = bar.direction === 'up' ? 0.95 : 0.8
        context.fillRect(x - body / 2, bodyTop, body, bodyHeight)
        context.globalAlpha = 1

        if (lit) {
          context.strokeStyle = palette.ink
          context.lineWidth = 1.4
          context.strokeRect(x - body / 2, bodyTop, body, bodyHeight)
        }
      })

      data.averages.forEach((average, order) => {
        context.strokeStyle = palette.series[(order + 1) % palette.series.length]
        context.lineWidth = 1.8
        context.beginPath()
        let started = false
        average.values.forEach((value, index) => {
          if (value === null) return
          const x = xOf(index)
          const y = yOf(value)
          if (!started) {
            context.moveTo(x, y)
            started = true
          } else {
            context.lineTo(x, y)
          }
        })
        context.stroke()
      })

      if (hasVolume) {
        const volumeTop = PADDING.top + plotHeight + 10
        const ceiling = data.max_volume as number
        data.bars.forEach((bar, index) => {
          if (bar.volume === null) return
          const height = (bar.volume / ceiling) * (volumeHeight - 14)
          context.fillStyle = bar.direction === 'up' ? up : down
          context.globalAlpha = hover === index ? 0.9 : 0.35
          context.fillRect(xOf(index) - body / 2, volumeTop + volumeHeight - 14 - height, body, height)
          context.globalAlpha = 1
        })
        context.fillStyle = palette.faint
        context.textAlign = 'left'
        context.fillText('volume', PADDING.left + 2, volumeTop + 9)
      }

      context.fillStyle = palette.label
      context.textAlign = 'center'
      const ticks = Math.min(6, count)
      for (let index = 0; index < ticks; index += 1) {
        const at = Math.round((index / Math.max(1, ticks - 1)) * (count - 1))
        context.fillText(data.bars[at].label, xOf(at), size.height - PADDING.bottom + 16)
      }

      if (hover !== null) {
        context.strokeStyle = palette.ink
        context.globalAlpha = 0.3
        context.setLineDash([3, 3])
        context.beginPath()
        context.moveTo(xOf(hover), PADDING.top)
        context.lineTo(xOf(hover), PADDING.top + plotHeight)
        context.stroke()
        context.setLineDash([])
        context.globalAlpha = 1
      }
    },
    [data, palette, hover],
  )

  const canvasRef = useCanvas(draw)

  if (opens.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No price data given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        loading prices
      </div>
    )

  const bar = hover === null ? null : data.bars[hover]
  const rising = data.total_change >= 0

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-crosshair select-none"
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          const plotWidth = rect.width - PADDING.left - PADDING.right
          const step = plotWidth / data.bars.length
          const index = Math.floor((event.clientX - rect.left - PADDING.left) / step)
          setHover(index >= 0 && index < data.bars.length ? index : null)
        }}
        onMouseLeave={() => setHover(null)}
      />

      <div className="pointer-events-none absolute right-3 top-2 text-right">
        <div
          className="font-mono text-[12px]"
          style={{ color: rising ? palette.series[2] : palette.series[0] }}
        >
          {data.last_close.toFixed(2)} {rising ? '▲' : '▼'}{' '}
          {Math.abs(data.total_change_percent).toFixed(2)}%
        </div>
        <div className="font-mono text-[9.5px] text-tertiary">
          {data.up_bars} up &middot; {data.down_bars} down &middot; vol{' '}
          {data.volatility.toFixed(2)}%
        </div>
        <div className="font-mono text-[9.5px] text-tertiary">
          {data.averages.map((a) => `SMA${a.window}`).join(' · ') || 'no averages'}
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-0.5 left-3 font-mono text-[9.5px] text-tertiary">
        {bar
          ? `${bar.label}   O ${bar.open.toFixed(2)}  H ${bar.high.toFixed(2)}  L ${bar.low.toFixed(2)}  C ${bar.close.toFixed(2)}   ${bar.change >= 0 ? '+' : ''}${bar.change_percent.toFixed(2)}%`
          : `${data.bars.length} sessions, ${data.low.toFixed(2)} to ${data.high.toFixed(2)}`}
      </div>
    </div>
  )
}
