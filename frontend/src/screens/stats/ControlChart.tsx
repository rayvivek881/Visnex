import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { ControlChartResponse } from '@/types/api'

const PADDING = { left: 58, right: 58, top: 22, bottom: 34 }
const RANGE_SHARE = 0.26

export default function ControlChart({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const values = (panel.params.values as number[]) ?? []
  const labels = (panel.params.labels as string[]) ?? null
  const target = (panel.params.target as number) ?? null

  const [hover, setHover] = useState<number | null>(null)
  const [showZones, setShowZones] = useState(true)

  const { data, error, retry } = useFetch<ControlChartResponse>(
    '/visualizations/control-chart',
    { values, labels, target },
    [JSON.stringify(values), target],
  )

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data) return

      const rangeHeight = size.height * RANGE_SHARE
      const plotWidth = size.width - PADDING.left - PADDING.right
      const plotHeight = size.height - PADDING.top - PADDING.bottom - rangeHeight - 14
      if (plotWidth <= 0 || plotHeight <= 10) return

      const pad = (data.upper - data.lower) * 0.12 || 1
      const top = Math.max(data.upper, ...data.values) + pad
      const bottom = Math.min(data.lower, ...data.values) - pad

      const count = data.values.length
      const xOf = (index: number) =>
        PADDING.left + (count <= 1 ? plotWidth / 2 : (index / (count - 1)) * plotWidth)
      const yOf = (value: number) =>
        PADDING.top + plotHeight - ((value - bottom) / (top - bottom)) * plotHeight

      context.font = '9px JetBrains Mono, monospace'

      if (showZones) {
        const shades = [
          [data.zones[0][0], data.zones[0][1], 0.05],
          [data.zones[1][0], data.zones[0][0], 0.09],
          [data.zones[0][1], data.zones[1][1], 0.09],
          [data.zones[2][0], data.zones[1][0], 0.14],
          [data.zones[1][1], data.zones[2][1], 0.14],
        ]
        shades.forEach(([high, low, alpha]) => {
          context.fillStyle = palette.series[0]
          context.globalAlpha = alpha as number
          context.fillRect(PADDING.left, yOf(high as number), plotWidth, yOf(low as number) - yOf(high as number))
          context.globalAlpha = 1
        })
      }

      const lines: [number, string, string, number[]][] = [
        [data.upper, palette.series[0], 'UCL', [5, 4]],
        [data.centre, palette.ink, 'CL', []],
        [data.lower, palette.series[0], 'LCL', [5, 4]],
      ]

      lines.forEach(([value, colour, name, dash]) => {
        context.strokeStyle = colour
        context.lineWidth = 1.4
        context.setLineDash(dash)
        context.beginPath()
        context.moveTo(PADDING.left, yOf(value))
        context.lineTo(PADDING.left + plotWidth, yOf(value))
        context.stroke()
        context.setLineDash([])

        context.fillStyle = colour
        context.textAlign = 'left'
        context.fillText(`${name} ${value.toFixed(3)}`, PADDING.left + plotWidth + 6, yOf(value) + 3)
      })

      if (data.target !== null) {
        context.strokeStyle = palette.series[2]
        context.setLineDash([2, 4])
        context.lineWidth = 1.2
        context.beginPath()
        context.moveTo(PADDING.left, yOf(data.target))
        context.lineTo(PADDING.left + plotWidth, yOf(data.target))
        context.stroke()
        context.setLineDash([])
      }

      const flagged = new Set(data.flagged)

      context.strokeStyle = palette.series[1]
      context.lineWidth = 1.6
      context.beginPath()
      data.values.forEach((value, index) => {
        const x = xOf(index)
        const y = yOf(value)
        if (index === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      })
      context.stroke()

      data.values.forEach((value, index) => {
        const bad = flagged.has(index)
        const lit = hover === index
        context.fillStyle = bad ? palette.series[0] : palette.series[1]
        context.strokeStyle = palette.surface
        context.lineWidth = 1.4
        context.beginPath()
        context.arc(xOf(index), yOf(value), lit ? 5.4 : bad ? 4.6 : 3.2, 0, Math.PI * 2)
        context.fill()
        context.stroke()
      })

      const rangeTop = PADDING.top + plotHeight + 14
      const rangeMax = Math.max(data.range_limit, ...data.moving_range) * 1.1 || 1
      const rangeY = (value: number) => rangeTop + rangeHeight - (value / rangeMax) * rangeHeight

      context.strokeStyle = palette.grid
      context.lineWidth = 1
      context.strokeRect(PADDING.left + 0.5, rangeTop + 0.5, plotWidth - 1, rangeHeight - 1)

      context.strokeStyle = palette.series[0]
      context.setLineDash([4, 3])
      context.beginPath()
      context.moveTo(PADDING.left, rangeY(data.range_limit))
      context.lineTo(PADDING.left + plotWidth, rangeY(data.range_limit))
      context.stroke()
      context.setLineDash([])

      context.strokeStyle = palette.series[3]
      context.lineWidth = 1.4
      context.beginPath()
      data.moving_range.forEach((value, index) => {
        const x = xOf(index + 1)
        const y = rangeY(value)
        if (index === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      })
      context.stroke()

      context.fillStyle = palette.faint
      context.textAlign = 'left'
      context.fillText('moving range', PADDING.left + 6, rangeTop + 11)

      context.fillStyle = palette.label
      context.textAlign = 'center'
      const ticks = Math.min(7, count)
      for (let index = 0; index < ticks; index += 1) {
        const at = Math.round((index / Math.max(1, ticks - 1)) * (count - 1))
        context.fillText(
          data.labels?.[at] ?? String(at + 1),
          xOf(at),
          size.height - PADDING.bottom + 16,
        )
      }
    },
    [data, palette, hover, showZones],
  )

  const canvasRef = useCanvas(draw)

  if (values.length < 4) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least four measurements are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        charting
      </div>
    )

  const broken = hover === null ? [] : data.violations.filter((v) => v.index === hover)

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-crosshair select-none"
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          const plotWidth = rect.width - PADDING.left - PADDING.right
          const ratio = (event.clientX - rect.left - PADDING.left) / plotWidth
          const index = Math.round(ratio * (data.values.length - 1))
          setHover(index >= 0 && index < data.values.length ? index : null)
        }}
        onMouseLeave={() => setHover(null)}
      />

      <div className="absolute right-3 top-2 flex flex-col items-end gap-1">
        <div
          className="pointer-events-none rounded-full px-2 py-0.5 text-[10px] font-medium"
          style={{
            background: data.in_control ? palette.series[2] + '22' : palette.series[0] + '22',
            color: data.in_control ? palette.series[2] : palette.series[0],
          }}
        >
          {data.in_control ? 'in control' : `${data.flagged.length} points flagged`}
        </div>
        <div className="pointer-events-none font-mono text-[9.5px] text-tertiary">
          &sigma; {data.sigma.toFixed(4)} from MR&#773; {data.average_moving_range.toFixed(4)}
        </div>
        <button
          onClick={() => setShowZones(!showZones)}
          className={
            showZones
              ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
              : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
          }
        >
          sigma zones
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-0.5 left-3 font-mono text-[9.5px] text-tertiary">
        {hover === null
          ? 'limits come from the moving range, so a drift cannot widen its own limits'
          : `point ${hover + 1} = ${data.values[hover].toFixed(4)}` +
            (broken.length ? `   — ${broken.map((b) => b.note).join(', ')}` : '')}
      </div>
    </div>
  )
}
