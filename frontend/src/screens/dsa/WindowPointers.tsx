import { useEffect, useState } from 'react'
import { ScreenProps } from '@/registry/screenRegistry'

interface Step {
  left: number
  right: number
  note?: string
}

export default function WindowPointers({ panel }: ScreenProps) {
  const values = (panel.params.values as number[]) ?? []
  const steps = (panel.params.steps as Step[]) ?? []
  const fps = Number(import.meta.env.VITE_FRAME_PLAYBACK_FPS ?? 2)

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
    }, 1000 / Math.max(fps / 8, 0.5))

    return () => window.clearInterval(timer)
  }, [playing, steps.length, fps])

  const current = steps[frame] ?? { left: 0, right: Math.max(values.length - 1, 0) }
  const windowValues = values.slice(current.left, current.right + 1)
  const sum = windowValues.reduce((total, value) => total + value, 0)

  if (values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No array given
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-6">
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {values.map((value, index) => {
          const inside = index >= current.left && index <= current.right
          const isLeft = index === current.left
          const isRight = index === current.right

          return (
            <div key={index} className="flex flex-col items-center gap-1">
              <span className="font-mono text-[9px] text-tertiary">{index}</span>
              <span
                className={
                  inside
                    ? 'flex h-11 min-w-[40px] items-center justify-center rounded-lg bg-accent px-2 font-mono text-[14px] text-white transition-all'
                    : 'flex h-11 min-w-[40px] items-center justify-center rounded-lg border border-line bg-surface px-2 font-mono text-[14px] text-tertiary transition-all'
                }
              >
                {value}
              </span>
              <span className="h-3 font-mono text-[9px] text-accentText">
                {isLeft && isRight ? 'lr' : isLeft ? 'l' : isRight ? 'r' : ''}
              </span>
            </div>
          )
        })}
      </div>

      <div className="flex items-center gap-5 font-mono text-[11.5px]">
        <span className="text-primary">
          window <span className="text-accentText">[{current.left}, {current.right}]</span>
        </span>
        <span className="text-primary">
          size <span className="text-accentText">{windowValues.length}</span>
        </span>
        <span className="text-primary">
          sum <span className="text-accentText">{sum}</span>
        </span>
      </div>

      {current.note && <div className="text-[12px] text-secondary">{current.note}</div>}

      {steps.length > 1 && (
        <div className="flex w-full max-w-[420px] items-center gap-3">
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
