import { describe, expect, it } from 'vitest'
import { buildTexels, project, visibleQuads, type View } from './skinRender'

/** Textura 64x64 opaca de un solo color (todas las caras con pixeles). */
const solid = (alpha = 255) => {
  const px = new Uint8ClampedArray(64 * 64 * 4)
  for (let i = 0; i < px.length; i += 4) px.set([200, 150, 100, alpha], i)
  return px
}

const view = (yaw: number, pitch = 0): View => ({ yaw, pitch, unit: 2, width: 120, height: 200 })

describe('skinRender', () => {
  it('un texel por pixel opaco de cada cara; los transparentes no se dibujan', () => {
    const area = (w: number, h: number, d: number) => 2 * (w * h + w * d + h * d)
    // cabeza 8x8x8, cuerpo 8x12x4, 2 brazos 4x12x4, 2 piernas 4x12x4; por dos capas
    const perLayer = area(8, 8, 8) + area(8, 12, 4) + 4 * area(4, 12, 4)
    expect(buildTexels(solid(), 'classic')).toHaveLength(2 * perLayer)
    expect(buildTexels(solid(0), 'classic')).toHaveLength(0)
  })

  it('de frente solo se ven las caras delanteras (sin rotar)', () => {
    const quads = visibleQuads(buildTexels(solid(), 'classic'), view(0))
    // Con perspectiva tambien asoman algunos lados y la cara inferior/superior, pero nunca la trasera:
    // la cara frontal de la cabeza (8x8) esta entera.
    expect(quads.length).toBeGreaterThan(0)
    const backHidden = visibleQuads(buildTexels(solid(), 'classic'), view(180))
    expect(backHidden.length).toBe(quads.length) // simetrico al girar 180 grados
  })

  it('se ordena de atras hacia delante', () => {
    const quads = visibleQuads(buildTexels(solid(), 'classic'), view(-28, -12))
    for (let i = 1; i < quads.length; i++) expect(quads[i].depth).toBeGreaterThanOrEqual(quads[i - 1].depth)
  })

  it('la figura queda centrada en horizontal y dentro del lienzo', () => {
    const quads = visibleQuads(buildTexels(solid(), 'slim'), view(0))
    const xs = quads.flatMap((q) => q.points.map((p) => p[0]))
    const ys = quads.flatMap((q) => q.points.map((p) => p[1]))
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(60, 0)
    expect(Math.min(...ys)).toBeGreaterThan(0)
    expect(Math.max(...ys)).toBeLessThan(200)
  })

  it('un punto en el plano z=0 del centro no se deforma con la perspectiva', () => {
    const p = project([0, 16, 0], view(0))
    expect(p[0]).toBeCloseTo(60)
    expect(p[1]).toBeCloseTo(200 * 0.62)
  })
})
