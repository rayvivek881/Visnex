import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { AutocorrelationResponse } from '@/types/api'

const PADDING = { left: 46, right: 14, top: 18, bottom: 26 }
const GAP = 22

export default function AcfPacf({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const values = (panel.params.values as number[]) ?? []
  const maxLag = (panel.params.max_lag as number) ?? null
  const confidence = (panel.params.confidence as number) ?? 0.95

  const [hover, setHover] = useState<{ lag: number; track: number } | null>(null)

  const { data, error, retry } = useFetch<AutocorrelationResponse>(
    '/visualizations/autocorrelation',
    { values, max_lag: maxLag, confidence },
    [JSON.stringify(values), maxLag, confidence],
  )

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data) return

      const plotWidth = size.width - PADDING.left - PADDING.right
      const trackHeight = (size.height - PADDING.top - PADDING.bottom - GAP) / 2
      if (plotWidth <= 0 || trackHeight <= 10) return

      const lags = data.acf.length
      const step = plotWidth / Math.max(1, lags)
      const tracks: [string, number[], string][] = [
        ['ACF', data.acf, palette.series[0]],
        ['PACF', data.pacf, palette.series[1]],
      ]

      context.font = '9px JetBrains Mono, monospace'

      tracks.forEach(([name, series, colour], track) => {
        const top = PADDING.top + track * (trackHeight + GAP)
        const limit = Math.max(1, Math.max(...series.slice(1).map(Math.abs), data.band * 1.6))
        const zero = top + trackHeight / 2
        const yOf = (value: number) => zero - (value / limit) * (trackHeight / 2 - 4)

        context.fillStyle = palette.accent
        context.globalAlpha = 0.09
        context.fillRect(PADDING.left, yOf(data.band), plotWidth, yOf(-data.band) - yOf(data.band))
        context.globalAlpha = 1

        context.strokeStyle = palette.accent
        context.globalAlpha = 0.5
        context.setLineDash([4, 3])
        context.lineWidth = 1
        context.beginPath()
        context.moveTo(PADDING.left, yOf(data.band))
        context.lineTo(PADDING.left + plotWidth, yOf(data.band))
        context.moveTo(PADDING.left, yOf(-data.band))
        context.lineTo(PADDING.left + plotWidth, yOf(-data.band))
        context.stroke()
        context.setLineDash([])
        context.globalAlpha = 1

        context.strokeStyle = palette.axis
        context.lineWidth = 1
        context.beginPath()
        context.moveTo(PADDING.left, zero)
        context.lineTo(PADDING.left + plotWidth, zero)
        context.stroke()

        series.forEach((value, lag) => {
          const x = PADDING.left + (lag + 0.5) * step
          const lit = hover?.lag === lag && hover.track === track
          const significant = lag > 0 && Math.abs(value) > data.band
          const barColour = lag === 0 ? palette.faint : significant ? colour : palette.edgeIdle

          context.strokeStyle = lit ? palette.accent : barColour
          context.lineWidth = Math.min(6, Math.max(1.6, step * 0.32))
          context.lineCap = 'round'
          context.beginPath()
          context.moveTo(x, zero)
          context.lineTo(x, yOf(value))
          context.stroke()

          context.fillStyle = lit ? palette.accent : barColour
          context.beginPath()
          context.arc(x, yOf(value), lit ? 3.8 : 2.4, 0, Math.PI * 2)
          context.fill()
        })
        context.lineCap = 'butt'

        context.fillStyle = colour
        context.textAlign = 'left'
        context.fillText(name, PADDING.left + 4, top + 10)

        context.fillStyle = palette.label
        context.textAlign = 'right'
        context.fillText(limit.toFixed(2), PADDING.left - 6, top + 10)
        context.fillText('0', PADDING.left - 6, zero + 3.5)
        context.fillText((-limit).toFixed(2), PADDING.left - 6, top + trackHeight - 1)

        if (track === 1) {
          context.fillStyle = palette.label
          context.textAlign = 'center'
          const ticks = Math.min(8, lags)
          for (let index = 0; index < ticks; index += 1) {
            const lag = Math.round((index / Math.max(1, ticks - 1)) * (lags - 1))
            context.fillText(
              String(lag),
              PADDING.left + (lag + 0.5) * step,
              top + trackHeight + 15,
            )
          }
        }
      })
    },
    [data, palette, hover],
  )

  const canvasRef = useCanvas(draw)

  if (values.length < 4) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least four observations are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />

  const readout =
    data && hover
      ? `lag ${hover.lag}   ${hover.track === 0 ? 'acf' : 'pacf'} = ${(hover.track === 0 ? data.acf : data.pacf)[hover.lag].toFixed(4)}` +
        `   ${Math.abs((hover.track === 0 ? data.acf : data.pacf)[hover.lag]) > data.band ? 'significant' : 'inside the band'}`
      : data
        ? `${data.count} observations, band ±${data.band.toFixed(4)} at ${(data.confidence * 100).toFixed(0)}%`
        : ''

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-crosshair select-none"
        onMouseMove={(event) => {
          if (!data) return
          const rect = event.currentTarget.getBoundingClientRect()
          const plotWidth = rect.width - PADDING.left - PADDING.right
          const trackHeight = (rect.height - PADDING.top - PADDING.bottom - GAP) / 2
          const step = plotWidth / Math.max(1, data.acf.length)
          const lag = Math.floor((event.clientX - rect.left - PADDING.left) / step)
          const offset = event.clientY - rect.top - PADDING.top
          const track = offset > trackHeight + GAP / 2 ? 1 : 0
          setHover(lag >= 0 && lag < data.acf.length ? { lag, track } : null)
        }}
        onMouseLeave={() => setHover(null)}
      />

      {data && (
        <div className="pointer-events-none absolute right-3 top-2 text-right">
          <div className="font-mono text-[10px] text-primary">
            {data.significant_lags.length} significant lag
            {data.significant_lags.length === 1 ? '' : 's'}
          </div>
          <div className="font-mono text-[9.5px] text-tertiary">
            {data.significant_lags.slice(0, 8).join(', ') || 'none beyond the band'}
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-0.5 left-3 font-mono text-[9.5px] text-tertiary">
        {readout}
      </div>
    </div>
  )
}
