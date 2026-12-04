export interface ChartPalette {
  grid: string
  axis: string
  label: string
  ink: string
  faint: string
  surface: string
  accent: string
  series: string[]
  shade: string
  edgeIdle: string
  nodeFill: string
  nodeStroke: string
  chipFill: string
  chipStroke: string
}

export const LIGHT_CHART: ChartPalette = {
  grid: '#E8E5DC',
  axis: '#C2BEB2',
  label: '#8B8980',
  ink: '#262624',
  faint: '#8B8980',
  surface: '#FFFFFF',
  accent: '#C96442',
  series: ['#C96442', '#3B6EA5', '#4E8F63', '#8A62A8'],
  shade: 'rgba(201, 100, 66, 0.16)',
  edgeIdle: '#DBD7CC',
  nodeFill: '#FFFFFF',
  nodeStroke: '#CDC9BE',
  chipFill: '#FFFFFF',
  chipStroke: '#ECE9E1',
}

export const DARK_CHART: ChartPalette = {
  grid: '#3A3A37',
  axis: '#55554F',
  label: '#86837C',
  ink: '#F2F0EB',
  faint: '#86837C',
  surface: '#262624',
  accent: '#D97757',
  series: ['#D97757', '#6FA3D6', '#6FBF8A', '#B98FD1'],
  shade: 'rgba(217, 119, 87, 0.22)',
  edgeIdle: '#4A4A46',
  nodeFill: '#303030',
  nodeStroke: '#55554F',
  chipFill: '#262624',
  chipStroke: '#44443F',
}

export function chartPalette(dark: boolean): ChartPalette {
  return dark ? DARK_CHART : LIGHT_CHART
}
