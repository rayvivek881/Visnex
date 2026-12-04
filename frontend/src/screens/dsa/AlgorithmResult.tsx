import { useEffect, useState } from 'react'
import { ScreenProps } from '@/registry/screenRegistry'

interface Step {
  values: (number | string)[]
  highlight?: number[]
  compare?: number[]
  note?: string
}

export default function AlgorithmResult({ panel }: ScreenProps) {
  const steps = (panel.params.steps as Step[]) ?? []
  const values = (panel.params.values as (number | string)[]) ?? []
  const highlight = (panel.params.highlight as number[]) ?? []
  const title = (panel.params.result_label as string | null) ?? null

  const [frame, setFrame] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!playing || steps.length === 0) return
    const timer = window.setInterval(() => {
      setFrame((current) => {
        if (current + 1 >= steps.length) {
          setPlaying(false)
          return current
        }
        return current + 1
      })
    }, 700)

    return () => window.clearInterval(timer)
  }, [playing, steps.length])

  const current: Step =
    steps.length > 0 ? steps[frame] : { values, highlight, compare: [] }

  if (current.values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No values given
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-6">
      {title && <div className="text-[12.5px] font-medium text-primary">{title}</div>}

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {current.values.map((value, index) => {
          const lit = current.highlight?.includes(index)
          const comparing = current.compare?.includes(index)

          return (
            <div key={index} className="flex flex-col items-center gap-1">
              <span
                className={
                  lit
                    ? 'flex h-11 min-w-[42px] items-center justify-center rounded-lg bg-accent px-2 font-mono text-[14px] text-white transition-all'
                    : comparing
                      ? 'flex h-11 min-w-[42px] items-center justify-center rounded-lg border-2 border-accent bg-surface px-2 font-mono text-[14px] text-primary transition-all'
                      : 'flex h-11 min-w-[42px] items-center justify-center rounded-lg border border-line bg-surface px-2 font-mono text-[14px] text-secondary transition-all'
                }
              >
                {value}
              </span>
              <span className="font-mono text-[9px] text-tertiary">{index}</span>
            </div>
          )
        })}
      </div>

      {current.note && <div className="text-[12px] text-secondary">{current.note}</div>}

      {steps.length > 1 && (
        <div className="flex w-full max-w-[440px] items-center gap-3">
          <button
            onClick={() => setPlaying(!playing)}
            className="rounded-lg border border-line px-2.5 py-1 font-mono text-[10.5px] text-primary transition-colors hover:border-strong"
          >
            {playing ? 'pause' : 'play'}
          </button>
          <input
            type="range"
            min={0}
            max={steps.length - 1}
            value={frame}
            onChange={(event) => {
              setPlaying(false)
              setFrame(Number(event.target.value))
            }}
            className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-line accent-accent"
          />
          <span className="font-mono text-[10px] text-tertiary">
            {frame + 1}/{steps.length}
          </span>
        </div>
      )}
    </div>
  )
}
