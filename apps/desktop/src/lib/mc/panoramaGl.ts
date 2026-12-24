// Panorama del menu con WebGL. El cubo de CSS 3D (`preserve-3d`) salia con caras que faltaban o flotaban en el
// WebKitGTK que lleva el AppImage (el de Ubuntu 22.04). Aqui un solo triangulo de pantalla completa calcula, para
// cada pixel, la direccion de la vista y lee la cara del cubo que toca: igual en cualquier motor.
// Si no hay WebGL, Panorama.svelte vuelve al cubo de CSS.

/** Pose de la camara en grados, con la formula de GuiMainMenu (20 ticks por segundo):
 *  yaw = -ticks * 0.1 (2 grados por segundo) y pitch = sin(ticks / 400) * 25 + 20 (mira hacia abajo). */
export function panoramaPose(seconds: number): { heading: number; down: number } {
  const ticks = seconds * 20
  return { heading: (ticks * 0.1) % 360, down: Math.sin(ticks / 400) * 25 + 20 }
}

/** Tangente del medio campo de vision en el lado mayor del lienzo; ajustada para que se vea como el cubo de CSS. */
export const HALF_FOV_TAN = 0.72

/** Medio campo de vision horizontal y vertical (tangentes) para un lienzo de `w`x`h`. */
export function fovTangents(w: number, h: number): [number, number] {
  return w >= h ? [HALF_FOV_TAN, (HALF_FOV_TAN * h) / w] : [(HALF_FOV_TAN * w) / h, HALF_FOV_TAN]
}

const VERTEX = `
attribute vec2 a;
varying vec2 ndc;
void main() { ndc = a; gl_Position = vec4(a, 0.0, 1.0); }
`

// Ejes en mundo: x a la derecha, y arriba, -z al frente (panorama_0). Caras de Minecraft: 0 frente, 1 derecha,
// 2 detras, 3 izquierda, 4 arriba, 5 abajo. Cada cara se mira desde dentro con su «derecha» y su «arriba».
const FRAGMENT = `
precision mediump float;
varying vec2 ndc;
uniform vec2 fov;
uniform vec3 fwd;
uniform vec3 rgt;
uniform vec3 upv;
uniform sampler2D t0;
uniform sampler2D t1;
uniform sampler2D t2;
uniform sampler2D t3;
uniform sampler2D t4;
uniform sampler2D t5;
vec2 face(vec3 d, vec3 f, vec3 r, vec3 u) {
  float k = dot(d, f);
  return vec2(0.5 + 0.5 * dot(d, r) / k, 0.5 - 0.5 * dot(d, u) / k);
}
void main() {
  vec3 d = normalize(fwd + ndc.x * fov.x * rgt + ndc.y * fov.y * upv);
  vec3 a = abs(d);
  if (a.x >= a.y && a.x >= a.z) {
    if (d.x > 0.0) gl_FragColor = texture2D(t1, face(d, vec3(1, 0, 0), vec3(0, 0, 1), vec3(0, 1, 0)));
    else gl_FragColor = texture2D(t3, face(d, vec3(-1, 0, 0), vec3(0, 0, -1), vec3(0, 1, 0)));
  } else if (a.y >= a.z) {
    if (d.y > 0.0) gl_FragColor = texture2D(t4, face(d, vec3(0, 1, 0), vec3(1, 0, 0), vec3(0, 0, 1)));
    else gl_FragColor = texture2D(t5, face(d, vec3(0, -1, 0), vec3(1, 0, 0), vec3(0, 0, -1)));
  } else {
    if (d.z < 0.0) gl_FragColor = texture2D(t0, face(d, vec3(0, 0, -1), vec3(1, 0, 0), vec3(0, 1, 0)));
    else gl_FragColor = texture2D(t2, face(d, vec3(0, 0, 1), vec3(-1, 0, 0), vec3(0, 1, 0)));
  }
}
`

export interface PanoramaRenderer {
  draw(heading: number, down: number): void
  dispose(): void
}

/** Crea el dibujante, o `null` si no hay WebGL o algo falla (entonces se usa el cubo de CSS). */
export function createPanoramaRenderer(canvas: HTMLCanvasElement, images: HTMLImageElement[]): PanoramaRenderer | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false })
  if (!gl) return null

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null
  }
  const vs = compile(gl.VERTEX_SHADER, VERTEX)
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
  if (!vs || !fs) return null
  const program = gl.createProgram()!
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)

  // Un triangulo que cubre toda la pantalla.
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  const textures = images.map((image, i) => {
    const tex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
    gl.uniform1i(gl.getUniformLocation(program, `t${i}`), i)
    return tex
  })
  if (gl.getError() !== gl.NO_ERROR) return null

  const uFov = gl.getUniformLocation(program, 'fov')
  const uFwd = gl.getUniformLocation(program, 'fwd')
  const uRgt = gl.getUniformLocation(program, 'rgt')
  const uUp = gl.getUniformLocation(program, 'upv')

  return {
    draw(heading, down) {
      const w = canvas.width
      const h = canvas.height
      gl.viewport(0, 0, w, h)
      gl.uniform2fv(uFov, fovTangents(w, h))
      // Base de la camara: gira a la izquierda `heading` grados y mira `down` grados hacia abajo.
      const yaw = (heading * Math.PI) / 180
      const pitch = (-down * Math.PI) / 180
      const cp = Math.cos(pitch)
      const sp = Math.sin(pitch)
      const fwd = [-Math.sin(yaw) * cp, sp, -Math.cos(yaw) * cp]
      const rgt = [Math.cos(yaw), 0, -Math.sin(yaw)]
      const up = [Math.sin(yaw) * sp, cp, Math.cos(yaw) * sp]
      gl.uniform3fv(uFwd, fwd)
      gl.uniform3fv(uRgt, rgt)
      gl.uniform3fv(uUp, up)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t))
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}
