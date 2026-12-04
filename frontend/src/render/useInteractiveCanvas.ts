import { useCallback, useEffect, useRef, useState } from 'react'

export interface Domain {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}

export interface Padding {
  top: number
  right: number
  bottom: number
  left: number
}

const ZOOM_STEP = Number(import.meta.env.VITE_ZOOM_STEP ?? 1.18)
const KEY_ZOOM_STEP = Number(import.meta.env.VITE_KEY_ZOOM_STEP ?? 1.3)
const PAN_STEP = Number(import.meta.env.VITE_PAN_STEP ?? 0.12)
const MIN_SPAN = Number(import.meta.env.VITE_MIN_VIEWPORT_SPAN ?? 1e-6)
const MAX_SPAN = Number(import.meta.env.VITE_MAX_VIEWPORT_SPAN ?? 1e9)

function clampSpan(min: number, max: number, anchor: number): [number, number] {
  const span = max - min
  if (span < MIN_SPAN) {
    return [anchor - MIN_SPAN / 2, anchor + MIN_SPAN / 2]
  }
  if (span > MAX_SPAN) {
    return [anchor - MAX_SPAN / 2, anchor + MAX_SPAN / 2]
  }
  return [min, max]
}

interface Options {
  padding: Padding
  lockY?: boolean
}

export function useInteractiveCanvas({ padding, lockY = false }: Options) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [domain, setDomain] = useState<Domain | null>(null)
  const [panning, setPanning] = useState(false)
  const baseRef = useRef<Domain | null>(null)
  const domainRef = useRef<Domain | null>(null)
  const dragRef = useRef({ x: 0, y: 0, domain: null as Domain | null })

  domainRef.current = domain

  const setBaseDomain = useCallback((next: Domain, force = false) => {
    baseRef.current = next
    if (force || domainRef.current === null) {
      setDomain(next)
    }
  }, [])

  const reset = useCallback(() => {
    if (baseRef.current) setDomain(baseRef.current)
  }, [])

  const plotSize = useCallback(() => {
    const element = containerRef.current
    if (!element) return null
    const rect = element.getBoundingClientRect()
    return {
      rect,
      width: rect.width - padding.left - padding.right,
      height: rect.height - padding.top - padding.bottom,
    }
  }, [padding])

  const zoomAt = useCallback(
    (factor: number, fractionX: number, fractionY: number) => {
      const current = domainRef.current
      if (!current) return

      const anchorX = current.xMin + (current.xMax - current.xMin) * fractionX
      const anchorY = current.yMax - (current.yMax - current.yMin) * fractionY

      const [xMin, xMax] = clampSpan(
        anchorX - (anchorX - current.xMin) / factor,
        anchorX + (current.xMax - anchorX) / factor,
        anchorX,
      )

      if (lockY) {
        setDomain({ ...current, xMin, xMax })
        return
      }

      const [yMin, yMax] = clampSpan(
        anchorY - (anchorY - current.yMin) / factor,
        anchorY + (current.yMax - anchorY) / factor,
        anchorY,
      )

      setDomain({ xMin, xMax, yMin, yMax })
    },
    [lockY],
  )

  const panByFraction = useCallback(
    (fractionX: number, fractionY: number) => {
      const current = domainRef.current
      if (!current) return

      const dx = (current.xMax - current.xMin) * fractionX
      const dy = (current.yMax - current.yMin) * fractionY

      setDomain({
        xMin: current.xMin + dx,
        xMax: current.xMax + dx,
        yMin: lockY ? current.yMin : current.yMin + dy,
        yMax: lockY ? current.yMax : current.yMax + dy,
      })
    },
    [lockY],
  )

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    function onWheel(event: WheelEvent) {
      const size = plotSize()
      if (!size || !domainRef.current) return

      event.preventDefault()

      const fractionX = (event.clientX - size.rect.left - padding.left) / size.width
      const fractionY = (event.clientY - size.rect.top - padding.top) / size.height
      const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP

      zoomAt(
        factor,
        Math.min(Math.max(fractionX, 0), 1),
        Math.min(Math.max(fractionY, 0), 1),
      )
    }

    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [padding, plotSize, zoomAt])

  useEffect(() => {
    if (!panning) return

    function onMove(event: PointerEvent) {
      const size = plotSize()
      const start = dragRef.current.domain
      if (!size || !start) return

      const dx = ((event.clientX - dragRef.current.x) / size.width) * (start.xMax - start.xMin)
      const dy = ((event.clientY - dragRef.current.y) / size.height) * (start.yMax - start.yMin)

      setDomain({
        xMin: start.xMin - dx,
        xMax: start.xMax - dx,
        yMin: lockY ? start.yMin : start.yMin + dy,
        yMax: lockY ? start.yMax : start.yMax + dy,
      })
    }

    function onUp() {
      setPanning(false)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)

    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [panning, plotSize, lockY])

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !domainRef.current) return
    if (event.detail > 1) return
    containerRef.current?.focus()
    dragRef.current = { x: event.clientX, y: event.clientY, domain: domainRef.current }
    setPanning(true)
  }, [])

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const keys = ['+', '=', '-', '_', '0', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
      if (!keys.includes(event.key)) return

      event.preventDefault()

      if (event.key === '+' || event.key === '=') zoomAt(KEY_ZOOM_STEP, 0.5, 0.5)
      if (event.key === '-' || event.key === '_') zoomAt(1 / KEY_ZOOM_STEP, 0.5, 0.5)
      if (event.key === '0') reset()
      if (event.key === 'ArrowLeft') panByFraction(-PAN_STEP, 0)
      if (event.key === 'ArrowRight') panByFraction(PAN_STEP, 0)
      if (event.key === 'ArrowUp') panByFraction(0, PAN_STEP)
      if (event.key === 'ArrowDown') panByFraction(0, -PAN_STEP)
    },
    [zoomAt, panByFraction, reset],
  )

  return {
    containerRef,
    domain,
    panning,
    setBaseDomain,
    setDomain,
    reset,
    containerProps: {
      ref: containerRef,
      tabIndex: 0,
      onPointerDown,
      onKeyDown,
    },
  }
}
