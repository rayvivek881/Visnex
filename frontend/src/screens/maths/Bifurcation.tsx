import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PanelError from '@/components/PanelError'
import { decodeRaster, rampStops } from '@/render/contour'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { BifurcationResponse } from '@/types/api'

const SETTLE_MS = 220
const ORBIT_SHARE = 0.26
const PADDING = { left: 46, right: 14, top: 14, bottom: 26 }

const NAMES: Record<string, string> = {
  logistic: 'r·x(1−x)',
  sine: 'r·sin(πx)',
  tent: 'r·min(x, 1−x)',
  cubic: 'r·x − x³',
}

export default function Bifurcation({ panel }: ScreenProps) {
  const { palette, dark } = useTheme()

  const kind = (panel.params.kind as string) ?? 'logistic'
  const low = (panel.params.parameter_min as number) ?? 2.4
  const high = (panel.params.parameter_max as number) ?? 4

  const [highlight, setHighlight] = useState<number>(
    (panel.params.highlight as number) ?? low + (high - low) * 0.72,
  )
  const [settled, setSettled] = useState(highlight)
  const [hover, setHover] = useState<{ r: number; value: number } | null>(null)
  const timerRef = useRef(0)

  useEffect(() => {
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setSettled(highlight), SETTLE_MS)
    return () => window.clearTimeout(timerRef.current)
  }, [highlight])

  const { data, error, retry } = useFetch<BifurcationResponse>(
    '/visualizations/bifurcation',
    {
      kind,
      parameter_min: low,
      parameter_max: high,
      columns: 560,
      rows: 440,
      transient: 500,
      samples: 180,
      highlight: settled,
    },
    [kind, low, high, settled],
  )

  const stops = useMemo(
    () =>
      dark
        ? ['#1E1E1D', '#3A3F6B', '#6E6BA8', '#D97757', '#FFE7B3']
        : ['#FAF9F5', '#B9C4DC', '#7C7FA8', '#C96442', '#4A2A1A'],
    [dark],
  )

  const image = useMemo(() => {
    if (!data) return null

    const bytes = decodeRaster(data.density)
    const pixels = new Uint8ClampedArray(data.columns * data.rows * 4)
    const lookup: number[][] = []

    for (let value = 0; value < 256; value += 1) {
      const parts = rampStops(stops, value / 255)
        .slice(4, -1)
        .split(',')
      lookup.push([Number(parts[0]), Number(parts[1]), Number(parts[2])])
    }

    for (let index = 0; index < bytes.length; index += 1) {
      const colour = lookup[bytes[index]]
      const offset = index * 4
      pixels[offset] = colour[0]
      pixels[offset + 1] = colour[1]
      pixels[offset + 2] = colour[2]
      pixels[offset + 3] = 255
    }

    return new ImageData(pixels, data.columns, data.rows)
  }, [data, stops])

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data || !image) return

      const orbitHeight = Math.min(96, size.height * ORBIT_SHARE)
      const plotHeight = size.height - PADDING.top - PADDING.bottom - orbitHeight - 18
      const plotWidth = size.width - PADDING.left - PADDING.right
      if (plotWidth <= 0 || plotHeight <= 0) return

      const buffer = document.createElement('canvas')
      buffer.width = image.width
      buffer.height = image.height
      buffer.getContext('2d')?.putImageData(image, 0, 0)

      context.imageSmoothingEnabled = true
      context.drawImage(buffer, PADDING.left, PADDING.top, plotWidth, plotHeight)

      const xOf = (r: number) =>
        PADDING.left + ((r - data.parameter_min) / (data.parameter_max - data.parameter_min)) * plotWidth
      const yOf = (value: number) =>
        PADDING.top + plotHeight - ((value - data.value_min) / (data.value_max - data.value_min)) * plotHeight

      context.strokeStyle = palette.axis
      context.lineWidth = 1
      context.strokeRect(PADDING.left + 0.5, PADDING.top + 0.5, plotWidth - 1, plotHeight - 1)

      context.fillStyle = palette.label
      context.font = '10px JetBrains Mono, monospace'
      context.textAlign = 'center'
      for (let step = 0; step <= 4; step += 1) {
        const r = data.parameter_min + ((data.parameter_max - data.parameter_min) * step) / 4
        context.fillText(r.toFixed(2), xOf(r), PADDING.top + plotHeight + 14)
      }
      context.textAlign = 'right'
      for (let step = 0; step <= 3; step += 1) {
        const value = data.value_min + ((data.value_max - data.value_min) * step) / 3
        context.fillText(value.toFixed(2), PADDING.left - 7, yOf(value) + 3.5)
      }

      if (data.highlight !== null) {
        context.strokeStyle = palette.series[2]
        context.lineWidth = 1.4
        context.setLineDash([4, 3])
        context.beginPath()
        context.moveTo(xOf(data.highlight), PADDING.top)
        context.lineTo(xOf(data.highlight), PADDING.top + plotHeight)
        context.stroke()
        context.setLineDash([])
      }

      if (hover) {
        context.strokeStyle = palette.ink
        context.globalAlpha = 0.35
        context.lineWidth = 1
        context.beginPath()
        context.moveTo(xOf(hover.r), PADDING.top)
        context.lineTo(xOf(hover.r), PADDING.top + plotHeight)
        context.stroke()
        context.globalAlpha = 1
      }

      const orbitTop = PADDING.top + plotHeight + 18
      const orbit = data.orbit
      if (orbit.length > 1) {
        context.strokeStyle = palette.grid
        context.lineWidth = 1
        context.strokeRect(PADDING.left + 0.5, orbitTop + 0.5, plotWidth - 1, orbitHeight - 1)

        const stepWidth = plotWidth / (orbit.length - 1)
        const orbitY = (value: number) =>
          orbitTop + orbitHeight - ((value - data.value_min) / (data.value_max - data.value_min)) * orbitHeight

        context.strokeStyle = palette.series[2]
        context.lineWidth = 1.2
        context.beginPath()
        orbit.forEach((value, index) => {
          const x = PADDING.left + index * stepWidth
          if (index === 0) context.moveTo(x, orbitY(value))
          else context.lineTo(x, orbitY(value))
        })
        context.stroke()

        context.fillStyle = palette.series[2]
        orbit.forEach((value, index) => {
          if (orbit.length > 90 && index % 2) return
          context.beginPath()
          context.arc(PADDING.left + index * stepWidth, orbitY(value), 1.5, 0, Math.PI * 2)
          context.fill()
        })

        context.fillStyle = palette.label
        context.font = '9px JetBrains Mono, monospace'
        context.textAlign = 'left'
        context.fillText(
          `orbit at r = ${(data.highlight ?? 0).toFixed(4)}`,
          PADDING.left + 6,
          orbitTop + 12,
        )
      }
    },
    [data, image, palette, hover],
  )

  const canvasRef = useCanvas(draw)

  const readAt = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!data) return null
    const rect = event.currentTarget.getBoundingClientRect()
    const plotWidth = rect.width - PADDING.left - PADDING.right
    const orbitHeight = Math.min(96, rect.height * ORBIT_SHARE)
    const plotHeight = rect.height - PADDING.top - PADDING.bottom - orbitHeight - 18
    const u = (event.clientX - rect.left - PADDING.left) / plotWidth
    const v = (event.clientY - rect.top - PADDING.top) / plotHeight
    if (u < 0 || u > 1 || v < 0 || v > 1) return null
    return {
      r: data.parameter_min + u * (data.parameter_max - data.parameter_min),
      value: data.value_max - v * (data.value_max - data.value_min),
    }
  }

  if (error) return <PanelError message={error} onRetry={retry} />

  const period = data ? new Set(data.orbit.slice(-40).map((v) => v.toFixed(5))).size : 0

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-crosshair select-none"
        onMouseMove={(event) => setHover(readAt(event))}
        onMouseLeave={() => setHover(null)}
        onClick={(event) => {
          if (event.detail > 1) return
          const point = readAt(event)
          if (point) setHighlight(point.r)
        }}
      />

      <div className="pointer-events-none absolute right-3 top-3 text-right">
        <div className="font-mono text-[11px] text-primary">{NAMES[kind] ?? kind}</div>
        <div className="font-mono text-[10px] text-tertiary">
          r from {low} to {high}
        </div>
        {data && (
          <div className="mt-1 font-mono text-[10px]" style={{ color: palette.series[2] }}>
            r = {(data.highlight ?? 0).toFixed(4)} &middot;{' '}
            {period >= 24 ? 'chaotic' : `period ${period}`}
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-tertiary">
        {hover
          ? `r = ${hover.r.toFixed(4)}   x = ${hover.value.toFixed(4)}`
          : 'click a value of r to follow its orbit'}
      </div>
    </div>
  )
}
