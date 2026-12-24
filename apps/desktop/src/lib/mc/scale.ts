// Escala del escenario en px de GUI y preferencia «Interfaz» (como la «Escala de GUI» de Minecraft).
// Todo es puro y no depende del sistema operativo: Windows, Linux y macOS usan las mismas reglas.

export type GuiSize = 'small' | 'normal' | 'large'

/** Tamano minimo del escenario: toda pantalla funciona a partir de aqui. */
export const MIN_W = 320
export const MIN_H = 240
/** Tamano «Normal»: deja aire alrededor de los controles. Con la regla minima, una ventana de 1100x720 a escala
 *  100 % (lo habitual en Linux) quedaba en 366x240 y todo se veia enorme y pegado a los bordes. */
export const COMFORT_W = 400
export const COMFORT_H = 270

const STORAGE_KEY = 'disorder.guiSize'
const SIZES: readonly GuiSize[] = ['small', 'normal', 'large']

/**
 * Factor entero de GUI en px de dispositivo para una ventana de `deviceW`x`deviceH` px fisicos.
 * - `large`: el mayor que deja al menos 320x240 (el «Auto» de Minecraft; el comportamiento anterior).
 * - `normal`: el mayor que deja al menos 400x270, sin pasar de `large`.
 * - `small`: uno menos que `normal`, pero nunca por debajo de 2 si cabe: con factor 1 un boton de 20 px de GUI
 *   mide 20 px fisicos y la especificacion pide objetivos de al menos 40 (docs/spec/08, accesibilidad).
 * Nunca baja de 1.
 */
export function guiFactor(deviceW: number, deviceH: number, size: GuiSize = 'normal'): number {
  const fit = (w: number, h: number) => Math.floor(Math.min(deviceW / w, deviceH / h))
  const large = Math.max(1, fit(MIN_W, MIN_H))
  const normal = Math.max(1, Math.min(large, fit(COMFORT_W, COMFORT_H)))
  if (size === 'large') return large
  if (size === 'small') return Math.max(Math.min(2, large), normal - 1)
  return normal
}

export function isGuiSize(value: unknown): value is GuiSize {
  return typeof value === 'string' && (SIZES as readonly string[]).includes(value)
}

export function loadGuiSize(): GuiSize {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return isGuiSize(stored) ? stored : 'normal'
  } catch {
    return 'normal'
  }
}

export function saveGuiSize(size: GuiSize) {
  try {
    localStorage.setItem(STORAGE_KEY, size)
  } catch { /* Sin almacenamiento: vale solo esta sesion. */ }
}

/**
 * Motores WebKit (WebKitGTK en Linux, WKWebView en macOS) rasterizan una capa con `transform: scale()` a su
 * tamano sin escalar y luego la estiran con filtro lineal: el texto bitmap y los sprites salen borrosos.
 * Con `zoom` pintan a la resolucion real. Chromium (WebView2 en Windows) escala bien con `transform` y se
 * queda como estaba. Se decide por motor, no por sistema operativo.
 */
export function prefersZoomScaling(userAgent: string): boolean {
  return /AppleWebKit/.test(userAgent) && !/Chrome|Chromium|Edg\//.test(userAgent)
}
