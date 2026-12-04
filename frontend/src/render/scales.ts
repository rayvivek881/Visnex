export interface Scale {
  (value: number): number
  invert: (pixel: number) => number
}

export function linearScale(
  domainMin: number,
  domainMax: number,
  rangeMin: number,
  rangeMax: number,
): Scale {
  const domainSpan = domainMax - domainMin || 1
  const rangeSpan = rangeMax - rangeMin

  const scale = ((value: number) =>
    rangeMin + ((value - domainMin) / domainSpan) * rangeSpan) as Scale

  scale.invert = (pixel: number) =>
    domainMin + ((pixel - rangeMin) / rangeSpan) * domainSpan

  return scale
}

export function niceTicks(min: number, max: number, count: number): number[] {
  const span = max - min
  if (span <= 0) return [min]

  const rawStep = span / count
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)))
  const normalised = rawStep / magnitude

  let step = magnitude
  if (normalised >= 5) step = magnitude * 5
  else if (normalised >= 2) step = magnitude * 2

  const ticks: number[] = []
  const start = Math.ceil(min / step) * step

  for (let value = start; value <= max + step * 0.001; value += step) {
    ticks.push(Math.abs(value) < step * 0.001 ? 0 : value)
  }

  return ticks
}

export function formatTick(value: number): string {
  if (Number.isInteger(value)) return String(value)
  if (Math.abs(value) < 0.001 || Math.abs(value) >= 10000) {
    return value.toExponential(1)
  }
  return value.toFixed(2).replace(/\.?0+$/, '')
}
