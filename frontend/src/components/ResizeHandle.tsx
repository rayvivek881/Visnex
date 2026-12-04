import { KeyboardEvent, PointerEvent } from 'react'

interface ResizeHandleProps {
  active: boolean
  width: number
  minWidth: number
  maxWidth: number
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void
  onReset: () => void
  onNudge: (delta: number) => void
}

const NUDGE_STEP = 24

export default function ResizeHandle({
  active,
  width,
  minWidth,
  maxWidth,
  onPointerDown,
  onReset,
  onNudge,
}: ResizeHandleProps) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      onNudge(-NUDGE_STEP)
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      onNudge(NUDGE_STEP)
    }
    if (event.key === 'Home') {
      event.preventDefault()
      onReset()
    }
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize chat panel"
      aria-valuenow={Math.round(width)}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
      className="group relative w-2 shrink-0 cursor-col-resize bg-sidebar outline-none"
      title="Drag to resize, double click to reset"
    >
      <div
        className={
          active
            ? 'absolute left-1/2 top-1/2 h-12 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent'
            : 'absolute left-1/2 top-1/2 h-8 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-line transition-all group-hover:h-12 group-hover:bg-accent/70 group-focus-visible:bg-accent'
        }
      />
    </div>
  )
}
