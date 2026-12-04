import { useMemo, useState } from 'react'
import { ScreenProps } from '@/registry/screenRegistry'

type Cell = string | number | null

export default function DataTable({ panel }: ScreenProps) {
  const columns = (panel.params.columns as string[]) ?? []
  const rows = (panel.params.rows as Cell[][]) ?? []
  const totalRow = (panel.params.total_row as Cell[]) ?? null

  const [sortColumn, setSortColumn] = useState<number | null>(null)
  const [ascending, setAscending] = useState(true)

  const sorted = useMemo(() => {
    if (sortColumn === null) return rows

    return [...rows].sort((left, right) => {
      const a = left[sortColumn]
      const b = right[sortColumn]
      if (typeof a === 'number' && typeof b === 'number') {
        return ascending ? a - b : b - a
      }
      return ascending
        ? String(a ?? '').localeCompare(String(b ?? ''))
        : String(b ?? '').localeCompare(String(a ?? ''))
    })
  }, [rows, sortColumn, ascending])

  function toggle(index: number) {
    if (sortColumn === index) setAscending(!ascending)
    else {
      setSortColumn(index)
      setAscending(true)
    }
  }

  if (columns.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No columns given
      </div>
    )
  }

  return (
    <div className="scrollbar-slim h-full w-full overflow-auto">
      <table className="w-full border-collapse text-[12px]">
        <thead className="sticky top-0 bg-surface">
          <tr>
            {columns.map((column, index) => (
              <th
                key={column}
                onClick={() => toggle(index)}
                className="cursor-pointer select-none border-b border-line px-3 py-2 text-left font-medium text-primary transition-colors hover:text-accentText"
              >
                <span className="inline-flex items-center gap-1">
                  {column}
                  {sortColumn === index && (
                    <span className="font-mono text-[9px] text-accentText">
                      {ascending ? '▲' : '▼'}
                    </span>
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, rowIndex) => (
            <tr key={rowIndex} className="transition-colors hover:bg-hover">
              {columns.map((_, columnIndex) => {
                const value = row[columnIndex]
                const numeric = typeof value === 'number'
                return (
                  <td
                    key={columnIndex}
                    className={
                      numeric
                        ? 'border-b border-hairline px-3 py-1.5 text-right font-mono text-secondary'
                        : 'border-b border-hairline px-3 py-1.5 text-primary'
                    }
                  >
                    {numeric ? value.toLocaleString() : (value ?? '')}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
        {totalRow && (
          <tfoot>
            <tr className="bg-raised">
              {columns.map((_, index) => {
                const value = totalRow[index]
                const numeric = typeof value === 'number'
                return (
                  <td
                    key={index}
                    className={
                      numeric
                        ? 'px-3 py-2 text-right font-mono font-medium text-primary'
                        : 'px-3 py-2 font-medium text-primary'
                    }
                  >
                    {numeric ? value.toLocaleString() : (value ?? '')}
                  </td>
                )
              })}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
