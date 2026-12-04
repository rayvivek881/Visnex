import { useState } from 'react'
import PanelError from '@/components/PanelError'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { SortStepsResponse } from '@/types/api'
import PlaybackBar from './PlaybackBar'
import { usePlayback } from './usePlayback'

const ALGORITHMS = ['bubble', 'selection', 'insertion', 'merge', 'quick']

export default function SortingSteps({ panel }: ScreenProps) {
  const values = (panel.params.values as number[]) ?? []
  const [algorithm, setAlgorithm] = useState(
    (panel.params.algorithm as string) ?? 'bubble',
  )

  const { data, error, retry } = useFetch<SortStepsResponse>(
    '/visualizations/sorting',
    { values, algorithm },
    [JSON.stringify(values), algorithm],
  )

  const total = data?.frames.length ?? 0
  const { frame, setFrame, playing, setPlaying } = usePlayback(total, 260)

  if (values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No array given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        tracing
      </div>
    )
  }

  const current = data.frames[Math.min(frame, total - 1)]
  const maximum = Math.max(...values.map(Math.abs), 1)

  return (
    <div className="relative flex h-full flex-col">
      <div className="absolute right-3 top-3 z-10 flex flex-col items-end gap-1.5">
        <div className="pointer-events-none font-mono text-[10px] text-tertiary">
          {data.comparisons} comparisons &middot; {data.swaps} writes
        </div>
        <div className="flex flex-wrap justify-end gap-1">
          {ALGORITHMS.map((option) => (
            <button
              key={option}
              onClick={() => setAlgorithm(option)}
              className={
                algorithm === option
                  ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                  : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
              }
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-1 items-end justify-center gap-1 px-6 pb-3 pt-12">
        {current.values.map((value, index) => {
          const settled =
            current.sorted_from !== null && index >= current.sorted_from
          const comparing = current.compare.includes(index)
          const writing = current.highlight.includes(index)

          return (
            <div
              key={index}
              className="flex min-w-[14px] flex-1 flex-col items-center justify-end gap-1"
              style={{ maxWidth: 52 }}
            >
              <span className="font-mono text-[9.5px] text-tertiary">{value}</span>
              <div
                className="w-full rounded-t-md transition-all duration-200"
                style={{
                  height: `${(Math.abs(value) / maximum) * 100}%`,
                  background: writing
                    ? 'rgb(var(--accent))'
                    : comparing
                      ? 'rgb(var(--accent) / 0.55)'
                      : settled
                        ? 'rgb(var(--text-tertiary) / 0.45)'
                        : 'rgb(var(--border-strong))',
                  transform: writing ? 'translateY(-4px)' : 'none',
                }}
              />
            </div>
          )
        })}
      </div>

      <div className="pb-4">
        <PlaybackBar
          frame={frame}
          total={total}
          playing={playing}
          note={current.note}
          onToggle={() => setPlaying(!playing)}
          onScrub={(value) => {
            setPlaying(false)
            setFrame(value)
          }}
        />
      </div>
    </div>
  )
}
