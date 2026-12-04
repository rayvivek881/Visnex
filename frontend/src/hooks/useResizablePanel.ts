import { useCallback, useEffect, useRef, useState } from 'react'

const DEFAULT_WIDTH = Number(import.meta.env.VITE_SIDEBAR_DEFAULT_WIDTH ?? 320)
const MIN_WIDTH = Number(import.meta.env.VITE_SIDEBAR_MIN_WIDTH ?? 220)
const MAX_WIDTH = Number(import.meta.env.VITE_SIDEBAR_MAX_WIDTH ?? 760)
const MIN_CANVAS_WIDTH = Number(import.meta.env.VITE_MIN_CANVAS_WIDTH ?? 360)
const SIDEBAR_WIDTH = 248
const STORAGE_KEY = 'visnex.sidebar.width'

function clamp(value: number): number {
  const sidebar =
    window.localStorage.getItem('visnex.sidebar.collapsed') === 'true' ? 0 : SIDEBAR_WIDTH
  const viewportCap = Math.max(MIN_WIDTH, window.innerWidth - MIN_CANVAS_WIDTH - sidebar)
  return Math.min(Math.max(value, MIN_WIDTH), Math.min(MAX_WIDTH, viewportCap))
}

function readStoredWidth(): number {
  const stored = window.localStorage.getItem(STORAGE_KEY)
  const parsed = stored === null ? DEFAULT_WIDTH : Number(stored)
  return clamp(Number.isFinite(parsed) ? parsed : DEFAULT_WIDTH)
}

export function useResizablePanel() {
  const [width, setWidth] = useState(readStoredWidth)
  const [dragging, setDragging] = useState(false)
  const originRef = useRef({ pointerX: 0, width: 0 })

  const startDrag = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      event.preventDefault()
      originRef.current = { pointerX: event.clientX, width }
      setDragging(true)
    },
    [width],
  )

  const reset = useCallback(() => {
    setWidth(clamp(DEFAULT_WIDTH))
  }, [])

  const nudge = useCallback((delta: number) => {
    setWidth((current) => clamp(current + delta))
  }, [])

  useEffect(() => {
    if (!dragging) return

    function onMove(event: PointerEvent) {
      const delta = event.clientX - originRef.current.pointerX
      setWidth(clamp(originRef.current.width + delta))
    }

    function onUp() {
      setDragging(false)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)

    const previousCursor = document.body.style.cursor
    const previousSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousSelect
    }
  }, [dragging])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, String(width))
  }, [width])

  useEffect(() => {
    function onResize() {
      setWidth((current) => clamp(current))
    }

    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return { width, dragging, startDrag, reset, nudge, minWidth: MIN_WIDTH, maxWidth: MAX_WIDTH }
}
