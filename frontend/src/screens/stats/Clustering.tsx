import { useCallback, useEffect, useRef, useState } from 'react'
import PanelError from '@/components/PanelError'
import Plot2D, { PlotContext } from '@/render/Plot2D'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { ClusteringResponse } from '@/types/api'

const FRAME_MS = 620

export default function Clustering({ panel }: ScreenProps) {
  const points = (panel.params.points as number[][]) ?? []
  const clusters = (panel.params.clusters as number) ?? 3
  const iterations = (panel.params.iterations as number) ?? 30
  const seed = (panel.params.seed as number) ?? null

  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(true)
  const timerRef = useRef(0)

  const { data, error, retry } = useFetch<ClusteringResponse>(
    '/visualizations/clustering',
    { points, clusters, iterations, seed },
    [JSON.stringify(points), clusters, iterations, seed],
  )

  useEffect(() => {
    if (!data) return
    setCursor(0)
    setPlaying(true)
  }, [data])

  useEffect(() => {
    if (!data || !playing) return
    if (cursor >= data.history.length - 1) {
      setPlaying(false)
      return
    }
    timerRef.current = window.setTimeout(() => setCursor((value) => value + 1), FRAME_MS)
    return () => window.clearTimeout(timerRef.current)
  }, [data, playing, cursor])

  const draw = useCallback(
    ({ context, xScale, yScale, palette, progress }: PlotContext) => {
      if (!data) return

      const pass = data.history[Math.min(cursor, data.history.length - 1)]
      const colourOf = (index: number) => palette.series[index % palette.series.length]

      pass.labels.forEach((label, index) => {
        const [px, py] = data.points[index]
        const [cx, cy] = pass.centroids[label]
        context.strokeStyle = colourOf(label)
        context.globalAlpha = 0.18
        context.lineWidth = 1
        context.beginPath()
        context.moveTo(xScale(px), yScale(py))
        context.lineTo(xScale(cx), yScale(cy))
        context.stroke()
        context.globalAlpha = 1
      })

      data.points.forEach((point, index) => {
        const label = pass.labels[index]
        context.fillStyle = colourOf(label)
        context.globalAlpha = 0.85
        context.beginPath()
        context.arc(xScale(point[0]), yScale(point[1]), 4.2 * progress, 0, Math.PI * 2)
        context.fill()
        context.globalAlpha = 1
      })

      if (cursor > 0) {
        const previous = data.history[cursor - 1]
        previous.centroids.forEach((centroid, index) => {
          const [cx, cy] = pass.centroids[index]
          context.strokeStyle = colourOf(index)
          context.globalAlpha = 0.5
          context.setLineDash([3, 3])
          context.lineWidth = 1.2
          context.beginPath()
          context.moveTo(xScale(centroid[0]), yScale(centroid[1]))
          context.lineTo(xScale(cx), yScale(cy))
          context.stroke()
          context.setLineDash([])
          context.globalAlpha = 1
        })
      }

      pass.centroids.forEach((centroid, index) => {
        const x = xScale(centroid[0])
        const y = yScale(centroid[1])
        const colour = colourOf(index)

        context.strokeStyle = colour
        context.globalAlpha = 0.25
        context.lineWidth = 1
        context.beginPath()
        context.arc(x, y, 14, 0, Math.PI * 2)
        context.stroke()
        context.globalAlpha = 1

        context.fillStyle = palette.surface
        context.strokeStyle = colour
        context.lineWidth = 2.4
        context.beginPath()
        context.arc(x, y, 7, 0, Math.PI * 2)
        context.fill()
        context.stroke()

        context.strokeStyle = colour
        context.lineWidth = 2
        context.beginPath()
        context.moveTo(x - 4, y)
        context.lineTo(x + 4, y)
        context.moveTo(x, y - 4)
        context.lineTo(x, y + 4)
        context.stroke()
      })
    },
    [data, cursor],
  )

  if (points.length < 2) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least two points are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        clustering
      </div>
    )

  const padX = (data.x_max - data.x_min) * 0.12 || 1
  const padY = (data.y_max - data.y_min) * 0.12 || 1
  const pass = data.history[Math.min(cursor, data.history.length - 1)]

  return (
    <Plot2D
      base={{
        xMin: data.x_min - padX,
        xMax: data.x_max + padX,
        yMin: data.y_min - padY,
        yMax: data.y_max + padY,
      }}
      draw={draw}
      hint={`pass ${pass.step} of ${data.passes - 1}   inertia ${pass.inertia.toFixed(3)}`}
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div className="pointer-events-none font-mono text-[10.5px] text-primary">
            k = {data.clusters} &middot; {data.points.length} points
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-accentText">
            silhouette {data.silhouette.toFixed(4)}
          </div>
          <div className="pointer-events-none font-mono text-[9.5px] text-tertiary">
            sizes {data.sizes.join(' / ')}
            {data.converged ? ' · converged' : ''}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <button
              onClick={() => {
                if (cursor >= data.history.length - 1) setCursor(0)
                setPlaying(!playing)
              }}
              className="rounded-full bg-accentSoft px-2.5 py-0.5 text-[10px] font-medium text-accentText transition-opacity hover:opacity-80"
            >
              {playing ? 'pause' : cursor >= data.history.length - 1 ? 'replay' : 'play'}
            </button>
            <input
              type="range"
              min={0}
              max={data.history.length - 1}
              value={cursor}
              onChange={(event) => {
                setPlaying(false)
                setCursor(Number(event.target.value))
              }}
              className="h-1 w-20 accent-accentText"
            />
          </div>
        </div>
      }
    />
  )
}
