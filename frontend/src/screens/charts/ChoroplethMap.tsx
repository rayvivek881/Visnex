import { useEffect, useMemo, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { mix } from '@/render/contour'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { Atlas, ChoroplethResponse } from '@/types/api'

const ATLASES = ['world', 'india', 'usa']

function normalise(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export default function ChoroplethMap({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const regions = (panel.params.regions as string[]) ?? []
  const values = (panel.params.values as number[]) ?? []
  const requested = (panel.params.atlas as string) ?? 'world'
  const atlasName = ATLASES.includes(requested) ? requested : 'world'
  const scheme = (panel.params.scheme as string) ?? 'quantile'
  const bins = (panel.params.bins as number) ?? 5

  const [atlas, setAtlas] = useState<Atlas | null>(null)
  const [atlasError, setAtlasError] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setAtlas(null)
    setAtlasError(null)

    fetch(`/atlas/${atlasName}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`could not load the ${atlasName} map`)
        return response.json()
      })
      .then((loaded: Atlas) => {
        if (active) setAtlas(loaded)
      })
      .catch((caught: Error) => {
        if (active) setAtlasError(caught.message)
      })

    return () => {
      active = false
    }
  }, [atlasName])

  const { data, error, retry } = useFetch<ChoroplethResponse>(
    '/visualizations/choropleth',
    { regions, values, atlas: atlasName, scheme, bins },
    [JSON.stringify(regions), JSON.stringify(values), atlasName, scheme, bins],
  )

  const matched = useMemo(() => {
    if (!data || !atlas) return null

    const lookup = new Map<string, string>()
    atlas.regions.forEach((region) => {
      lookup.set(region.key, region.key)
      lookup.set(normalise(region.name), region.key)
      region.aliases?.forEach((alias) => lookup.set(normalise(alias), region.key))
    })

    const byKey = new Map<string, { value: number; bin: number; label: string }>()
    const missing: string[] = []

    data.regions.forEach((entry) => {
      const key = lookup.get(normalise(entry.region))
      if (key) byKey.set(key, { value: entry.value, bin: entry.bin, label: entry.region })
      else missing.push(entry.region)
    })

    return { byKey, missing }
  }, [data, atlas])

  const ramp = useMemo(() => {
    const classes = Math.max(1, (data?.breaks.length ?? 2) - 1)
    return Array.from({ length: classes }, (_, index) =>
      mix(palette.series[1], palette.series[0], classes === 1 ? 0.6 : index / (classes - 1)),
    )
  }, [data, palette])

  if (regions.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No regions given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (atlasError) return <PanelError message={atlasError} onRetry={() => setAtlas(null)} />
  if (!data || !atlas || !matched)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        loading the map
      </div>
    )

  const legendHeight = 52
  const hoveredEntry = hovered ? matched.byKey.get(hovered) : null
  const hoveredName = hovered
    ? atlas.regions.find((region) => region.key === hovered)?.name
    : null

  const format = (value: number) =>
    value.toLocaleString(undefined, { maximumFractionDigits: 2 })

  return (
    <SvgBoard
      width={atlas.width}
      height={atlas.height + legendHeight}
      stagger={0}
      hint={
        hoveredName
          ? hoveredEntry
            ? `${hoveredName}: ${format(hoveredEntry.value)}`
            : `${hoveredName}: no data`
          : matched.missing.length
            ? `${matched.byKey.size} regions shaded · not on this map: ${matched.missing.slice(0, 4).join(', ')}${matched.missing.length > 4 ? '…' : ''}`
            : `${matched.byKey.size} regions shaded on the ${atlasName} map`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {format(data.min)} to {format(data.max)}
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            median {format(data.median)} &middot; total {format(data.total)}
          </div>
          <div className="mt-1 font-mono text-[9.5px] text-accentText">
            {data.highest
              .slice(0, 3)
              .map((entry) => `${entry.region} ${format(entry.value)}`)
              .join('  ·  ')}
          </div>
        </div>
      }
    >
      <g key="regions">
        {atlas.regions.map((region) => {
          const entry = matched.byKey.get(region.key)
          const lit = hovered === region.key

          return (
            <path
              key={region.key}
              d={region.d}
              fill={entry ? ramp[Math.min(entry.bin, ramp.length - 1)] : palette.chipFill}
              fillOpacity={entry ? (lit ? 1 : 0.92) : 0.4}
              stroke={lit ? palette.ink : palette.surface}
              strokeWidth={lit ? 1.6 : 0.5}
              strokeLinejoin="round"
              onMouseEnter={() => setHovered(region.key)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: entry ? 'pointer' : 'default' }}
            />
          )
        })}
      </g>

      <g key="legend">
        {ramp.map((colour, index) => (
          <g key={index}>
            <rect
              x={20 + index * 54}
              y={atlas.height + 14}
              width={54}
              height={11}
              fill={colour}
            />
            <text
              x={20 + index * 54}
              y={atlas.height + 37}
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
              fill={palette.faint}
            >
              {format(data.breaks[index])}
            </text>
          </g>
        ))}
        <text
          x={20 + ramp.length * 54}
          y={atlas.height + 37}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          {format(data.breaks[data.breaks.length - 1])}
        </text>
        <text
          x={20 + ramp.length * 54 + 56}
          y={atlas.height + 23}
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          {data.scheme} breaks &middot; {data.bin_counts.join(' / ')} regions per class
        </text>
      </g>
    </SvgBoard>
  )
}
