import { Children, ReactNode, isValidElement, useMemo } from 'react'

interface SvgBoardProps {
  width: number
  height: number
  children: ReactNode
  overlay?: ReactNode
  hint?: string
  stagger?: number
}

const MAX_DELAY = 0.5

export default function SvgBoard({
  width,
  height,
  children,
  overlay,
  hint,
  stagger = 0.012,
}: SvgBoardProps) {
  const animated = useMemo(() => {
    const items = Children.toArray(children)

    return items.map((child, index) => {
      if (!isValidElement(child)) return child

      return (
        <g
          key={child.key ?? index}
          className="animate-popIn"
          style={{ animationDelay: `${Math.min(index * stagger, MAX_DELAY)}s` }}
        >
          {child}
        </g>
      )
    })
  }, [children, stagger])

  return (
    <div className="relative h-full w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="svg-smooth h-full w-full">
        {animated}
      </svg>
      {overlay}
      {hint && (
        <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-tertiary">
          {hint}
        </div>
      )}
    </div>
  )
}
