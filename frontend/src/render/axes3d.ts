import * as THREE from 'three'
import { formatTick, niceTicks } from './scales'

export interface Axis3DOptions {
  size: number
  height: number
  xDomain: [number, number]
  yDomain: [number, number]
  zDomain: [number, number]
  lineColor: string
  tickColor: string
  labelColor: string
  maxTicks?: number
}

export interface Axes3D {
  group: THREE.Group
  dispose: () => void
}

const LABEL_WIDTH = 128
const LABEL_HEIGHT = 48
const LABEL_SCALE = 0.0072

function limitTicks(values: number[], maxTicks: number): number[] {
  if (values.length <= maxTicks) return values
  const step = Math.ceil(values.length / maxTicks)
  return values.filter((_, index) => index % step === 0)
}

function makeLabel(text: string, color: string, bold: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = LABEL_WIDTH
  canvas.height = LABEL_HEIGHT

  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  context.clearRect(0, 0, LABEL_WIDTH, LABEL_HEIGHT)
  context.fillStyle = color
  context.font = `${bold ? '600 30px' : '26px'} JetBrains Mono, ui-monospace, monospace`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, LABEL_WIDTH / 2, LABEL_HEIGHT / 2)

  const texture = new THREE.CanvasTexture(canvas)
  texture.minFilter = THREE.LinearFilter

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }),
  )
  sprite.scale.set(LABEL_WIDTH * LABEL_SCALE, LABEL_HEIGHT * LABEL_SCALE, 1)
  sprite.renderOrder = 10

  return sprite
}

export function createAxes3D(options: Axis3DOptions): Axes3D {
  const {
    size,
    height,
    xDomain,
    yDomain,
    zDomain,
    lineColor,
    tickColor,
    labelColor,
    maxTicks = 5,
  } = options

  const group = new THREE.Group()
  const half = size / 2
  const disposables: Array<{ dispose: () => void }> = []

  const frameMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color(lineColor),
    transparent: true,
    opacity: 0.55,
  })
  const tickMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color(tickColor),
    transparent: true,
    opacity: 0.9,
  })
  disposables.push(frameMaterial, tickMaterial)

  function addLine(points: THREE.Vector3[], material: THREE.LineBasicMaterial) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    disposables.push(geometry)
    group.add(new THREE.Line(geometry, material))
  }

  function addLabel(text: string, position: THREE.Vector3, bold = false) {
    const sprite = makeLabel(text, bold ? lineColor : labelColor, bold)
    sprite.position.copy(position)
    disposables.push(sprite.material.map as THREE.CanvasTexture, sprite.material)
    group.add(sprite)
  }

  function place(value: number, domain: [number, number]): number {
    const span = domain[1] - domain[0] || 1
    return -half + ((value - domain[0]) / span) * size
  }

  addLine(
    [
      new THREE.Vector3(-half, 0, -half),
      new THREE.Vector3(half, 0, -half),
      new THREE.Vector3(half, 0, half),
      new THREE.Vector3(-half, 0, half),
      new THREE.Vector3(-half, 0, -half),
    ],
    frameMaterial,
  )

  addLine(
    [new THREE.Vector3(-half, 0, -half), new THREE.Vector3(-half, height, -half)],
    frameMaterial,
  )

  const tick = size * 0.03
  const gap = size * 0.085

  for (const value of limitTicks(niceTicks(xDomain[0], xDomain[1], maxTicks), maxTicks)) {
    const x = place(value, xDomain)
    addLine(
      [new THREE.Vector3(x, 0, half), new THREE.Vector3(x, 0, half + tick)],
      tickMaterial,
    )
    addLabel(formatTick(value), new THREE.Vector3(x, 0, half + gap))
  }

  for (const value of limitTicks(niceTicks(yDomain[0], yDomain[1], maxTicks), maxTicks)) {
    const z = place(value, yDomain)
    addLine(
      [new THREE.Vector3(half, 0, z), new THREE.Vector3(half + tick, 0, z)],
      tickMaterial,
    )
    addLabel(formatTick(value), new THREE.Vector3(half + gap, 0, z))
  }

  const zSpan = zDomain[1] - zDomain[0] || 1
  for (const value of limitTicks(niceTicks(zDomain[0], zDomain[1], maxTicks), maxTicks)) {
    if (value < zDomain[0] - zSpan * 0.01 || value > zDomain[1] + zSpan * 0.01) continue
    const y = ((value - zDomain[0]) / zSpan) * height

    addLine(
      [
        new THREE.Vector3(-half, y, -half),
        new THREE.Vector3(-half - tick, y, -half - tick),
      ],
      tickMaterial,
    )
    addLabel(
      formatTick(value),
      new THREE.Vector3(-half - gap * 0.8, y, -half - gap * 0.8),
    )
  }

  addLabel('x', new THREE.Vector3(0, 0, half + gap * 2.1), true)
  addLabel('y', new THREE.Vector3(half + gap * 2.1, 0, 0), true)
  addLabel('z', new THREE.Vector3(-half - gap, height + gap * 0.9, -half - gap), true)

  return {
    group,
    dispose: () => {
      for (const item of disposables) item.dispose()
      group.clear()
    },
  }
}
