import { useEffect, useMemo, useRef, useState } from 'react'
import PanelError from '@/components/PanelError'
import SvgBoard from '@/render/SvgBoard'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { LruCacheResponse } from '@/types/api'

const SLOT_W = 54
const SLOT_H = 44
const GAP = 10
const LEFT = 76
const TOP = 54
const TAPE_H = 26
const FRAME_MS = 760

export default function LruCache({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const capacity = (panel.params.capacity as number) ?? 3
  const accesses = (panel.params.accesses as string[]) ?? []

  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(true)
  const timerRef = useRef(0)

  const { data, error, retry } = useFetch<LruCacheResponse>(
    '/visualizations/lru-cache',
    { capacity, accesses },
    [capacity, JSON.stringify(accesses)],
  )

  useEffect(() => {
    if (!data) return
    setCursor(0)
    setPlaying(true)
  }, [data])

  useEffect(() => {
    if (!data || !playing) return
    if (cursor >= data.steps.length - 1) {
      setPlaying(false)
      return
    }
    timerRef.current = window.setTimeout(() => setCursor((value) => value + 1), FRAME_MS)
    return () => window.clearTimeout(timerRef.current)
  }, [data, playing, cursor])

  const layout = useMemo(() => {
    if (!data) return null
    const tapeWidth = data.accesses.length * 26
    const cacheWidth = data.capacity * (SLOT_W + GAP) - GAP
    return {
      width: Math.max(LEFT + cacheWidth + 150, LEFT + tapeWidth + 60),
      height: TOP + SLOT_H + 76,
      tapeWidth,
    }
  }, [data])

  if (accesses.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No accesses given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data || !layout)
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        replaying
      </div>
    )

  const step = data.steps[Math.min(cursor, data.steps.length - 1)]
  const seenHits = data.steps.slice(0, cursor + 1).filter((entry) => entry.hit).length

  return (
    <SvgBoard
      width={layout.width}
      height={layout.height}
      stagger={0}
      hint={
        step.hit
          ? `read ${step.key} — hit, moved to the front`
          : step.evicted
            ? `read ${step.key} — miss, evicted ${step.evicted} from the back`
            : `read ${step.key} — miss, inserted at the front`
      }
      overlay={
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div className="pointer-events-none font-mono text-[11px] text-primary">
            capacity {data.capacity}
          </div>
          <div className="pointer-events-none font-mono text-[10px] text-tertiary">
            {seenHits} hit{seenHits === 1 ? '' : 's'} / {cursor + 1} read
            {cursor === 0 ? '' : 's'} so far
          </div>
          <div className="pointer-events-none font-mono text-[9.5px] text-accentText">
            final hit rate {(data.hit_rate * 100).toFixed(1)}% &middot; {data.evictions}{' '}
            eviction{data.evictions === 1 ? '' : 's'}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <button
              onClick={() => {
                if (cursor >= data.steps.length - 1) setCursor(0)
                setPlaying(!playing)
              }}
              className="rounded-full bg-accentSoft px-2.5 py-0.5 text-[10px] font-medium text-accentText transition-opacity hover:opacity-80"
            >
              {playing ? 'pause' : cursor >= data.steps.length - 1 ? 'replay' : 'play'}
            </button>
            <input
              type="range"
              min={0}
              max={data.steps.length - 1}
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
    >
      <g key="tape">
        <text
          x={LEFT - 12}
          y={20}
          textAnchor="end"
          dominantBaseline="central"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          reads
        </text>
        {data.accesses.map((key, index) => {
          const done = index < cursor
          const now = index === cursor
          const entry = data.steps[index]

          return (
            <g
              key={index}
              onMouseEnter={() => {
                setPlaying(false)
                setCursor(index)
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={LEFT + index * 26}
                y={20 - TAPE_H / 2}
                width={22}
                height={TAPE_H}
                rx="5"
                fill={
                  now
                    ? palette.accent
                    : done
                      ? entry.hit
                        ? palette.series[2]
                        : palette.chipFill
                      : palette.nodeFill
                }
                fillOpacity={now ? 1 : done && entry.hit ? 0.55 : 1}
                stroke={now ? palette.accent : palette.nodeStroke}
                strokeWidth={now ? 2 : 1}
              />
              <text
                x={LEFT + index * 26 + 11}
                y={20}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fill={now ? '#FFFFFF' : palette.ink}
              >
                {key}
              </text>
            </g>
          )
        })}
      </g>

      <g key="labels">
        <text
          x={LEFT - 12}
          y={TOP + SLOT_H / 2}
          textAnchor="end"
          dominantBaseline="central"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
        >
          cache
        </text>
        <text
          x={LEFT}
          y={TOP - 10}
          fontSize="8.5"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
          letterSpacing="0.6"
        >
          most recent
        </text>
        <text
          x={LEFT + data.capacity * (SLOT_W + GAP) - GAP}
          y={TOP - 10}
          textAnchor="end"
          fontSize="8.5"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.faint}
          letterSpacing="0.6"
        >
          next to go
        </text>
      </g>

      <g key="slots">
        {Array.from({ length: data.capacity }).map((_, slot) => {
          const key = step.cache[slot]
          const fresh = slot === 0 && key === step.key

          return (
            <g key={slot}>
              <rect
                x={LEFT + slot * (SLOT_W + GAP)}
                y={TOP}
                width={SLOT_W}
                height={SLOT_H}
                rx="8"
                fill={key === undefined ? 'transparent' : palette.nodeFill}
                stroke={
                  fresh
                    ? palette.accent
                    : key === undefined
                      ? palette.edgeIdle
                      : palette.nodeStroke
                }
                strokeWidth={fresh ? 2.2 : 1.2}
                strokeDasharray={key === undefined ? '4 4' : undefined}
              />
              {key !== undefined && (
                <text
                  x={LEFT + slot * (SLOT_W + GAP) + SLOT_W / 2}
                  y={TOP + SLOT_H / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="15"
                  fontFamily="JetBrains Mono, monospace"
                  fill={fresh ? palette.accent : palette.ink}
                >
                  {key}
                </text>
              )}
            </g>
          )
        })}
      </g>

      {step.evicted && (
        <g key="evicted">
          <rect
            x={LEFT + data.capacity * (SLOT_W + GAP) + 12}
            y={TOP}
            width={SLOT_W}
            height={SLOT_H}
            rx="8"
            fill={palette.nodeFill}
            stroke={palette.series[0]}
            strokeWidth="1.6"
            strokeDasharray="5 3"
            opacity="0.75"
          />
          <text
            x={LEFT + data.capacity * (SLOT_W + GAP) + 12 + SLOT_W / 2}
            y={TOP + SLOT_H / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="15"
            fontFamily="JetBrains Mono, monospace"
            fill={palette.series[0]}
            opacity="0.8"
          >
            {step.evicted}
          </text>
          <text
            x={LEFT + data.capacity * (SLOT_W + GAP) + 12 + SLOT_W / 2}
            y={TOP + SLOT_H + 13}
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="JetBrains Mono, monospace"
            fill={palette.series[0]}
          >
            evicted
          </text>
        </g>
      )}
    </SvgBoard>
  )
}
