import { useEffect, useState } from 'react'

export function usePlayback(total: number, intervalMs = 420, autoStart = true) {
  const [frame, setFrame] = useState(0)
  const [playing, setPlaying] = useState(autoStart)

  useEffect(() => {
    setFrame(0)
    setPlaying(autoStart)
  }, [total, autoStart])

  useEffect(() => {
    if (!playing || total === 0) return

    const timer = window.setInterval(() => {
      setFrame((current) => {
        if (current + 1 >= total) {
          setPlaying(false)
          return current
        }
        return current + 1
      })
    }, intervalMs)

    return () => window.clearInterval(timer)
  }, [playing, total, intervalMs])

  return { frame, setFrame, playing, setPlaying }
}
