import { useCallback, useState } from 'react'
import PanelError from '@/components/PanelError'
import { useCanvas } from '@/render/useCanvas'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { DiagnosticsResponse } from '@/types/api'

const OUTER = { left: 44, right: 14, top: 26, bottom: 26 }
const GAP = { x: 46, y: 36 }

type Cell = { title: string; xs: number[]; ys: number[]; xLabel: string; yLabel: string }

export default function RegressionDiagnostics({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const xs = (panel.params.x as number[]) ?? []
  const ys = (panel.params.y as number[]) ?? []
  const [hover, setHover] = useState<number | null>(null)

  const { data, error, retry } = useFetch<DiagnosticsResponse>(
    '/visualizations/diagnostics',
    { x: xs, y: ys },
    [JSON.stringify(xs), JSON.stringify(ys)],
  )

  const draw = useCallback(
    (context: CanvasRenderingContext2D, size: { width: number; height: number }) => {
      if (!data) return

      const cellWidth = (size.width - OUTER.left - OUTER.right - GAP.x) / 2
      const cellHeight = (size.height - OUTER.top - OUTER.bottom - GAP.y) / 2
      if (cellWidth <= 20 || cellHeight <= 20) return

      const cells: Cell[] = [
        {
          title: 'residuals vs fitted',
          xs: data.fitted,
          ys: data.residuals,
          xLabel: 'fitted',
          yLabel: 'residual',
        },
        {
          title: 'normal Q-Q',
          xs: data.theoretical_quantiles,
          ys: data.sample_quantiles,
          xLabel: 'theoretical',
          yLabel: 'standardised',
        },
        {
          title: 'scale-location',
          xs: data.fitted,
          ys: data.root_standardised,
          xLabel: 'fitted',
          yLabel: '√|std resid|',
        },
        {
          title: "leverage vs Cook's D",
          xs: data.leverage,
          ys: data.cooks,
          xLabel: 'leverage',
          yLabel: "Cook's D",
        },
      ]

      const influential = new Set(data.influential)

      cells.forEach((cell, index) => {
        const left = OUTER.left + (index % 2) * (cellWidth + GAP.x)
        const top = OUTER.top + Math.floor(index / 2) * (cellHeight + GAP.y)

        const xLow = Math.min(...cell.xs)
        const xHigh = Math.max(...cell.xs)
        const yLow = Math.min(...cell.ys, 0)
        const yHigh = Math.max(...cell.ys, 0)
        const xPad = (xHigh - xLow) * 0.08 || 1
        const yPad = (yHigh - yLow) * 0.12 || 1

        const xOf = (value: number) =>
          left + ((value - xLow + xPad) / (xHigh - xLow + xPad * 2)) * cellWidth
        const yOf = (value: number) =>
          top + cellHeight - ((value - yLow + yPad) / (yHigh - yLow + yPad * 2)) * cellHeight

        context.strokeStyle = palette.grid
        context.lineWidth = 1
        context.strokeRect(left + 0.5, top + 0.5, cellWidth - 1, cellHeight - 1)

        context.font = '9.5px JetBrains Mono, monospace'
        context.fillStyle = palette.ink
        context.textAlign = 'left'
        context.fillText(cell.title, left + 4, top - 7)

        context.fillStyle = palette.faint
        context.font = '8.5px JetBrains Mono, monospace'
        context.textAlign = 'right'
        context.fillText(cell.xLabel, left + cellWidth, top + cellHeight + 11)
        context.textAlign = 'left'
        context.fillText(cell.yLabel, left, top + cellHeight + 11)

        if (index === 0 || index === 1) {
          context.strokeStyle = palette.axis
          context.setLineDash([3, 3])
          context.beginPath()
          if (index === 0) {
            context.moveTo(left, yOf(0))
            context.lineTo(left + cellWidth, yOf(0))
          } else {
            context.moveTo(xOf(xLow), yOf(xLow))
            context.lineTo(xOf(xHigh), yOf(xHigh))
          }
          context.stroke()
          context.setLineDash([])
        }

        if (index === 3) {
          context.strokeStyle = palette.series[0]
          context.setLineDash([4, 3])
          context.beginPath()
          context.moveTo(left, yOf(data.cooks_threshold))
          context.lineTo(left + cellWidth, yOf(data.cooks_threshold))
          context.stroke()
          context.setLineDash([])
        }

        cell.xs.forEach((value, order) => {
          const point = index === 1 ? data.quantile_order[order] : order
          const bad = influential.has(point)
          const lit = hover === point

          context.fillStyle = lit ? palette.accent : bad ? palette.series[0] : palette.series[1]
          context.globalAlpha = lit || bad ? 1 : 0.7
          context.beginPath()
          context.arc(xOf(value), yOf(cell.ys[order]), lit ? 4.4 : bad ? 3.6 : 2.6, 0, Math.PI * 2)
          context.fill()
          context.globalAlpha = 1
        })
      })
    },
    [data, palette, hover],
  )

  const canvasRef = useCanvas(draw)

  if (xs.length < 3) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        At least three points are needed
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        diagnosing
      </div>
    )

  const normal = data.shapiro_p === null ? null : data.shapiro_p > 0.05
  const independent =
    data.durbin_watson === null ? null : data.durbin_watson > 1.5 && data.durbin_watson < 2.5

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="h-full w-full select-none"
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          const cellWidth = (rect.width - OUTER.left - OUTER.right - GAP.x) / 2
          const cellHeight = (rect.height - OUTER.top - OUTER.bottom - GAP.y) / 2
          const localX = event.clientX - rect.left - OUTER.left
          const localY = event.clientY - rect.top - OUTER.top
          const column = localX > cellWidth + GAP.x / 2 ? 1 : 0
          const row = localY > cellHeight + GAP.y / 2 ? 1 : 0
          const left = column * (cellWidth + GAP.x)
          const top = row * (cellHeight + GAP.y)
          const series = row * 2 + column === 3 ? data.leverage : data.fitted
          const ratio = (localX - left) / cellWidth
          if (ratio < 0 || ratio > 1 || localY - top < 0 || localY - top > cellHeight) {
            setHover(null)
            return
          }
          const low = Math.min(...series)
          const high = Math.max(...series)
          const value = low + ratio * (high - low)
          let best = 0
          series.forEach((entry, index) => {
            if (Math.abs(entry - value) < Math.abs(series[best] - value)) best = index
          })
          setHover(best)
        }}
        onMouseLeave={() => setHover(null)}
      />

      <div className="pointer-events-none absolute right-3 top-1.5 text-right">
        <div className="font-mono text-[10px] text-primary">
          y = {data.slope.toFixed(4)}x {data.intercept < 0 ? '−' : '+'}{' '}
          {Math.abs(data.intercept).toFixed(4)}
        </div>
        <div className="font-mono text-[9.5px] text-accentText">
          r&sup2; {data.r_squared.toFixed(4)} &middot; s {data.residual_std.toFixed(4)}
        </div>
        <div className="font-mono text-[9px] text-tertiary">
          {normal === null ? '' : `residuals ${normal ? 'look normal' : 'are not normal'}`}
          {independent === null ? '' : ` · DW ${data.durbin_watson?.toFixed(2)}`}
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-0.5 left-3 font-mono text-[9px] text-tertiary">
        {hover === null
          ? data.influential.length
            ? `${data.influential.length} influential point${data.influential.length === 1 ? '' : 's'} in red, beyond Cook's D ${data.cooks_threshold.toFixed(3)}`
            : 'no single point is driving the fit'
          : `point ${hover + 1}: x ${data.x[hover].toFixed(3)}  y ${data.y[hover].toFixed(3)}  residual ${data.residuals[hover].toFixed(3)}  Cook's D ${data.cooks[hover].toFixed(4)}`}
      </div>
    </div>
  )
}
