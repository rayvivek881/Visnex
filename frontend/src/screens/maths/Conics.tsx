import ImplicitCurves from './ImplicitCurves'
import { ScreenProps } from '@/registry/screenRegistry'

const SHAPES: Record<string, (p: Record<string, number>) => string> = {
  circle: (p) =>
    `(x - ${p.h ?? 0})**2 + (y - ${p.k ?? 0})**2 - ${(p.r ?? 1) ** 2}`,
  ellipse: (p) =>
    `(x - ${p.h ?? 0})**2/${(p.a ?? 2) ** 2} + (y - ${p.k ?? 0})**2/${(p.b ?? 1) ** 2} - 1`,
  hyperbola: (p) =>
    `(x - ${p.h ?? 0})**2/${(p.a ?? 2) ** 2} - (y - ${p.k ?? 0})**2/${(p.b ?? 1) ** 2} - 1`,
  parabola: (p) => `y - ${p.k ?? 0} - ${p.a ?? 1}*(x - ${p.h ?? 0})**2`,
}

export default function Conics({ panel }: ScreenProps) {
  const shape = (panel.params.shape as string) ?? ''
  const parameters = (panel.params.parameters as Record<string, number>) ?? {}
  const given = panel.params.expression as string | undefined

  const expression = given ?? SHAPES[shape]?.(parameters) ?? 'x**2 + y**2 - 9'

  return (
    <ImplicitCurves
      panel={{
        ...panel,
        params: { ...panel.params, expression },
      }}
    />
  )
}
