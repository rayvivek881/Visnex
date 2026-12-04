import { useEffect, useState } from 'react'

const DOTS = [0, 1, 2]
const DOT_DELAY_SECONDS = 0.16
const ELAPSED_NOTICE_SECONDS = Number(import.meta.env.VITE_THINKING_NOTICE_SECONDS ?? 6)

export default function ThinkingIndicator() {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const started = Date.now()
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000))
    }, 1000)

    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-[10.5px] text-tertiary">thinking</span>
      <span className="flex items-center gap-1 pb-0.5">
        {DOTS.map((index) => (
          <span
            key={index}
            className="h-1 w-1 animate-dot rounded-full bg-accent"
            style={{ animationDelay: `${index * DOT_DELAY_SECONDS}s` }}
          />
        ))}
      </span>
      {elapsed >= ELAPSED_NOTICE_SECONDS && (
        <span className="font-mono text-[9.5px] text-tertiary">{elapsed}s</span>
      )}
    </div>
  )
}
