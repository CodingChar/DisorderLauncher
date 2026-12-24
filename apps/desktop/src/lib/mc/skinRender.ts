// Vista 3D de la skin dibujada en un <canvas> (antes era CSS 3D con `preserve-3d`).
// El WebKitGTK que lleva el AppImage (el de Ubuntu 22.04) dibujaba las caras con agujeros: el resultado de CSS 3D
// depende del motor. Aqui la proyeccion se calcula a mano y cada pixel de la skin se pinta como un cuadrilatero
// ordenado por profundidad, asi se ve igual en WebView2 (Windows) y en cualquier WebKitGTK.
// La geometria reproduce la del CSS anterior: mismas transformaciones (convenios de CSS, y hacia abajo,
// z hacia el espectador), misma perspectiva (100 px de skin) y mismo origen de perspectiva.
import { boxParts, faceRects, type FaceName } from '../skinEditor'
import type { SkinModel } from '../types'

export type Vec3 = [number, number, number]

/** Capa exterior un poco mayor para que no coincida con la base. */
export const OVERLAY_SCALE = 1.0625
/** Distancia de perspectiva en px de skin (el CSS usaba `perspective: unit * 100px`). */
export const PERSPECTIVE = 100
/** Origen de la escena y de la perspectiva, en fraccion del alto del lienzo (CSS: top 62 %, origin 40 %). */
export const SCENE_Y = 0.62
export const ORIGIN_Y = 0.4
/** La escena sube 16 px de skin para que la figura quede centrada (CSS: translateY(-16u)). */
const LIFT = -16

/** Un pixel de la textura colocado en el modelo: sus cuatro esquinas, su color y la normal de su cara. */
export interface Texel {
  corners: [Vec3, Vec3, Vec3, Vec3]
  normal: Vec3
  color: string
}

// Rotaciones con las mismas matrices que `rotateX()` y `rotateY()` de CSS.
export function rotX(p: Vec3, deg: number): Vec3 {
  const a = (deg * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]
}

export function rotY(p: Vec3, deg: number): Vec3 {
  const a = (deg * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]
}

/** Coloca un punto de la cara (centrada en el origen, z = 0) en la pieza; igual que `faceTransform` del CSS. */
function placeOnFace(face: FaceName, p: Vec3, w: number, h: number, d: number): Vec3 {
  const push = (n: number): Vec3 => [p[0], p[1], p[2] + n / 2]
  switch (face) {
    case 'front':
      return push(d)
    case 'back':
      return rotY(push(d), 180)
    case 'right':
      return rotY(push(w), -90)
    case 'left':
      return rotY(push(w), 90)
    case 'top':
      return rotX(push(h), 90)
    case 'bottom':
      return rotX(push(h), -90)
  }
}

function rotateOnly(face: FaceName, v: Vec3): Vec3 {
  switch (face) {
    case 'front':
      return v
    case 'back':
      return rotY(v, 180)
    case 'right':
      return rotY(v, -90)
    case 'left':
      return rotY(v, 90)
    case 'top':
      return rotX(v, 90)
    case 'bottom':
      return rotX(v, -90)
  }
}

/** Centro de cada pieza en px de skin (y hacia abajo). */
export function partCenters(model: SkinModel): Record<string, [number, number]> {
  const aw = model === 'slim' ? 3 : 4
  return {
    head: [0, 4],
    hat: [0, 4],
    body: [0, 14],
    jacket: [0, 14],
    rightArm: [-(4 + aw / 2), 14],
    rightSleeve: [-(4 + aw / 2), 14],
    leftArm: [4 + aw / 2, 14],
    leftSleeve: [4 + aw / 2, 14],
    rightLeg: [-2, 26],
    rightPants: [-2, 26],
    leftLeg: [2, 26],
    leftPants: [2, 26],
  }
}

const FACES: FaceName[] = ['front', 'back', 'right', 'left', 'top', 'bottom']

/** Luz por cara, como el sombreado de bloques y entidades de Minecraft: da volumen a las skins de color liso. */
export const SHADE: Record<FaceName, number> = { top: 1, front: 0.9, back: 0.9, right: 0.75, left: 0.75, bottom: 0.6 }

/** Todos los pixeles visibles (alfa > 0) de la textura 64x64 colocados en el modelo, en px de skin. */
export function buildTexels(pixels: Uint8ClampedArray, model: SkinModel): Texel[] {
  const centers = partCenters(model)
  const out: Texel[] = []
  for (const part of boxParts(model)) {
    const scale = part.layer === 'overlay' ? OVERLAY_SCALE : 1
    const [cx, cy] = centers[part.name]
    const rects = faceRects(part)
    for (const face of FACES) {
      const r = rects[face]
      const normal = rotateOnly(face, [0, 0, 1])
      const at = (tx: number, ty: number): Vec3 => {
        const q = placeOnFace(face, [tx - r.w / 2, ty - r.h / 2, 0], part.w, part.h, part.d)
        return [q[0] * scale + cx, q[1] * scale + cy, q[2] * scale]
      }
      const light = SHADE[face]
      for (let ty = 0; ty < r.h; ty++) {
        for (let tx = 0; tx < r.w; tx++) {
          const i = ((r.y + ty) * 64 + (r.x + tx)) * 4
          const alpha = pixels[i + 3]
          if (!alpha) continue
          out.push({
            corners: [at(tx, ty), at(tx + 1, ty), at(tx + 1, ty + 1), at(tx, ty + 1)],
            normal,
            color: `rgba(${Math.round(pixels[i] * light)},${Math.round(pixels[i + 1] * light)},${Math.round(pixels[i + 2] * light)},${alpha / 255})`,
          })
        }
      }
    }
  }
  return out
}

export interface View {
  yaw: number
  pitch: number
  /** Px del lienzo por px de skin. */
  unit: number
  width: number
  height: number
}

/** Pasa un punto del modelo a coordenadas del lienzo; devuelve tambien su z (mayor = mas cerca). */
export function project(p: Vec3, view: View): Vec3 {
  const r = rotX(rotY(p, view.yaw), view.pitch)
  const x = view.width / 2 + r[0] * view.unit
  const y = view.height * SCENE_Y + (r[1] + LIFT) * view.unit
  const z = r[2] * view.unit
  const d = PERSPECTIVE * view.unit
  const k = d / (d - z)
  const ox = view.width / 2
  const oy = view.height * ORIGIN_Y
  return [ox + (x - ox) * k, oy + (y - oy) * k, z]
}

/** ¿La cara mira al espectador? Compara su normal con la direccion hacia el ojo (en el origen de perspectiva). */
function facesViewer(t: Texel, view: View): boolean {
  const n = rotX(rotY(t.normal, view.yaw), view.pitch)
  const c = rotX(rotY(t.corners[0], view.yaw), view.pitch)
  const x = view.width / 2 + c[0] * view.unit
  const y = view.height * SCENE_Y + (c[1] + LIFT) * view.unit
  const z = c[2] * view.unit
  const eye: Vec3 = [view.width / 2 - x, view.height * ORIGIN_Y - y, PERSPECTIVE * view.unit - z]
  return n[0] * eye[0] + n[1] * eye[1] + n[2] * eye[2] > 1e-6
}

export interface Quad {
  points: [number, number][]
  depth: number
  color: string
}

/** Cuadrilateros visibles, ordenados de atras hacia delante (algoritmo del pintor). */
export function visibleQuads(texels: Texel[], view: View): Quad[] {
  const quads: Quad[] = []
  for (const t of texels) {
    if (!facesViewer(t, view)) continue
    let depth = 0
    const points = t.corners.map((c) => {
      const p = project(c, view)
      depth += p[2]
      return [p[0], p[1]] as [number, number]
    })
    quads.push({ points, depth: depth / 4, color: t.color })
  }
  return quads.sort((a, b) => a.depth - b.depth)
}

/** Dibuja la escena. Cada cuadrilatero se traza tambien con su color para tapar las juntas del suavizado. */
export function drawQuads(ctx: CanvasRenderingContext2D, quads: Quad[], lineWidth: number) {
  ctx.lineJoin = 'round'
  ctx.lineWidth = lineWidth
  for (const q of quads) {
    ctx.beginPath()
    ctx.moveTo(q.points[0][0], q.points[0][1])
    for (let i = 1; i < q.points.length; i++) ctx.lineTo(q.points[i][0], q.points[i][1])
    ctx.closePath()
    ctx.fillStyle = q.color
    ctx.fill()
    // Solo los opacos: trazar uno semitransparente oscureceria su borde.
    if (q.color.endsWith(',1)')) {
      ctx.strokeStyle = q.color
      ctx.stroke()
    }
  }
}
