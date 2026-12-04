import { ChartPalette } from '@/theme/palette'
import { Scale, formatTick, niceTicks } from './scales'

export interface AxesOptions {
  width: number
  height: number
  padding: { top: number; right: number; bottom: number; left: number }
  xScale: Scale
  yScale: Scale
  xDomain: [number, number]
  yDomain: [number, number]
  palette: ChartPalette
}

export function drawAxes(context: CanvasRenderingContext2D, options: AxesOptions): void {
  const { width, height, padding, xScale, yScale, xDomain, yDomain, palette } = options

  const xTicks = niceTicks(xDomain[0], xDomain[1], 8)
  const yTicks = niceTicks(yDomain[0], yDomain[1], 6)

  context.save()
  context.font = '11px Inter, system-ui, sans-serif'
  context.lineWidth = 1

  context.strokeStyle = palette.grid
  context.beginPath()
  for (const tick of xTicks) {
    const x = Math.round(xScale(tick)) + 0.5
    context.moveTo(x, padding.top)
    context.lineTo(x, height - padding.bottom)
  }
  for (const tick of yTicks) {
    const y = Math.round(yScale(tick)) + 0.5
    context.moveTo(padding.left, y)
    context.lineTo(width - padding.right, y)
  }
  context.stroke()

  context.strokeStyle = palette.axis
  context.beginPath()
  if (yDomain[0] <= 0 && yDomain[1] >= 0) {
    const zeroY = Math.round(yScale(0)) + 0.5
    context.moveTo(padding.left, zeroY)
    context.lineTo(width - padding.right, zeroY)
  }
  if (xDomain[0] <= 0 && xDomain[1] >= 0) {
    const zeroX = Math.round(xScale(0)) + 0.5
    context.moveTo(zeroX, padding.top)
    context.lineTo(zeroX, height - padding.bottom)
  }
  context.stroke()

  context.fillStyle = palette.label
  context.textAlign = 'center'
  context.textBaseline = 'top'
  for (const tick of xTicks) {
    context.fillText(formatTick(tick), xScale(tick), height - padding.bottom + 6)
  }

  context.textAlign = 'right'
  context.textBaseline = 'middle'
  for (const tick of yTicks) {
    context.fillText(formatTick(tick), padding.left - 8, yScale(tick))
  }

  context.restore()
}
