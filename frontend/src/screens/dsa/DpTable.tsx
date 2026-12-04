import { useState } from 'react'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

type Cell = number | string | null

export default function DpTable({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<[number, number] | null>(null)

  const grid = (panel.params.grid as Cell[][]) ?? (panel.params.table as Cell[][]) ?? []
  const rowLabels = (panel.params.row_labels as string[]) ?? []
  const columnLabels = (panel.params.column_labels as string[]) ?? []
  const path = (panel.params.path as number[][]) ?? []

  const pathKeys = new Set(path.map(([row, column]) => `${row}-${column}`))

  const numeric = grid.flat().filter((value): value is number => typeof value === 'number')
  const min = numeric.length ? Math.min(...numeric) : 0
  const max = numeric.length ? Math.max(...numeric) : 1
  const span = max - min || 1

  if (grid.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No table given
      </div>
    )
  }

  return (
    <div className="scrollbar-slim flex h-full w-full items-center justify-center overflow-auto p-4">
      <table className="border-separate" style={{ borderSpacing: '3px' }}>
        {columnLabels.length > 0 && (
          <thead>
            <tr>
              <th />
              {columnLabels.map((label) => (
                <th key={label} className="pb-1 font-mono text-[10px] font-normal text-tertiary">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {grid.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {rowLabels.length > 0 && (
                <td className="pr-1 text-right font-mono text-[10px] text-tertiary">
                  {rowLabels[rowIndex] ?? rowIndex}
                </td>
              )}
              {row.map((value, columnIndex) => {
                const onPath = pathKeys.has(`${rowIndex}-${columnIndex}`)
                const active =
                  hovered !== null && hovered[0] === rowIndex && hovered[1] === columnIndex
                const ratio = typeof value === 'number' ? (value - min) / span : 0

                return (
                  <td
                    key={columnIndex}
                    onMouseEnter={() => setHovered([rowIndex, columnIndex])}
                    onMouseLeave={() => setHovered(null)}
                    className="h-9 w-11 cursor-pointer rounded-md text-center font-mono text-[11.5px] transition-transform"
                    style={{
                      background: onPath
                        ? palette.accent
                        : typeof value === 'number'
                          ? `color-mix(in srgb, ${palette.accent} ${Math.round(ratio * 34)}%, ${palette.nodeFill})`
                          : palette.nodeFill,
                      color: onPath ? '#FFFFFF' : palette.ink,
                      outline: active ? `1.5px solid ${palette.accent}` : 'none',
                      transform: active ? 'scale(1.08)' : 'none',
                    }}
                  >
                    {value ?? ''}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
