import { useState } from 'react'
import { ScreenProps } from '@/registry/screenRegistry'
import PlaybackBar from './PlaybackBar'
import { usePlayback } from './usePlayback'

interface Operation {
  action: string
  value?: number | string
  note?: string
}

export default function StackQueue({ panel }: ScreenProps) {
  const initial = (panel.params.values as (number | string)[]) ?? []
  const operations = (panel.params.operations as Operation[]) ?? []
  const [kind, setKind] = useState((panel.params.kind as string) ?? 'stack')

  const total = operations.length + 1
  const { frame, setFrame, playing, setPlaying } = usePlayback(total, 700)

  const contents: (number | string)[] = [...initial]
  let lastNote = 'start'

  for (let i = 0; i < Math.min(frame, operations.length); i += 1) {
    const operation = operations[i]
    const action = operation.action.toLowerCase()

    if (action === 'push' || action === 'enqueue') {
      if (operation.value !== undefined) contents.push(operation.value)
    } else if (action === 'pop') {
      if (kind === 'stack') contents.pop()
      else contents.shift()
    } else if (action === 'dequeue') {
      contents.shift()
    }

    lastNote = operation.note ?? `${operation.action} ${operation.value ?? ''}`.trim()
  }

  const isStack = kind === 'stack'

  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-5 px-6">
      <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
        <div className="pointer-events-none font-mono text-[10px] text-tertiary">
          {contents.length} item{contents.length === 1 ? '' : 's'}
        </div>
        <div className="flex gap-1">
          {['stack', 'queue'].map((option) => (
            <button
              key={option}
              onClick={() => setKind(option)}
              className={
                kind === option
                  ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                  : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
              }
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {contents.length === 0 ? (
        <div className="font-mono text-[11px] text-tertiary">empty</div>
      ) : isStack ? (
        <div className="flex flex-col-reverse items-center gap-1.5">
          {contents.map((value, index) => (
            <div
              key={`${value}-${index}`}
              className="animate-popIn flex h-10 w-28 items-center justify-center rounded-lg border border-line bg-surface font-mono text-[13px] text-primary"
              style={{
                background:
                  index === contents.length - 1 ? 'rgb(var(--accent))' : undefined,
                color: index === contents.length - 1 ? '#FFFFFF' : undefined,
              }}
            >
              {value}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          {contents.map((value, index) => (
            <div
              key={`${value}-${index}`}
              className="animate-popIn flex h-11 min-w-[48px] items-center justify-center rounded-lg border border-line bg-surface px-2 font-mono text-[13px] text-primary"
              style={{
                background: index === 0 ? 'rgb(var(--accent))' : undefined,
                color: index === 0 ? '#FFFFFF' : undefined,
              }}
            >
              {value}
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-6 font-mono text-[10px] text-tertiary">
        <span>{isStack ? 'push and pop at the top' : 'enqueue at the back, dequeue at the front'}</span>
      </div>

      {operations.length > 0 && (
        <PlaybackBar
          frame={frame}
          total={total}
          playing={playing}
          note={lastNote}
          onToggle={() => setPlaying(!playing)}
          onScrub={(value) => {
            setPlaying(false)
            setFrame(value)
          }}
        />
      )}
    </div>
  )
}
