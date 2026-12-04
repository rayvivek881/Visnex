import { useMemo, useState } from 'react'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

interface Item {
  label: string
  value: number
}

interface Box {
  item: Item
  x: number
  y: number
  width: number
  height: number
}

function squarify(items: Item[], x: number, y: number, width: number, height: number): Box[] {
  if (items.length === 0) return []
  if (items.length === 1) {
    return [{ item: items[0], x, y, width, height }]
  }

  const total = items.reduce((sum, item) => sum + item.value, 0)
  let running = 0
  let split = 0

  for (let i = 0; i < items.length; i += 1) {
    running += items[i].value
    if (running >= total / 2) {
      split = i + 1
      break
    }
  }

  split = Math.max(1, Math.min(split, items.length - 1))
  const head = items.slice(0, split)
  const tail = items.slice(split)
  const headTotal = head.reduce((sum, item) => sum + item.value, 0)
  const ratio = headTotal / total

  if (width >= height) {
    return [
      ...squarify(head, x, y, width * ratio, height),
      ...squarify(tail, x + width * ratio, y, width * (1 - ratio), height),
    ]
  }

  return [
    ...squarify(head, x, y, width, height * ratio),
    ...squarify(tail, x, y + height * ratio, width, height * (1 - ratio)),
  ]
}

export default function Treemap({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<string | null>(null)

  const items = (panel.params.items as Item[]) ?? []
  const sorted = useMemo(
    () => [...items].sort((a, b) => b.value - a.value),
    [items],
  )
  const total = sorted.reduce((sum, item) => sum + item.value, 0) || 1
  const boxes = useMemo(() => squarify(sorted, 0, 0, 100, 100), [sorted])

  if (items.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No items given
      </div>
    )
  }

  const active = sorted.find((item) => item.label === hovered)

  return (
    <div className="relative h-full w-full p-2.5">
      <div className="relative h-full w-full">
        {boxes.map((box, index) => {
          const lit = hovered === box.item.label
          const share = box.item.value / total

          return (
            <div
              key={box.item.label}
              onMouseEnter={() => setHovered(box.item.label)}
              onMouseLeave={() => setHovered(null)}
              className="animate-panelIn absolute overflow-hidden rounded-lg p-2 transition-all"
              style={{
                left: `${box.x}%`,
                top: `${box.y}%`,
                width: `calc(${box.width}% - 3px)`,
                height: `calc(${box.height}% - 3px)`,
                background: palette.series[index % palette.series.length],
                opacity: hovered === null ? 0.86 : lit ? 1 : 0.42,
                transform: lit ? 'scale(1.015)' : 'none',
                animationDelay: `${index * 0.04}s`,
                cursor: 'pointer',
              }}
            >
              {box.width > 12 && box.height > 10 && (
                <>
                  <div className="truncate text-[11.5px] font-medium text-white">
                    {box.item.label}
                  </div>
                  <div className="font-mono text-[10px] text-white/80">
                    {(share * 100).toFixed(1)}%
                  </div>
                </>
              )}
            </div>
          )
        })}
      </div>

      {active && (
        <div className="pointer-events-none absolute right-4 top-4 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-right shadow-panel">
          <div className="font-mono text-[11px] text-primary">{active.label}</div>
          <div className="font-mono text-[10.5px] text-accentText">
            {active.value.toLocaleString()} &middot; {((active.value / total) * 100).toFixed(1)}%
          </div>
        </div>
      )}
    </div>
  )
}
