import { useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 560
const HEIGHT = 400

interface Shape {
  kind: string
  points?: Array<[number, number]>
  centre?: [number, number]
  radius?: number
  label?: string
}

function polygonArea(points: Array<[number, number]>): number {
  let total = 0
  for (let i = 0; i < points.length; i += 1) {
    const [x1, y1] = points[i]
    const [x2, y2] = points[(i + 1) % points.length]
    total += x1 * y2 - x2 * y1
  }
  return Math.abs(total) / 2
}

function perimeter(points: Array<[number, number]>): number {
  let total = 0
  for (let i = 0; i < points.length; i += 1) {
    const [x1, y1] = points[i]
    const [x2, y2] = points[(i + 1) % points.length]
    total += Math.hypot(x2 - x1, y2 - y1)
  }
  return total
}

export default function Geometry({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const shapes = (panel.params.shapes as Shape[]) ?? []

  const all: Array<[number, number]> = shapes.flatMap((shape) =>
    shape.points ?? (shape.centre ? [shape.centre] : []),
  )
  if (all.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No shapes given
      </div>
    )
  }

  const maxRadius = Math.max(0, ...shapes.map((shape) => shape.radius ?? 0))
  const xs = all.map(([x]) => x)
  const ys = all.map(([, y]) => y)
  const minX = Math.min(...xs) - maxRadius
  const maxX = Math.max(...xs) + maxRadius
  const minY = Math.min(...ys) - maxRadius
  const maxY = Math.max(...ys) + maxRadius
  const spanX = maxX - minX || 1
  const spanY = maxY - minY || 1
  const scale = Math.min((WIDTH - 90) / spanX, (HEIGHT - 90) / spanY)

  const px = (x: number) => 45 + (x - minX) * scale
  const py = (y: number) => HEIGHT - 45 - (y - minY) * scale

  const active = hovered !== null ? shapes[hovered] : null

  return (
    <SvgBoard
      width={WIDTH}
      height={HEIGHT}
      hint="hover a shape for its measurements"
      overlay={
        active ? (
          <div className="pointer-events-none absolute right-3 top-3 text-right">
            <div className="font-mono text-[11px] text-primary">
              {active.label ?? active.kind}
            </div>
            {active.points && (
              <>
                <div className="font-mono text-[10.5px] text-accentText">
                  area {polygonArea(active.points).toFixed(3)}
                </div>
                <div className="font-mono text-[10px] text-tertiary">
                  perimeter {perimeter(active.points).toFixed(3)}
                </div>
              </>
            )}
            {active.radius !== undefined && (
              <>
                <div className="font-mono text-[10.5px] text-accentText">
                  area {(Math.PI * active.radius ** 2).toFixed(3)}
                </div>
                <div className="font-mono text-[10px] text-tertiary">
                  circumference {(2 * Math.PI * active.radius).toFixed(3)}
                </div>
              </>
            )}
          </div>
        ) : undefined
      }
    >
      {shapes.map((shape, index) => {
        const lit = hovered === index
        const colour = palette.series[index % palette.series.length]

        if (shape.radius !== undefined && shape.centre) {
          return (
            <circle
              key={index}
              cx={px(shape.centre[0])}
              cy={py(shape.centre[1])}
              r={shape.radius * scale}
              fill={colour}
              fillOpacity={lit ? 0.3 : 0.14}
              stroke={colour}
              strokeWidth={lit ? 2.4 : 1.6}
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            />
          )
        }

        if (!shape.points) return null

        return (
          <g key={index}>
            <polygon
              points={shape.points.map(([x, y]) => `${px(x)},${py(y)}`).join(' ')}
              fill={colour}
              fillOpacity={lit ? 0.3 : 0.14}
              stroke={colour}
              strokeWidth={lit ? 2.4 : 1.6}
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            />
            {shape.points.map(([x, y], pointIndex) => (
              <circle key={pointIndex} cx={px(x)} cy={py(y)} r={3.4} fill={colour} />
            ))}
          </g>
        )
      })}
    </SvgBoard>
  )
}
