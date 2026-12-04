export type Segment = [number, number, number, number]

export function contourSegments(
  field: (number | null)[][],
  xs: number[],
  ys: number[],
  level: number,
): Segment[] {
  const segments: Segment[] = []
  const rows = field.length
  const columns = field[0]?.length ?? 0

  const at = (row: number, column: number) => field[row][column]

  const cut = (
    valueA: number,
    valueB: number,
    xA: number,
    yA: number,
    xB: number,
    yB: number,
  ): [number, number] => {
    const span = valueB - valueA
    const ratio = Math.abs(span) < 1e-12 ? 0.5 : (level - valueA) / span
    return [xA + ratio * (xB - xA), yA + ratio * (yB - yA)]
  }

  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const bottomLeft = at(row, column)
      const bottomRight = at(row, column + 1)
      const topRight = at(row + 1, column + 1)
      const topLeft = at(row + 1, column)

      if (
        bottomLeft === null ||
        bottomRight === null ||
        topRight === null ||
        topLeft === null
      ) {
        continue
      }

      const x0 = xs[column]
      const x1 = xs[column + 1]
      const y0 = ys[row]
      const y1 = ys[row + 1]

      const code =
        (bottomLeft > level ? 1 : 0) |
        (bottomRight > level ? 2 : 0) |
        (topRight > level ? 4 : 0) |
        (topLeft > level ? 8 : 0)

      if (code === 0 || code === 15) continue

      const bottom = () => cut(bottomLeft, bottomRight, x0, y0, x1, y0)
      const right = () => cut(bottomRight, topRight, x1, y0, x1, y1)
      const top = () => cut(topLeft, topRight, x0, y1, x1, y1)
      const left = () => cut(bottomLeft, topLeft, x0, y0, x0, y1)

      const push = (a: [number, number], b: [number, number]) =>
        segments.push([a[0], a[1], b[0], b[1]])

      switch (code) {
        case 1:
        case 14:
          push(left(), bottom())
          break
        case 2:
        case 13:
          push(bottom(), right())
          break
        case 3:
        case 12:
          push(left(), right())
          break
        case 4:
        case 11:
          push(right(), top())
          break
        case 6:
        case 9:
          push(bottom(), top())
          break
        case 7:
        case 8:
          push(left(), top())
          break
        case 5:
          push(left(), top())
          push(bottom(), right())
          break
        case 10:
          push(left(), bottom())
          push(right(), top())
          break
      }
    }
  }

  return segments
}

export function mix(from: string, to: string, ratio: number): string {
  const read = (value: string) => {
    const hex = value.replace('#', '')
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ]
  }

  const [r1, g1, b1] = read(from)
  const [r2, g2, b2] = read(to)
  const t = Math.min(Math.max(ratio, 0), 1)

  return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`
}

export function rampStops(stops: string[], ratio: number): string {
  const t = Math.min(Math.max(ratio, 0), 1) * (stops.length - 1)
  const index = Math.min(Math.floor(t), stops.length - 2)
  return mix(stops[index], stops[index + 1], t - index)
}

export function decodeRaster(payload: string): Uint8Array {
  const binary = atob(payload)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}
