<script lang="ts">
  import { upgradeLegacy } from '../skinEditor'
  import type { SkinModel } from '../types'
  import { useGui } from './gui'
  import { buildTexels, drawQuads, visibleQuads, type Texel } from './skinRender'

  interface Props {
    /** Data URL del PNG 64x64. */
    src: string
    model: SkinModel
    /** Alto validado del PNG (se conserva por compatibilidad: el lienzo siempre lee la textura). */
    height?: number
    /** Px de GUI por pixel de skin. */
    unit?: number
    /** Giro horizontal en grados (se puede enlazar a botones externos). */
    yaw?: number
  }

  let { src, model, height, unit = 3, yaw = $bindable(-28) }: Props = $props()

  // Se dibuja en un lienzo (ver lib/mc/skinRender.ts): el CSS 3D salia con agujeros en el WebKitGTK del AppImage.
  const gui = useGui()
  let pixels = $state<Uint8ClampedArray | null>(null)
  let width = $state(0)
  let heightPx = $state(0)
  let canvas = $state<HTMLCanvasElement>()

  // Pixeles de la textura; la biblioteca tambien admite PNG 64x32 y el modelo siempre necesita 64x64.
  $effect(() => {
    const source = src
    if (!source) {
      pixels = null
      return
    }
    const image = new Image()
    image.onload = () => {
      const legacy = image.width === 64 && image.height === 32
      if (image.width !== 64 || (image.height !== 64 && !legacy)) return
      const c = document.createElement('canvas')
      c.width = 64
      c.height = 64
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(image, 0, 0)
      pixels = legacy ? upgradeLegacy(ctx.getImageData(0, 0, 64, 32).data) : ctx.getImageData(0, 0, 64, 64).data
    }
    image.src = source
    return () => {
      image.onload = null
    }
  })

  const texels = $derived<Texel[]>(pixels ? buildTexels(pixels, model) : [])

  let pitch = $state(-12)
  let dragging = $state(false)
  let last = { x: 0, y: 0 }

  $effect(() => {
    if (!canvas || !width || !heightPx) return
    const factor = gui.factor
    const bw = Math.round(width * factor)
    const bh = Math.round(heightPx * factor)
    if (canvas.width !== bw) canvas.width = bw
    if (canvas.height !== bh) canvas.height = bh
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, bw, bh)
    ctx.setTransform(factor, 0, 0, factor, 0, 0)
    drawQuads(ctx, visibleQuads(texels, { yaw, pitch, unit, width, height: heightPx }), 1 / factor)
  })

  function onDown(e: PointerEvent) {
    if (e.button !== 0 || !e.isPrimary) return
    dragging = true
    last = { x: e.clientX, y: e.clientY }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  function onMove(e: PointerEvent) {
    if (!dragging) return
    yaw += (e.clientX - last.x) * 0.6
    pitch = Math.max(-80, Math.min(80, pitch - (e.clientY - last.y) * 0.6))
    last = { x: e.clientX, y: e.clientY }
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft') yaw -= 15
    else if (e.key === 'ArrowRight') yaw += 15
    else return
    e.preventDefault()
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  class="stage"
  role="img"
  tabindex="0"
  aria-label="Vista previa 3D de la skin. Arrastra o usa las flechas para girarla."
  onpointerdown={onDown}
  onpointermove={onMove}
  onpointerup={() => (dragging = false)}
  onpointercancel={() => (dragging = false)}
  onlostpointercapture={() => (dragging = false)}
  onkeydown={onKey}
  bind:clientWidth={width}
  bind:clientHeight={heightPx}
>
  <canvas bind:this={canvas} style:width="{width}px" style:height="{heightPx}px"></canvas>
</div>

<style>
  .stage {
    position: absolute;
    inset: 0;
    touch-action: none;
    cursor: grab;
    overflow: hidden;
  }

  .stage:active {
    cursor: grabbing;
  }

  canvas {
    display: block;
    image-rendering: pixelated;
  }
</style>
