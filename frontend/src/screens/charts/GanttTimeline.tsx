import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

interface Task {
  label: string
  start: number
  end: number
  group?: string
  progress?: number
  depends_on?: string[]
}

const WIDTH = 760
const ROW = 36
const LEFT = 150

export default function GanttTimeline({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const tasks = (panel.params.tasks as Task[]) ?? []
  const unit = (panel.params.unit as string) ?? ''

  const { min, max } = useMemo(() => {
    if (tasks.length === 0) return { min: 0, max: 1 }
    return {
      min: Math.min(...tasks.map((task) => task.start)),
      max: Math.max(...tasks.map((task) => task.end)),
    }
  }, [tasks])

  if (tasks.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No tasks given
      </div>
    )
  }

  const span = max - min || 1
  const plotWidth = WIDTH - LEFT - 30
  const scale = (value: number) => LEFT + ((value - min) / span) * plotWidth
  const height = 64 + tasks.length * ROW
  const byLabel = new Map(tasks.map((task, index) => [task.label, index]))
  const active = hovered !== null ? tasks[hovered] : null

  return (
    <SvgBoard
      width={WIDTH}
      height={height}
      hint="hover a task for its span"
      overlay={
        active ? (
          <div className="pointer-events-none absolute right-3 top-3 text-right">
            <div className="font-mono text-[11px] text-primary">{active.label}</div>
            <div className="font-mono text-[10.5px] text-accentText">
              {active.start} to {active.end} {unit} &middot; {active.end - active.start} long
            </div>
          </div>
        ) : undefined
      }
    >
      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const value = min + span * ratio
        return (
          <g key={ratio}>
            <line x1={scale(value)} y1={30} x2={scale(value)} y2={height - 20}
              stroke={palette.grid} strokeWidth="1" strokeOpacity="0.6" />
            <text x={scale(value)} y={20} textAnchor="middle" fontSize="10"
              fontFamily="JetBrains Mono, monospace" fill={palette.label}>
              {Number.isInteger(value) ? value : value.toFixed(1)}
            </text>
          </g>
        )
      })}

      {tasks.map((task, index) => {
        const y = 40 + index * ROW
        const lit = hovered === index
        const colour = palette.series[index % palette.series.length]
        const barWidth = Math.max(scale(task.end) - scale(task.start), 3)
        const done = Math.min(Math.max(task.progress ?? 0, 0), 1)

        return (
          <g
            key={task.label}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <text x={LEFT - 12} y={y + 11} textAnchor="end" dominantBaseline="central"
              fontSize="11" fill={lit ? palette.ink : palette.faint}>
              {task.label}
            </text>
            <rect x={scale(task.start)} y={y} width={barWidth} height={22} rx="6"
              fill={colour} fillOpacity={lit ? 0.95 : 0.6} />
            {done > 0 && (
              <rect x={scale(task.start)} y={y} width={barWidth * done} height={22} rx="6"
                fill={colour} />
            )}
            {(task.depends_on ?? []).map((dependency) => {
              const fromIndex = byLabel.get(dependency)
              if (fromIndex === undefined) return null
              const fromTask = tasks[fromIndex]
              const fromY = 40 + fromIndex * ROW + 11

              return (
                <path
                  key={dependency}
                  d={`M ${scale(fromTask.end)} ${fromY} C ${scale(fromTask.end) + 18} ${fromY}, ${scale(task.start) - 18} ${y + 11}, ${scale(task.start)} ${y + 11}`}
                  fill="none"
                  stroke={lit ? palette.accent : palette.edgeIdle}
                  strokeWidth={lit ? 1.8 : 1.1}
                />
              )
            })}
          </g>
        )
      })}
    </SvgBoard>
  )
}
