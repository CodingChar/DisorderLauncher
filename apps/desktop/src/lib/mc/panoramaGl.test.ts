import { describe, expect, it } from 'vitest'
import { fovTangents, HALF_FOV_TAN, panoramaPose } from './panoramaGl'

describe('panoramaPose', () => {
  it('formula de GuiMainMenu: 2 grados por segundo y cabeceo de 20 +- 25', () => {
    expect(panoramaPose(0)).toEqual({ heading: 0, down: 20 })
    expect(panoramaPose(10).heading).toBeCloseTo(20)
    expect(panoramaPose(180).heading).toBeCloseTo(0) // vuelta completa
    for (let t = 0; t < 400; t += 7) {
      const { down } = panoramaPose(t)
      expect(down).toBeGreaterThanOrEqual(-5)
      expect(down).toBeLessThanOrEqual(45)
    }
  })
})

describe('fovTangents', () => {
  it('el lado mayor usa el campo fijo y el otro conserva la proporcion', () => {
    expect(fovTangents(1000, 500)).toEqual([HALF_FOV_TAN, HALF_FOV_TAN / 2])
    expect(fovTangents(500, 1000)).toEqual([HALF_FOV_TAN / 2, HALF_FOV_TAN])
  })
})
