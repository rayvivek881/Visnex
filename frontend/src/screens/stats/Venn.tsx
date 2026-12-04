import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const WIDTH = 520
const HEIGHT = 340

export default function Venn({ panel }: ScreenProps) {
  const { palette } = useTheme()

  const labels = (panel.params.labels as string[]) ?? ['A', 'B']
  const sets = (panel.params.sets as Record<string, number>) ?? {}
  const onlyA = sets.only_a ?? sets.a ?? null
  const onlyB = sets.only_b ?? sets.b ?? null
  const both = sets.both ?? sets.intersection ?? null
  const outside = sets.neither ?? sets.outside ?? null

  const radius = 96
  const centreY = HEIGHT / 2 - 10
  const leftX = WIDTH / 2 - 58
  const rightX = WIDTH / 2 + 58

  return (
    <SvgBoard width={WIDTH} height={HEIGHT}>
      <circle
        cx={leftX}
        cy={centreY}
        r={radius}
        fill={palette.series[0]}
        fillOpacity="0.22"
        stroke={palette.series[0]}
        strokeWidth="1.6"
      />
      <circle
        cx={rightX}
        cy={centreY}
        r={radius}
        fill={palette.series[1]}
        fillOpacity="0.22"
        stroke={palette.series[1]}
        strokeWidth="1.6"
      />

      <text x={leftX - 44} y={centreY} textAnchor="middle" dominantBaseline="central"
        fontSize="17" fontFamily="JetBrains Mono, monospace" fill={palette.ink}>
        {onlyA ?? ''}
      </text>
      <text x={WIDTH / 2} y={centreY} textAnchor="middle" dominantBaseline="central"
        fontSize="17" fontFamily="JetBrains Mono, monospace" fill={palette.ink}>
        {both ?? ''}
      </text>
      <text x={rightX + 44} y={centreY} textAnchor="middle" dominantBaseline="central"
        fontSize="17" fontFamily="JetBrains Mono, monospace" fill={palette.ink}>
        {onlyB ?? ''}
      </text>

      <text x={leftX - 60} y={centreY - radius - 14} textAnchor="middle"
        fontSize="13" fontWeight="500" fill={palette.series[0]}>
        {labels[0] ?? 'A'}
      </text>
      <text x={rightX + 60} y={centreY - radius - 14} textAnchor="middle"
        fontSize="13" fontWeight="500" fill={palette.series[1]}>
        {labels[1] ?? 'B'}
      </text>

      {outside !== null && (
        <text x={WIDTH - 22} y={HEIGHT - 16} textAnchor="end"
          fontSize="11.5" fontFamily="JetBrains Mono, monospace" fill={palette.faint}>
          outside {outside}
        </text>
      )}
    </SvgBoard>
  )
}
