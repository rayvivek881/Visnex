import { useState } from 'react'
import { ScreenProps } from '@/registry/screenRegistry'

export default function Bitmask({ panel }: ScreenProps) {
  const initial = (panel.params.value as number) ?? 0
  const bits = (panel.params.bits as number) ?? 8
  const labels = (panel.params.labels as string[]) ?? []

  const [value, setValue] = useState(initial)

  function toggle(position: number) {
    setValue((current) => current ^ (1 << position))
  }

  const positions = Array.from({ length: bits }, (_, index) => bits - 1 - index)
  const setCount = positions.filter((position) => (value >> position) & 1).length

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-6">
      <div className="flex flex-wrap items-end justify-center gap-1.5">
        {positions.map((position) => {
          const on = ((value >> position) & 1) === 1
          return (
            <button
              key={position}
              onClick={() => toggle(position)}
              className="group flex flex-col items-center gap-1"
            >
              <span className="font-mono text-[9px] text-tertiary">
                {labels[position] ?? position}
              </span>
              <span
                className={
                  on
                    ? 'flex h-11 w-9 items-center justify-center rounded-lg bg-accent font-mono text-[15px] text-white transition-transform group-hover:-translate-y-0.5'
                    : 'flex h-11 w-9 items-center justify-center rounded-lg border border-line bg-surface font-mono text-[15px] text-tertiary transition-transform group-hover:-translate-y-0.5 group-hover:border-strong'
                }
              >
                {on ? 1 : 0}
              </span>
              <span className="font-mono text-[8.5px] text-tertiary">
                {position === 0 ? '1' : `2^${position}`}
              </span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 font-mono text-[12px]">
        <span className="text-primary">
          dec <span className="text-accentText">{value}</span>
        </span>
        <span className="text-primary">
          hex <span className="text-accentText">0x{value.toString(16).toUpperCase()}</span>
        </span>
        <span className="text-primary">
          bin <span className="text-accentText">{value.toString(2).padStart(bits, '0')}</span>
        </span>
        <span className="text-primary">
          popcount <span className="text-accentText">{setCount}</span>
        </span>
      </div>

      <div className="font-mono text-[10px] text-tertiary">click a bit to flip it</div>
    </div>
  )
}
