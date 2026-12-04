import { useCallback, useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import { mix } from '@/render/contour'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { ParallelCoordinatesResponse } from '@/types/api'

const PADDING = { left: 54, right: 54, top: 34, bottom: 44 }

export default function ParallelCoordinates({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const axes = (panel.params.axes as string[]) ?? []
  const rows = (panel.params.rows as number[][]) ?? []
  const labels = (panel.params.labels as string[]) ?? null
  const colorBy = (panel.params.color_by as string) ?? null
  const invert = (panel.params.invert as string[]) ?? null

  const [hovered, setHovered] = useState<number | null>(null)
  const [brush, setBrush] = useState<{ axis: number; low: number; high: number } | null>(null)
  const [dragging, setDragging] = useState<{ axis: number; from: number } | null>(null)

  const { data, error, retry } = useFetch<ParallelCoordinatesResponse>(
    '/visualizations/parallel-coordinates',
    { axes, rows, labels, color_by: colorBy, invert },
    [JSON.stringify(axes), JSON.stringify(rows), colorBy, JSON.stringify(invert)],
  )

  const kept = useMemo(() => {
    if (!data) return new Set<number>()
    if (!brush) return new Set(data.records.map((_, index) => index))

    const low = Math.min(brush.low, brush.high)
    const high = Math.max(brush.low, brush.high)
    return new Set(
      data.records
        .map((record, index) => ({ value: record.scaled[brush.axis], index }))
        .filter((entry) => entry.value >= low && entry.value <= high)
        .map((entry) => entry.index),
    )
  }, [data, brush])

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data) return

      const plotWidth = size.width - PADDING.left - PADDING.right
      const plotHeight = size.height - PADDING.top - PADDING.bottom
      if (plotWidth <= 0 || plotHeight <= 0) return

      const count = data.axes.length
      const xOf = (index: number) =>
        PADDING.left + (count <= 1 ? plotWidth / 2 : (index / (count - 1)) * plotWidth)
      const yOf = (scaled: number) => PADDING.top + plotHeight - scaled * plotHeight

      context.font = '10px JetBrains Mono, monospace'

      data.records.forEach((record, index) => {
        const inBrush = kept.has(index)
        const lit = hovered === index
        const tint = record.color_value ?? index / Math.max(1, data.records.length - 1)

        context.strokeStyle = lit
          ? palette.accent
          : mix(palette.series[1], palette.series[0], tint)
        context.globalAlpha = lit ? 1 : inBrush ? Math.max(0.12, 0.72 - data.records.length / 900) : 0.04
        context.lineWidth = lit ? 2.6 : 1.2
        context.beginPath()
        record.scaled.forEach((value, axis) => {
          const x = xOf(axis)
          const y = yOf(value)
          if (axis === 0) context.moveTo(x, y)
          else context.lineTo(x, y)
        })
        context.stroke()
        context.globalAlpha = 1
      })

      data.axes.forEach((axis, index) => {
        const x = xOf(index)

        context.strokeStyle = palette.axis
        context.lineWidth = 1.4
        context.beginPath()
        context.moveTo(x, PADDING.top)
        context.lineTo(x, PADDING.top + plotHeight)
        context.stroke()

        for (let tick = 0; tick <= 4; tick += 1) {
          const y = PADDING.top + plotHeight - (tick / 4) * plotHeight
          context.strokeStyle = palette.grid
          context.beginPath()
          context.moveTo(x - 4, y)
          context.lineTo(x + 4, y)
          context.stroke()
        }

        context.fillStyle = palette.ink
        context.textAlign = 'center'
        context.font = '10.5px JetBrains Mono, monospace'
        context.fillText(axis.name, x, PADDING.top - 16)

        context.fillStyle = palette.label
        context.font = '9px JetBrains Mono, monospace'
        const top = axis.inverted ? axis.min : axis.max
        const bottom = axis.inverted ? axis.max : axis.min
        context.fillText(top.toLocaleString(undefined, { maximumFractionDigits: 2 }), x, PADDING.top - 4)
        context.fillText(
          bottom.toLocaleString(undefined, { maximumFractionDigits: 2 }),
          x,
          PADDING.top + plotHeight + 14,
        )

        if (axis.inverted) {
          context.fillStyle = palette.series[0]
          context.fillText('inverted', x, PADDING.top + plotHeight + 26)
        }
      })

      data.neighbour_correlation.forEach((correlation, index) => {
        const middle = (xOf(index) + xOf(index + 1)) / 2
        context.fillStyle = correlation < 0 ? palette.series[0] : palette.series[2]
        context.textAlign = 'center'
        context.font = '9px JetBrains Mono, monospace'
        context.fillText(`r ${correlation.toFixed(2)}`, middle, PADDING.top + plotHeight + 26)
      })

      if (brush) {
        const x = xOf(brush.axis)
        const low = Math.min(brush.low, brush.high)
        const high = Math.max(brush.low, brush.high)
        context.fillStyle = palette.accent
        context.globalAlpha = 0.16
        context.fillRect(x - 12, yOf(high), 24, yOf(low) - yOf(high))
        context.globalAlpha = 1
        context.strokeStyle = palette.accent
        context.lineWidth = 1.4
        context.strokeRect(x - 12, yOf(high), 24, yOf(low) - yOf(high))
      }
    },
    [data, palette, hovered, kept, brush],
  )

  const canvasRef = useCanvas(draw)

  const positionOf = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!data) return null
    const rect = event.currentTarget.getBoundingClientRect()
    const plotWidth = rect.width - PADDING.left - PADDING.right
    const plotHeight = rect.height - PADDING.top - PADDING.bottom
    const count = data.axes.length
    const step = count <= 1 ? plotWidth : plotWidth / (count - 1)
    const axis = Math.round((event.clientX - rect.left - PADDING.left) / step)
    const scaled = 1 - (event.clientY - rect.top - PADDING.top) / plotHeight
    return { axis: Math.max(0, Math.min(count - 1, axis)), scaled, plotWidth, plotHeight, rect }
  }

  if (axes.length < 2) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least two axes are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-crosshair select-none"
        onMouseDown={(event) => {
          const position = positionOf(event)
          if (!position) return
          setDragging({ axis: position.axis, from: position.scaled })
          setBrush({ axis: position.axis, low: position.scaled, high: position.scaled })
        }}
        onMouseMove={(event) => {
          const position = positionOf(event)
          if (!position || !data) return

          if (dragging) {
            setBrush({ axis: dragging.axis, low: dragging.from, high: position.scaled })
            return
          }

          let best: number | null = null
          let bestDistance = 0.045
          data.records.forEach((record, index) => {
            const distance = Math.abs(record.scaled[position.axis] - position.scaled)
            if (distance < bestDistance) {
              bestDistance = distance
              best = index
            }
          })
          setHovered(best)
        }}
        onMouseUp={() => {
          if (dragging && brush && Math.abs(brush.high - brush.low) < 0.02) setBrush(null)
          setDragging(null)
        }}
        onMouseLeave={() => {
          setHovered(null)
          setDragging(null)
        }}
      />

      {data && (
        <div className="pointer-events-none absolute right-3 top-2 text-right">
          <div className="font-mono text-[10.5px] text-primary">
            {brush ? `${kept.size} of ${data.row_count}` : `${data.row_count} records`}
          </div>
          {data.color_by && (
            <div className="font-mono text-[9.5px] text-tertiary">
              coloured by {data.color_by}
            </div>
          )}
        </div>
      )}

      {data && (
        <div className="pointer-events-none absolute bottom-0.5 left-3 font-mono text-[9.5px] text-tertiary">
          {hovered !== null
            ? `${data.records[hovered].label ?? `row ${hovered}`}: ${data.axes
                .map(
                  (axis, index) =>
                    `${axis.name} ${data.records[hovered].values[index].toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
                )
                .join('   ')}`
            : 'drag down an axis to filter, click once to clear'}
        </div>
      )}
    </div>
  )
}
