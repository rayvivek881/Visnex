import { useState } from 'react'
import PanelError from '@/components/PanelError'
import { useFetch } from '@/render/useFetch'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { ConditionalResponse } from '@/types/api'

type View = 'counts' | 'joint' | 'given_row' | 'given_column'

const LABELS: Record<View, string> = {
  counts: 'counts',
  joint: 'P(A and B)',
  given_row: 'P(column | row)',
  given_column: 'P(row | column)',
}

export default function ConditionalProbability({ panel }: ScreenProps) {
  const { palette, dark } = useTheme()
  const [view, setView] = useState<View>('counts')
  const [hovered, setHovered] = useState<[number, number] | null>(null)

  const rows = (panel.params.rows as string[]) ?? []
  const columns = (panel.params.columns as string[]) ?? []
  const counts = (panel.params.counts as number[][]) ?? []

  const { data, error, retry } = useFetch<ConditionalResponse>(
    '/visualizations/conditional-table',
    { rows, columns, counts },
    [JSON.stringify(rows), JSON.stringify(columns), JSON.stringify(counts)],
  )

  if (rows.length === 0 || counts.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No table given
      </div>
    )
  }

  if (error) return <PanelError message={error} onRetry={retry} />
  if (!data) {
    return (
      <div className="flex h-full items-center justify-center font-mono text-[11px] text-tertiary">
        counting
      </div>
    )
  }

  const grid =
    view === 'counts'
      ? data.counts
      : view === 'joint'
        ? data.joint
        : view === 'given_row'
          ? data.given_row
          : data.given_column

  const flat = grid.flat()
  const peak = Math.max(...flat, 1)

  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-4 p-4">
      <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
        <div className="pointer-events-none font-mono text-[10px] text-tertiary">
          n = {data.total.toLocaleString()}
        </div>
        <div className="pointer-events-none font-mono text-[10px] text-tertiary">
          &chi;&sup2; {data.chi_square.toFixed(2)} &middot; p{' '}
          {data.p_value < 0.0001 ? data.p_value.toExponential(1) : data.p_value.toFixed(4)}
        </div>
        <div className="flex flex-wrap justify-end gap-1">
          {(Object.keys(LABELS) as View[]).map((option) => (
            <button
              key={option}
              onClick={() => setView(option)}
              className={
                view === option
                  ? 'rounded-full bg-accentSoft px-2 py-0.5 text-[10px] font-medium text-accentText'
                  : 'rounded-full px-2 py-0.5 text-[10px] text-tertiary transition-colors hover:text-primary'
              }
            >
              {LABELS[option]}
            </button>
          ))}
        </div>
      </div>

      <table className="border-separate" style={{ borderSpacing: '3px' }}>
        <thead>
          <tr>
            <th />
            {data.columns.map((column) => (
              <th key={column} className="px-2 pb-1 text-[11px] font-medium text-secondary">
                {column}
              </th>
            ))}
            <th className="px-2 pb-1 font-mono text-[10px] font-normal text-tertiary">total</th>
          </tr>
        </thead>
        <tbody>
          {grid.map((row, rowIndex) => (
            <tr key={rowIndex}>
              <td className="pr-2 text-right text-[11px] text-secondary">
                {data.rows[rowIndex]}
              </td>
              {row.map((value, columnIndex) => {
                const lit = hovered?.[0] === rowIndex && hovered?.[1] === columnIndex
                const ratio = value / peak

                return (
                  <td
                    key={columnIndex}
                    onMouseEnter={() => setHovered([rowIndex, columnIndex])}
                    onMouseLeave={() => setHovered(null)}
                    className="h-12 w-20 cursor-pointer rounded-lg text-center font-mono text-[12px] transition-transform"
                    style={{
                      background: `color-mix(in srgb, ${palette.accent} ${Math.round(ratio * (dark ? 52 : 40))}%, ${palette.nodeFill})`,
                      color: palette.ink,
                      outline: lit ? `1.6px solid ${palette.accent}` : 'none',
                      transform: lit ? 'scale(1.05)' : 'none',
                    }}
                  >
                    {view === 'counts' ? value : value.toFixed(3)}
                  </td>
                )
              })}
              <td className="px-2 text-center font-mono text-[10.5px] text-tertiary">
                {view === 'counts'
                  ? data.counts[rowIndex].reduce((sum, value) => sum + value, 0)
                  : data.row_marginal[rowIndex].toFixed(3)}
              </td>
            </tr>
          ))}
          <tr>
            <td className="pr-2 text-right font-mono text-[10px] text-tertiary">total</td>
            {data.column_marginal.map((value, index) => (
              <td key={index} className="px-2 pt-1 text-center font-mono text-[10.5px] text-tertiary">
                {view === 'counts'
                  ? data.counts.reduce((sum, row) => sum + row[index], 0)
                  : value.toFixed(3)}
              </td>
            ))}
            <td />
          </tr>
        </tbody>
      </table>

      {hovered && (
        <div className="font-mono text-[11px] text-secondary">
          P({data.columns[hovered[1]]} | {data.rows[hovered[0]]}) ={' '}
          <span className="text-accentText">{data.given_row[hovered[0]][hovered[1]].toFixed(4)}</span>
          {'    '}
          P({data.rows[hovered[0]]} | {data.columns[hovered[1]]}) ={' '}
          <span className="text-accentText">
            {data.given_column[hovered[0]][hovered[1]].toFixed(4)}
          </span>
        </div>
      )}
    </div>
  )
}
