import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { post } from '@/api/client'
import PanelError from '@/components/PanelError'
import { createAxes3D } from '@/render/axes3d'
import { ScreenProps } from '@/registry/screenRegistry'
import { useTheme } from '@/theme/ThemeProvider'
import { SurfaceResponse } from '@/types/api'

const RESOLUTION = Number(import.meta.env.VITE_SURFACE_RESOLUTION ?? 72)
const ZOOM_STEP = Number(import.meta.env.VITE_SURFACE_ZOOM_STEP ?? 1.16)
const REFETCH_DELAY = Number(import.meta.env.VITE_SURFACE_REFETCH_DELAY_MS ?? 180)
const MIN_SPAN = 1e-4
const MAX_SPAN = 1e6
const PLANE_SIZE = 10
const HEIGHT_SCALE = 5

interface Domain {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}

function heightColour(ratio: number, dark: boolean): THREE.Color {
  const cold = new THREE.Color(dark ? '#4A6FD4' : '#3B6EA5')
  const warm = new THREE.Color(dark ? '#D97757' : '#C96442')
  return cold.clone().lerp(warm, Math.min(Math.max(ratio, 0), 1))
}

function zoomDomain(domain: Domain, factor: number): Domain {
  const centreX = (domain.xMin + domain.xMax) / 2
  const centreY = (domain.yMin + domain.yMax) / 2
  const spanX = (domain.xMax - domain.xMin) / factor
  const spanY = (domain.yMax - domain.yMin) / factor

  if (spanX < MIN_SPAN || spanY < MIN_SPAN) return domain
  if (spanX > MAX_SPAN || spanY > MAX_SPAN) return domain

  return {
    xMin: centreX - spanX / 2,
    xMax: centreX + spanX / 2,
    yMin: centreY - spanY / 2,
    yMax: centreY + spanY / 2,
  }
}

export default function Surface3D({ panel }: ScreenProps) {
  const [data, setData] = useState<SurfaceResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(false)
  const { dark, palette } = useTheme()
  const mountRef = useRef<HTMLDivElement>(null)

  const expression = (panel.params.expression as string) ?? 'x**2 + y**2'

  const baseDomain: Domain = {
    xMin: (panel.params.x_min as number) ?? -5,
    xMax: (panel.params.x_max as number) ?? 5,
    yMin: (panel.params.y_min as number) ?? -5,
    yMax: (panel.params.y_max as number) ?? 5,
  }

  const [domain, setDomain] = useState<Domain>(baseDomain)
  const domainRef = useRef(domain)
  domainRef.current = domain

  useEffect(() => {
    setDomain(baseDomain)
  }, [expression, baseDomain.xMin, baseDomain.xMax, baseDomain.yMin, baseDomain.yMax])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      setLoading(true)

      post<SurfaceResponse>('/visualizations/surface', {
        expression,
        x_min: domain.xMin,
        x_max: domain.xMax,
        y_min: domain.yMin,
        y_max: domain.yMax,
        resolution: RESOLUTION,
      })
        .then((response) => {
          if (!active) return
          setData(response)
          setError(null)
        })
        .catch((caught) => {
          if (active) setError((caught as Error).message)
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, REFETCH_DELAY)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [expression, domain, attempt])

  const reset = useCallback(() => {
    setDomain(baseDomain)
  }, [baseDomain.xMin, baseDomain.xMax, baseDomain.yMin, baseDomain.yMax])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === '0') reset()
    }

    const mount = mountRef.current
    if (!mount) return

    mount.addEventListener('keydown', onKeyDown)
    return () => mount.removeEventListener('keydown', onKeyDown)
  }, [reset])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount || !data) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200)
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    })

    renderer.setPixelRatio(window.devicePixelRatio)
    mount.appendChild(renderer.domElement)
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'

    const rows = data.z.length
    const columns = data.z[0]?.length ?? 0
    const span = data.z_max - data.z_min || 1

    const geometry = new THREE.PlaneGeometry(PLANE_SIZE, PLANE_SIZE, columns - 1, rows - 1)
    const position = geometry.attributes.position as THREE.BufferAttribute
    const colours = new Float32Array(position.count * 3)

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const index = row * columns + column
        const value = data.z[row][column]
        const ratio = value === null ? 0 : (value - data.z_min) / span

        position.setZ(index, value === null ? 0 : ratio * HEIGHT_SCALE)

        const colour = heightColour(ratio, dark)
        colours[index * 3] = colour.r
        colours[index * 3 + 1] = colour.g
        colours[index * 3 + 2] = colour.b
      }
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
    geometry.computeVertexNormals()

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.6,
      metalness: 0.05,
    })

    const surface = new THREE.Mesh(geometry, material)
    surface.rotation.x = -Math.PI / 2
    scene.add(surface)

    const axes = createAxes3D({
      size: PLANE_SIZE,
      height: HEIGHT_SCALE,
      xDomain: [domain.xMin, domain.xMax],
      yDomain: [domain.yMin, domain.yMax],
      zDomain: [data.z_min, data.z_max],
      lineColor: palette.axis,
      tickColor: palette.grid,
      labelColor: palette.label,
    })
    scene.add(axes.group)

    scene.add(new THREE.AmbientLight(0xffffff, dark ? 0.7 : 0.85))
    const key = new THREE.DirectionalLight(0xffffff, dark ? 0.72 : 0.6)
    key.position.set(7, 12, 8)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xffffff, 0.26)
    rim.position.set(-8, 6, -7)
    scene.add(rim)

    let azimuth = Math.PI / 4
    let polar = Math.PI / 3.5
    let dragging = false
    let lastX = 0
    let lastY = 0
    const distance = 19

    function place() {
      camera.position.set(
        distance * Math.sin(polar) * Math.cos(azimuth),
        distance * Math.cos(polar) + HEIGHT_SCALE * 0.4,
        distance * Math.sin(polar) * Math.sin(azimuth),
      )
      camera.lookAt(0, HEIGHT_SCALE / 2, 0)
    }

    function onPointerDown(event: PointerEvent) {
      if (event.detail > 1) return
      dragging = true
      lastX = event.clientX
      lastY = event.clientY
      renderer.domElement.setPointerCapture(event.pointerId)
    }

    function onPointerMove(event: PointerEvent) {
      if (!dragging) return
      azimuth -= (event.clientX - lastX) * 0.007
      polar = Math.min(Math.max(polar - (event.clientY - lastY) * 0.007, 0.15), Math.PI / 2.05)
      lastX = event.clientX
      lastY = event.clientY
      place()
    }

    function onPointerUp(event: PointerEvent) {
      dragging = false
      renderer.domElement.releasePointerCapture(event.pointerId)
    }

    function onWheel(event: WheelEvent) {
      event.preventDefault()
      const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP
      setDomain(zoomDomain(domainRef.current, factor))
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('pointerup', onPointerUp)
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false })

    let frame = 0
    function loop() {
      renderer.render(scene, camera)
      frame = requestAnimationFrame(loop)
    }

    const observer = new ResizeObserver(() => {
      const width = mount.clientWidth
      const height = mount.clientHeight
      if (width === 0 || height === 0) return
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    })

    observer.observe(mount)
    place()
    loop()

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      renderer.domElement.removeEventListener('wheel', onWheel)
      axes.dispose()
      geometry.dispose()
      material.dispose()
      renderer.dispose()
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement)
      }
    }
  }, [data, dark, palette, domain])

  if (error) {
    return <PanelError message={error} onRetry={() => setAttempt((count) => count + 1)} />
  }

  return (
    <div className="relative h-full w-full select-none">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      <div className="pointer-events-none absolute right-3 top-3 space-y-0.5 text-right">
        <div className="font-mono text-[11px] text-primary">z = {expression}</div>
        <div className="font-mono text-[10px] text-tertiary">
          x, y &isin; [{domain.xMin.toFixed(2)}, {domain.xMax.toFixed(2)}]
        </div>
        {data && (
          <div className="font-mono text-[10px] text-tertiary">
            z &isin; [{data.z_min.toFixed(2)}, {data.z_max.toFixed(2)}]
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-tertiary">
        {loading ? 'sampling' : 'drag to rotate · scroll to zoom · double click to expand'}
      </div>
    </div>
  )
}
