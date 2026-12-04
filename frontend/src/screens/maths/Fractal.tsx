import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PanelError from '@/components/PanelError'
import { decodeRaster, rampStops } from '@/render/contour'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { FractalResponse } from '@/types/api'

const RESOLUTION = 420
const ZOOM_STEP = 1.35
const MIN_SPAN = 1e-11
const SETTLE_MS = 260

const RAMPS: Record<string, string[]> = {
  ember: ['#0B1026', '#2B3A8F', '#C96442', '#F2B134', '#FFF4DC'],
  ice: ['#05080F', '#123A5E', '#2E8BC0', '#8FD3F4', '#F4FBFF'],
  violet: ['#0A0613', '#3A1C71', '#A8328F', '#F0A7C4', '#FFF0F6'],
}

export default function Fractal({ panel }: ScreenProps) {
  const kind = (panel.params.kind as string) ?? 'mandelbrot'
  const julia = kind === 'julia'

  const [center, setCenter] = useState({
    x: (panel.params.center_x as number) ?? (julia ? 0 : -0.5),
    y: (panel.params.center_y as number) ?? 0,
  })
  const [span, setSpan] = useState((panel.params.span as number) ?? 3)
  const [iterations, setIterations] = useState(
    (panel.params.max_iterations as number) ?? 240,
  )
  const [ramp, setRamp] = useState<keyof typeof RAMPS>('ember')
  const [settled, setSettled] = useState({ center, span, iterations })
  const timerRef = useRef(0)

  useEffect(() => {
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(
      () => setSettled({ center, span, iterations }),
      SETTLE_MS,
    )
    return () => window.clearTimeout(timerRef.current)
  }, [center.x, center.y, span, iterations])

  const { data, error, loading, retry } = useFetch<FractalResponse>(
    '/visualizations/fractal',
    {
      kind,
      center_x: settled.center.x,
      center_y: settled.center.y,
      span: settled.span,
      max_iterations: settled.iterations,
      resolution: RESOLUTION,
      parameter_real: (panel.params.parameter_real as number) ?? -0.70176,
      parameter_imaginary: (panel.params.parameter_imaginary as number) ?? 0.3842,
    },
    [kind, settled.center.x, settled.center.y, settled.span, settled.iterations],
  )

  const image = useMemo(() => {
    if (!data) return null

    const bytes = decodeRaster(data.escape)
    const size = data.resolution
    const pixels = new Uint8ClampedArray(size * size * 4)
    const stops = RAMPS[ramp]
    const lookup: number[][] = []

    for (let value = 0; value < 256; value += 1) {
      const colour = rampStops(stops, (value - 1) / 254)
      const parts = colour.slice(4, -1).split(',')
      lookup.push([Number(parts[0]), Number(parts[1]), Number(parts[2])])
    }

    const interior = stops[0].replace('#', '')
    const interiorRgb = [
      parseInt(interior.slice(0, 2), 16),
      parseInt(interior.slice(2, 4), 16),
      parseInt(interior.slice(4, 6), 16),
    ]

    for (let index = 0; index < bytes.length; index += 1) {
      const value = bytes[index]
      const colour = value === 0 ? interiorRgb : lookup[value]
      const offset = index * 4
      pixels[offset] = colour[0]
      pixels[offset + 1] = colour[1]
      pixels[offset + 2] = colour[2]
      pixels[offset + 3] = 255
    }

    return new ImageData(pixels, size, size)
  }, [data, ramp])

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      context.fillStyle = RAMPS[ramp][0]
      context.fillRect(0, 0, size.width, size.height)
      if (!image) return

      const side = Math.min(size.width, size.height)
      const left = (size.width - side) / 2
      const top = (size.height - side) / 2

      const buffer = document.createElement('canvas')
      buffer.width = image.width
      buffer.height = image.height
      buffer.getContext('2d')?.putImageData(image, 0, 0)

      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(buffer, left, top, side, side)

      context.strokeStyle = 'rgba(255,255,255,0.10)'
      context.lineWidth = 1
      context.strokeRect(left + 0.5, top + 0.5, side - 1, side - 1)
    },
    [image, ramp],
  )

  const canvasRef = useCanvas(draw)

  const zoom = (factor: number, originX?: number, originY?: number) => {
    const next = Math.max(MIN_SPAN, span * factor)
    if (originX !== undefined && originY !== undefined) {
      setCenter({
        x: originX + (center.x - originX) * (next / span),
        y: originY + (center.y - originY) * (next / span),
      })
    }
    setSpan(next)
  }

  const pointAt = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const side = Math.min(rect.width, rect.height)
    const left = (rect.width - side) / 2
    const top = (rect.height - side) / 2
    const u = (event.clientX - rect.left - left) / side
    const v = (event.clientY - rect.top - top) / side
    if (u < 0 || u > 1 || v < 0 || v > 1) return null
    return {
      x: center.x + (u - 0.5) * span,
      y: center.y - (v - 0.5) * span,
    }
  }

  if (error) return <PanelError message={error} onRetry={retry} />

  const magnification = 3 / span

  return (
    <div className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-crosshair select-none"
        onWheel={(event) => {
          event.preventDefault()
          const point = pointAt(event as unknown as React.MouseEvent<HTMLCanvasElement>)
          zoom(event.deltaY > 0 ? ZOOM_STEP : 1 / ZOOM_STEP, point?.x, point?.y)
        }}
        onClick={(event) => {
          if (event.detail > 1) return
          const point = pointAt(event)
          if (point) setCenter(point)
        }}
      />

      <div className="pointer-events-none absolute left-3 top-3 font-mono text-[10px] leading-relaxed text-white/70 mix-blend-difference">
        <div className="text-[11px] text-white/90">{julia ? 'Julia set' : 'Mandelbrot set'}</div>
        <div>
          {magnification >= 1000
            ? `${magnification.toExponential(1)}×`
            : `${magnification.toFixed(1)}×`}{' '}
          zoom
        </div>
        <div>
          {center.x.toFixed(Math.min(12, Math.max(3, Math.round(-Math.log10(span)) + 3)))}
          {center.y >= 0 ? ' + ' : ' − '}
          {Math.abs(center.y).toFixed(
            Math.min(12, Math.max(3, Math.round(-Math.log10(span)) + 3)),
          )}
          i
        </div>
        <div>{settled.iterations} iterations</div>
        {data && <div>{(data.interior_fraction * 100).toFixed(1)}% inside</div>}
      </div>

      <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
        <div className="flex gap-1">
          {(Object.keys(RAMPS) as (keyof typeof RAMPS)[]).map((name) => (
            <button
              key={name}
              onClick={() => setRamp(name)}
              className="h-5 w-5 rounded-full border transition-transform hover:scale-110"
              style={{
                background: `linear-gradient(135deg, ${RAMPS[name][1]}, ${RAMPS[name][2]}, ${RAMPS[name][4]})`,
                borderColor: ramp === name ? '#FFFFFF' : 'rgba(255,255,255,0.25)',
              }}
            />
          ))}
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => zoom(1 / ZOOM_STEP, center.x, center.y)}
            className="rounded-md bg-black/45 px-2 py-0.5 font-mono text-[11px] text-white/80 backdrop-blur transition-colors hover:text-white"
          >
            +
          </button>
          <button
            onClick={() => zoom(ZOOM_STEP, center.x, center.y)}
            className="rounded-md bg-black/45 px-2 py-0.5 font-mono text-[11px] text-white/80 backdrop-blur transition-colors hover:text-white"
          >
            &minus;
          </button>
          <button
            onClick={() => {
              setCenter({ x: julia ? 0 : -0.5, y: 0 })
              setSpan(3)
              setIterations(240)
            }}
            className="rounded-md bg-black/45 px-2 py-0.5 font-mono text-[10px] text-white/70 backdrop-blur transition-colors hover:text-white"
          >
            reset
          </button>
        </div>
        <div className="flex items-center gap-1.5 rounded-md bg-black/45 px-2 py-1 backdrop-blur">
          <span className="font-mono text-[9px] text-white/60">iter</span>
          <input
            type="range"
            min={60}
            max={600}
            step={20}
            value={iterations}
            onChange={(event) => setIterations(Number(event.target.value))}
            className="h-1 w-20 accent-white/80"
          />
        </div>
      </div>

      {loading && (
        <div className="pointer-events-none absolute bottom-3 right-3 font-mono text-[10px] text-white/60">
          rendering
        </div>
      )}
      <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-white/45">
        scroll to zoom, click to centre
      </div>
    </div>
  )
}
