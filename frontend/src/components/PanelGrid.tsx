import PanelFrame from './PanelFrame'
import { Panel, TurnPlan } from '@/types/api'

interface PanelGridProps {
  plan: TurnPlan
  onVariantChange: (panelKey: string, variant: string) => void
}

const COLUMNS = 6
const ROWS = 2

interface Placement {
  column: number
  row: number
  columns: number
  rows: number
}

function placementsFor(panels: Panel[]): Placement[] {
  if (panels.length === 1) {
    return [{ column: 1, row: 1, columns: COLUMNS, rows: ROWS }]
  }

  const taken = new Set<string>()
  const placements: Placement[] = []
  let valid = true

  for (const panel of panels) {
    const columns = Math.min(Math.max(panel.column_span || 3, 1), COLUMNS)
    const rows = Math.min(Math.max(panel.row_span || 1, 1), ROWS)
    const column = Math.min(Math.max(panel.column_start || 1, 1), COLUMNS)
    const row = Math.min(Math.max(panel.row_start || 1, 1), ROWS)

    if (column + columns > COLUMNS + 1 || row + rows > ROWS + 1) {
      valid = false
      break
    }

    for (let r = row; r < row + rows; r += 1) {
      for (let c = column; c < column + columns; c += 1) {
        const key = `${r}-${c}`
        if (taken.has(key)) valid = false
        taken.add(key)
      }
    }

    if (!valid) break
    placements.push({ column, row, columns, rows })
  }

  if (valid && placements.length === panels.length) return placements

  return panels.map((panel) => ({
    column: 0,
    row: 0,
    columns: Math.min(Math.max(panel.column_span || 3, 1), COLUMNS),
    rows: Math.min(Math.max(panel.row_span || 1, 1), ROWS),
  }))
}

export default function PanelGrid({ plan, onVariantChange }: PanelGridProps) {
  const panels: Panel[] = plan.panels

  if (panels.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-8 text-center text-sm text-secondary">
        {plan.reply || 'Nothing drawn for this turn'}
      </div>
    )
  }

  const placements = placementsFor(panels)
  const neededRows = Math.max(
    ROWS,
    ...placements.map((placement) => (placement.row || 1) + placement.rows - 1),
  )

  return (
    <div
      className="grid h-full gap-2.5 p-2.5"
      style={{
        gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${neededRows}, minmax(0, 1fr))`,
        gridAutoFlow: 'dense',
      }}
    >
      {panels.map((panel, index) => {
        const placement = placements[index]

        return (
          <div
            key={panel.panel_key}
            className="animate-panelIn min-h-0 min-w-0"
            style={{
              animationDelay: `${index * 0.06}s`,
              gridColumn: placement.column
                ? `${placement.column} / span ${placement.columns}`
                : `span ${placement.columns} / span ${placement.columns}`,
              gridRow: placement.row
                ? `${placement.row} / span ${placement.rows}`
                : `span ${placement.rows} / span ${placement.rows}`,
            }}
          >
            <PanelFrame panel={panel} onVariantChange={onVariantChange} />
          </div>
        )
      })}
    </div>
  )
}
