import { useMemo, useState } from 'react'
import SvgBoard from '@/render/SvgBoard'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'

const PTR_W = 60
const DATA_W = 56
const NODE_H = 60
const GAP = 76
const LEFT = 86
const RIGHT = 58
const TOP = 72
const ROW_GAP = 108

const BASE_ADDRESS = 0x4a00
const ADDRESS_STEP = 0x30

const MAX_ROWS = 6
const MAX_ASPECT = 3.2

export default function LinkedList({ panel }: ScreenProps) {
  const { palette } = useTheme()
  const [hovered, setHovered] = useState<number | null>(null)

  const values = (panel.params.values as (number | string)[]) ?? []
  const kind = (panel.params.kind as string) ?? 'singly'
  const circular = (panel.params.circular as boolean) ?? false
  const doubly = kind === 'doubly'

  const layout = useMemo(() => {
    const count = Math.max(1, values.length)
    const nodeWidth = doubly ? PTR_W * 2 + DATA_W : DATA_W + PTR_W
    const stride = nodeWidth + GAP
    const rowHeight = NODE_H + ROW_GAP

    let best = null

    for (let rows = 1; rows <= MAX_ROWS; rows += 1) {
      const perRow = Math.ceil(count / rows)
      if (rows > 1 && Math.ceil(count / perRow) !== rows) continue

      const width = LEFT + perRow * stride - GAP + RIGHT
      const height = TOP + rows * rowHeight - ROW_GAP + 76
      best = { rows, perRow, width, height }

      if (width / height <= MAX_ASPECT) break
    }

    const chosen = best ?? {
      rows: 1,
      perRow: count,
      width: LEFT + count * stride - GAP + RIGHT,
      height: TOP + rowHeight - ROW_GAP + 76,
    }

    return {
      rows: chosen.rows,
      perRow: chosen.perRow,
      nodeWidth,
      stride,
      rowHeight,
      width: chosen.width,
      height: chosen.height,
    }
  }, [values.length, doubly])

  if (values.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-tertiary">
        No values given
      </div>
    )
  }

  const { perRow, nodeWidth, stride, rowHeight, width, height } = layout

  const address = (index: number) =>
    '0x' + (BASE_ADDRESS + index * ADDRESS_STEP).toString(16).toUpperCase()

  const place = (index: number) => {
    const row = Math.floor(index / perRow)
    const col = index % perRow
    return { row, x: LEFT + col * stride, top: TOP + row * rowHeight }
  }

  const forwardY = (row: number) => TOP + row * rowHeight + 22
  const backwardY = (row: number) => TOP + row * rowHeight + 44
  const channelY = (row: number) => TOP + row * rowHeight + NODE_H + 44

  const nextIndex = (index: number) =>
    index < values.length - 1 ? index + 1 : circular ? 0 : null

  const prevIndex = (index: number) =>
    index > 0 ? index - 1 : circular ? values.length - 1 : null

  const forwardColor = palette.series[2]
  const backwardColor = palette.series[1]

  const arrowRight = (x: number, y: number, fill: string, key: string) => (
    <path key={key} d={`M ${x} ${y} l -8 -4.6 l 0 9.2 z`} fill={fill} />
  )

  const arrowLeft = (x: number, y: number, fill: string, key: string) => (
    <path key={key} d={`M ${x} ${y} l 8 -4.6 l 0 9.2 z`} fill={fill} />
  )

  const edges: JSX.Element[] = []

  values.forEach((_, index) => {
    const lit = hovered === index
    const here = place(index)
    const target = nextIndex(index)

    if (target !== null) {
      const there = place(target)
      const stroke = lit ? forwardColor : palette.edgeIdle
      const thickness = lit ? 2.4 : 1.5
      const startX = here.x + nodeWidth
      const straight = there.row === here.row && there.x > here.x

      if (straight) {
        edges.push(
          <line
            key={`f${index}`}
            x1={startX}
            y1={forwardY(here.row)}
            x2={there.x - 9}
            y2={forwardY(there.row)}
            stroke={stroke}
            strokeWidth={thickness}
          />,
        )
        edges.push(arrowRight(there.x - 9, forwardY(there.row), stroke, `fa${index}`))
      } else {
        const lane = there.row > here.row ? channelY(here.row) : 18
        edges.push(
          <path
            key={`f${index}`}
            d={`M ${startX} ${forwardY(here.row)} H ${width - 26} V ${lane} H ${26} V ${forwardY(there.row)} H ${there.x - 9}`}
            fill="none"
            stroke={stroke}
            strokeWidth={thickness}
            strokeLinejoin="round"
            strokeDasharray={there.row > here.row ? undefined : '6 4'}
          />,
        )
        edges.push(arrowRight(there.x - 9, forwardY(there.row), stroke, `fa${index}`))
      }
    } else {
      edges.push(
        <g key={`f${index}`}>
          <line
            x1={here.x + nodeWidth}
            y1={forwardY(here.row)}
            x2={here.x + nodeWidth + 26}
            y2={forwardY(here.row)}
            stroke={palette.edgeIdle}
            strokeWidth="1.5"
          />
          <line
            x1={here.x + nodeWidth + 26}
            y1={forwardY(here.row) - 7}
            x2={here.x + nodeWidth + 26}
            y2={forwardY(here.row) + 7}
            stroke={palette.edgeIdle}
            strokeWidth="1.8"
          />
        </g>,
      )
    }

    if (!doubly) return

    const back = prevIndex(index)
    if (back === null) return

    const there = place(back)
    const stroke = lit ? backwardColor : palette.edgeIdle
    const thickness = lit ? 2.4 : 1.5
    const endX = there.x + nodeWidth + 9
    const straight = there.row === here.row && there.x < here.x

    if (straight) {
      edges.push(
        <line
          key={`b${index}`}
          x1={here.x}
          y1={backwardY(here.row)}
          x2={endX}
          y2={backwardY(there.row)}
          stroke={stroke}
          strokeWidth={thickness}
        />,
      )
      edges.push(arrowLeft(endX, backwardY(there.row), stroke, `ba${index}`))
    } else {
      const lane = there.row < here.row ? channelY(there.row) + 18 : 32
      edges.push(
        <path
          key={`b${index}`}
          d={`M ${here.x} ${backwardY(here.row)} H ${44} V ${lane} H ${width - 44} V ${backwardY(there.row)} H ${endX}`}
          fill="none"
          stroke={stroke}
          strokeWidth={thickness}
          strokeLinejoin="round"
          strokeDasharray={there.row < here.row ? undefined : '6 4'}
        />,
      )
      edges.push(arrowLeft(endX, backwardY(there.row), stroke, `ba${index}`))
    }
  })

  const cell = (
    x: number,
    top: number,
    cellWidth: number,
    caption: string,
    body: string,
    lit: boolean,
    tone: string,
  ) => (
    <g>
      <rect
        x={x}
        y={top}
        width={cellWidth}
        height={NODE_H}
        fill={lit ? tone : 'transparent'}
        fillOpacity={lit ? 0.16 : 0}
      />
      <text
        x={x + cellWidth / 2}
        y={top + 16}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="8"
        fontFamily="JetBrains Mono, monospace"
        fill={lit ? tone : palette.faint}
        letterSpacing="0.6"
      >
        {caption}
      </text>
      <text
        x={x + cellWidth / 2}
        y={top + 38}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="9.5"
        fontFamily="JetBrains Mono, monospace"
        fill={body === 'nil' ? palette.faint : lit ? tone : palette.ink}
        fillOpacity={body === 'nil' ? 0.75 : 1}
      >
        {body}
      </text>
    </g>
  )

  const headSpot = place(0)
  const hoveredNode = hovered === null ? null : hovered

  return (
    <SvgBoard
      width={width}
      height={height}
      hint={
        hoveredNode === null
          ? doubly
            ? 'hover a node — green follows next, blue follows prev'
            : 'hover a node to follow its next pointer'
          : `node[${hoveredNode}] @ ${address(hoveredNode)}` +
            (doubly
              ? `   prev = ${prevIndex(hoveredNode) === null ? 'nil' : address(prevIndex(hoveredNode) as number)}`
              : '') +
            `   next = ${nextIndex(hoveredNode) === null ? 'nil' : address(nextIndex(hoveredNode) as number)}`
      }
      overlay={
        <div className="pointer-events-none absolute right-3 top-3 text-right">
          <div className="font-mono text-[11px] text-primary">
            {doubly ? 'doubly' : 'singly'} linked{circular ? ', circular' : ''}
          </div>
          <div className="font-mono text-[10px] text-tertiary">
            {values.length} nodes · {ADDRESS_STEP} bytes each
          </div>
          <div className="mt-1.5 flex items-center justify-end gap-3 font-mono text-[9px]">
            <span className="flex items-center gap-1" style={{ color: forwardColor }}>
              <span className="inline-block h-px w-4" style={{ background: forwardColor }} />
              next
            </span>
            {doubly && (
              <span className="flex items-center gap-1" style={{ color: backwardColor }}>
                <span className="inline-block h-px w-4" style={{ background: backwardColor }} />
                prev
              </span>
            )}
          </div>
        </div>
      }
    >
      <g key="head">
        <text
          x={LEFT - 46}
          y={forwardY(0)}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="10.5"
          fontFamily="JetBrains Mono, monospace"
          fill={palette.ink}
        >
          head
        </text>
        <line
          x1={LEFT - 28}
          y1={forwardY(0)}
          x2={headSpot.x - 9}
          y2={forwardY(0)}
          stroke={palette.edgeIdle}
          strokeWidth="1.5"
        />
        {arrowRight(headSpot.x - 9, forwardY(0), palette.edgeIdle, 'head-arrow')}
      </g>

      <g key="edges">{edges}</g>

      {values.map((value, index) => {
        const lit = hovered === index
        const { x, top } = place(index)
        const next = nextIndex(index)
        const back = prevIndex(index)
        const dataX = doubly ? x + PTR_W : x

        return (
          <g
            key={index}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ cursor: 'pointer' }}
          >
            <text
              x={x + nodeWidth / 2}
              y={top - 14}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? palette.accent : palette.faint}
            >
              {address(index)}
            </text>

            <rect
              x={x}
              y={top}
              width={nodeWidth}
              height={NODE_H}
              rx="9"
              fill={palette.nodeFill}
              stroke={lit ? palette.accent : palette.nodeStroke}
              strokeWidth={lit ? 2 : 1.4}
            />

            {doubly &&
              cell(
                x,
                top,
                PTR_W,
                'prev',
                back === null ? 'nil' : address(back),
                lit,
                backwardColor,
              )}

            <rect
              x={dataX}
              y={top}
              width={DATA_W}
              height={NODE_H}
              fill={lit ? palette.accent : 'transparent'}
              fillOpacity={lit ? 0.12 : 0}
            />
            <text
              x={dataX + DATA_W / 2}
              y={top + 16}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="8"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? palette.accent : palette.faint}
              letterSpacing="0.6"
            >
              data
            </text>
            <text
              x={dataX + DATA_W / 2}
              y={top + 38}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="15"
              fontFamily="JetBrains Mono, monospace"
              fill={palette.ink}
            >
              {value}
            </text>

            {cell(
              dataX + DATA_W,
              top,
              PTR_W,
              'next',
              next === null ? 'nil' : address(next),
              lit,
              forwardColor,
            )}

            <line
              x1={dataX}
              y1={top}
              x2={dataX}
              y2={top + NODE_H}
              stroke={palette.nodeStroke}
              strokeWidth="1"
              strokeOpacity="0.8"
            />
            <line
              x1={dataX + DATA_W}
              y1={top}
              x2={dataX + DATA_W}
              y2={top + NODE_H}
              stroke={palette.nodeStroke}
              strokeWidth="1"
              strokeOpacity="0.8"
            />

            <text
              x={x + nodeWidth / 2}
              y={top + NODE_H + 17}
              textAnchor="middle"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
              fill={lit ? palette.accent : palette.faint}
            >
              [{index}]
            </text>
          </g>
        )
      })}
    </SvgBoard>
  )
}
