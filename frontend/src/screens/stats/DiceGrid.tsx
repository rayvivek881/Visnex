import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const CELL = 46
const MARGIN = 38

export default function DiceGrid({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const faces = (panel.params.faces as number) ?? 6
  const highlightSum = (panel.params.highlight_sum as number | null) ?? null
  const condition = (panel.params.condition as string | null) ?? null

  const size = MARGIN + faces * CELL + 10
  let matches = 0

  const cells = []
  for (let a = 1; a <= faces; a += 1) {
    for (let b = 1; b <= faces; b += 1) {
      const sum = a + b
      const active =
        highlightSum !== null
          ? sum === highlightSum
          : condition === 'even'
            ? sum % 2 === 0
            : condition === 'odd'
              ? sum % 2 === 1
              : false

      if (active) matches += 1

      cells.push(
        <g key={`${a}-${b}`}>
          <rect
            x={MARGIN + (b - 1) * CELL}
            y={MARGIN + (a - 1) * CELL}
            width={CELL - 3}
            height={CELL - 3}
            rx="6"
            fill={active ? palette.accent : palette.nodeFill}
            fillOpacity={active ? 0.9 : 1}
            stroke={active ? palette.accent : palette.chipStroke}
            strokeWidth="1"
          />
          <text
            x={MARGIN + (b - 1) * CELL + (CELL - 3) / 2}
            y={MARGIN + (a - 1) * CELL + (CELL - 3) / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="12.5"
            fontFamily="JetBrains Mono, monospace"
            fill={active ? '#FFFFFF' : palette.faint}
          >
            {sum}
          </text>
        </g>,
      )
    }
  }

  const labels = []
  for (let i = 1; i <= faces; i += 1) {
    labels.push(
      <text key={`c${i}`} x={MARGIN + (i - 1) * CELL + (CELL - 3) / 2} y={MARGIN - 12}
        textAnchor="middle" fontSize="11.5" fontFamily="JetBrains Mono, monospace" fill={palette.label}>
        {i}
      </text>,
      <text key={`r${i}`} x={MARGIN - 12} y={MARGIN + (i - 1) * CELL + (CELL - 3) / 2}
        textAnchor="middle" dominantBaseline="central" fontSize="11.5"
        fontFamily="JetBrains Mono, monospace" fill={palette.label}>
        {i}
      </text>,
    )
  }

  const total = faces * faces

  return (
    <SvgBoard
      width={size}
      height={size}
      overlay={
        matches > 0 ? (
          <div className="pointer-events-none absolute right-3 top-3 text-right">
            <div className="font-mono text-[12px] text-primary">
              {matches} / {total}
            </div>
            <div className="font-mono text-[10px] text-tertiary">
              P = {(matches / total).toFixed(4)}
            </div>
          </div>
        ) : undefined
      }
    >
      {labels}
      {cells}
    </SvgBoard>
  )
}
