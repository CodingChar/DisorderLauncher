import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { guiFactor, loadGuiSize, MIN_H, MIN_W, prefersZoomScaling, saveGuiSize } from './scale'

describe('guiFactor', () => {
  it('Normal deja aire en la ventana por defecto a escala 100 % (Linux)', () => {
    // Antes: factor 3 -> 366x240, el minimo absoluto.
    expect(guiFactor(1100, 720)).toBe(2)
    expect(guiFactor(1100, 720, 'large')).toBe(3)
    expect(guiFactor(1100, 720, 'small')).toBe(2) // no baja de 2: botones de al menos 40 px fisicos
  })

  it('Pequena reduce un paso en pantallas grandes', () => {
    expect(guiFactor(1920, 1040)).toBe(3)
    expect(guiFactor(1920, 1040, 'small')).toBe(2)
    expect(guiFactor(2560, 1400, 'small')).toBe(4)
  })

  it('no cambia los casos habituales de Windows al 125 % y 150 %', () => {
    expect(guiFactor(1375, 900)).toBe(3)
    expect(guiFactor(1650, 1080)).toBe(4)
  })

  it('la ventana minima sigue en factor 2', () => {
    expect(guiFactor(820, 560)).toBe(2)
    expect(guiFactor(820, 560, 'large')).toBe(2)
  })

  it('nunca baja de 1 ni deja el escenario por debajo del minimo si cabe', () => {
    for (const size of ['small', 'normal', 'large'] as const) {
      expect(guiFactor(100, 100, size)).toBe(1)
      for (const [w, h] of [[640, 480], [1366, 700], [1920, 1040], [2200, 1440], [3840, 2100]]) {
        const f = guiFactor(w, h, size)
        expect(f).toBeGreaterThanOrEqual(1)
        expect(Math.floor(w / f)).toBeGreaterThanOrEqual(MIN_W)
        expect(Math.floor(h / f)).toBeGreaterThanOrEqual(MIN_H)
      }
    }
  })

  it('pequena <= normal <= grande', () => {
    for (const [w, h] of [[820, 560], [1100, 720], [1920, 1040], [2560, 1400]]) {
      expect(guiFactor(w, h, 'small')).toBeLessThanOrEqual(guiFactor(w, h, 'normal'))
      expect(guiFactor(w, h, 'normal')).toBeLessThanOrEqual(guiFactor(w, h, 'large'))
    }
  })
})

describe('preferencia de tamano', () => {
  beforeEach(() => {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('Normal por defecto y recuerda la eleccion', () => {
    expect(loadGuiSize()).toBe('normal')
    saveGuiSize('large')
    expect(loadGuiSize()).toBe('large')
  })

  it('ignora valores desconocidos y almacenamiento bloqueado', () => {
    localStorage.setItem('disorder.guiSize', 'gigante')
    expect(loadGuiSize()).toBe('normal')
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('bloqueado') }, setItem: () => { throw Error('bloqueado') } })
    expect(loadGuiSize()).toBe('normal')
    expect(() => saveGuiSize('small')).not.toThrow()
  })
})

describe('prefersZoomScaling', () => {
  it('WebKitGTK (Linux) y WKWebView (macOS) usan zoom', () => {
    expect(prefersZoomScaling('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/60.5 Safari/605.1.15')).toBe(true)
    expect(prefersZoomScaling('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)')).toBe(true)
  })

  it('WebView2 (Windows) y Chromium siguen con transform', () => {
    expect(prefersZoomScaling('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0')).toBe(false)
    expect(prefersZoomScaling('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')).toBe(false)
    expect(prefersZoomScaling('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0')).toBe(false)
  })
})
