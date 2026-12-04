import PanelError from '@/components/PanelError'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { BinarySearchResponse } from '@/types/api'
import PlaybackBar from './PlaybackBar'
import { usePlayback } from './usePlayback'

export default function BinarySearch({ panel }: ScreenProps) {
  const values = (panel.params.values as number[]) ?? []
  const target = (panel.params.target as number) ?? 0

  const { data, error, retry } = useFetch<BinarySearchResponse>(
    '/visualizations/binary-search',
    { values, target },
    [JSON.stringify(values), target],
  )

  const total = data?.frames.length ?? 0
  const { frame, setFrame, playing, setPlaying } = usePlayback(total, 800)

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
        searching
      </div>
    )
  }

  const current = data.frames[Math.min(frame, total - 1)]

  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-6 px-6">
      <div className="absolute right-3 top-3 text-right">
        <div className="font-mono text-[11px] text-primary">target {target}</div>
        <div className="font-mono text-[10px] text-tertiary">
          {data.found_at === null
            ? 'not found'
            : `found at index ${data.found_at}`}{' '}
          &middot; {data.comparisons} comparisons
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {data.values.map((value, index) => {
          const inRange = current && index >= current.low && index <= current.high
          const isMid = current && index === current.mid
          const isFound = data.found_at === index && frame === total - 1

          return (
            <div key={index} className="flex flex-col items-center gap-1">
              <span className="h-3 font-mono text-[9px] text-accentText">
                {current && index === current.low ? 'lo' : ''}
                {current && index === current.high ? 'hi' : ''}
              </span>
              <span
                className="flex h-11 min-w-[42px] items-center justify-center rounded-lg px-2 font-mono text-[14px] transition-all duration-200"
                style={{
                  background: isFound
                    ? 'rgb(var(--accent))'
                    : isMid
                      ? 'rgb(var(--accent) / 0.7)'
                      : inRange
                        ? 'rgb(var(--bg-raised))'
                        : 'transparent',
                  color: isMid || isFound ? '#FFFFFF' : inRange ? 'rgb(var(--text-primary))' : 'rgb(var(--text-tertiary))',
                  opacity: inRange ? 1 : 0.35,
                  transform: isMid ? 'translateY(-3px)' : 'none',
                  border: inRange ? '1px solid rgb(var(--border-default))' : '1px solid transparent',
                }}
              >
                {value}
              </span>
              <span className="font-mono text-[9px] text-tertiary">{index}</span>
            </div>
          )
        })}
      </div>

      <PlaybackBar
        frame={frame}
        total={total}
        playing={playing}
        note={current?.note}
        onToggle={() => setPlaying(!playing)}
        onScrub={(value) => {
          setPlaying(false)
          setFrame(value)
        }}
      />
    </div>
  )
}
