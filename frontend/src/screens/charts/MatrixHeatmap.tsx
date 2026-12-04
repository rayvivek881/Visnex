import { useMemo, useState } from 'react'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

export default function MatrixHeatmap({ panel }: ScreenProps) {
  const { palette, dark } = useTheme()
  const [hovered, setHovered] = useState<[number, number] | null>(null)

  const rows = (panel.params.rows as string[]) ?? []
  const columns = (panel.params.columns as string[]) ?? []
  const values = (panel.params.values as number[][]) ?? []
  const diverging = (panel.params.diverging as boolean) ?? false

  const { min, max } = useMemo(() => {
    const flat = values.flat().filter((value) => Number.isFinite(value))
    if (flat.length === 0) return { min: 0, max: 1 }
    return { min: Math.min(...flat), max: Math.max(...flat) }
  }, [values])

  if (values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No matrix given
      </div>
    )
  }

  function colourFor(value: number): string {
    if (diverging) {
      const extent = Math.max(Math.abs(min), Math.abs(max)) || 1
      const ratio = value / extent
      const hue = ratio >= 0 ? 16 : 214
      return `hsl(${hue}, 58%, ${dark ? 30 + Math.abs(ratio) * 32 : 88 - Math.abs(ratio) * 42}%)`
    }
    const ratio = (value - min) / (max - min || 1)
    return `hsl(16, 58%, ${dark ? 22 + ratio * 40 : 94 - ratio * 48}%)`
  }

  const active = hovered ? values[hovered[0]]?.[hovered[1]] : null

  return (
    <div className="relative flex h-full w-full flex-col">
      <div className="scrollbar-slim flex-1 overflow-auto p-4">
        <table className="border-separate" style={{ borderSpacing: '2px' }}>
          <thead>
            <tr>
              <th />
              {columns.map((column) => (
                <th key={column} className="px-1 pb-1 font-mono text-[10px] font-normal text-tertiary">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {values.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <td className="pr-2 text-right font-mono text-[10px] text-tertiary">
                  {rows[rowIndex] ?? rowIndex}
                </td>
                {row.map((value, columnIndex) => {
                  const lit =
                    hovered?.[0] === rowIndex && hovered?.[1] === columnIndex
                  const related =
                    hovered !== null &&
                    (hovered[0] === rowIndex || hovered[1] === columnIndex)

                  return (
                    <td
                      key={columnIndex}
                      onMouseEnter={() => setHovered([rowIndex, columnIndex])}
                      onMouseLeave={() => setHovered(null)}
                      className="h-10 w-14 cursor-pointer rounded-md text-center font-mono text-[11px] transition-all"
                      style={{
                        background: colourFor(value),
                        color: palette.ink,
                        opacity: hovered !== null && !related ? 0.4 : 1,
                        outline: lit ? `1.6px solid ${palette.accent}` : 'none',
                      }}
                    >
                      {Number.isInteger(value) ? value : value.toFixed(2)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {hovered && (
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {rows[hovered[0]]} &rarr; {columns[hovered[1]]}
          </div>
          <div className="font-mono text-[10.5px] text-accentText">{active}</div>
        </div>
      )}
    </div>
  )
}
