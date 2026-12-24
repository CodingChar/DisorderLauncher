<script lang="ts">
  import { onMount } from 'svelte'
  import { panoramaMoves } from './motion'
  import { createPanoramaRenderer, panoramaPose, type PanoramaRenderer } from './panoramaGl'

  // Formula del menu original (RotatingCubeMapRenderer, 20 ticks por segundo):
  //   yaw   = -ticks * 0.1            -> 2 grados por segundo, vuelta completa en 180 s
  //   pitch = sin(ticks / 400) * 25 + 20 -> oscila entre -5 y 45 grados, periodo de 125,7 s
  let wrap = $state<HTMLDivElement>()
  const moves = panoramaMoves()
  let paused = $state(false)

  // WebGL (ver lib/mc/panoramaGl.ts); el cubo de CSS queda como respaldo si no hay WebGL.
  // En DEV, `?panocss` fuerza el cubo de CSS para comparar.
  let mode = $state<'gl' | 'css'>(import.meta.env.DEV && location.search.includes('panocss') ? 'css' : 'gl')
  let ready = $state(false)
  let canvas = $state<HTMLCanvasElement>()

  const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = src
    })

  onMount(() => {
    const resize = () => {
      // Distancia de la camara para un campo de vision vertical equivalente al original.
      const distance = Math.round(Math.max(innerWidth, innerHeight) / 2 / 0.81)
      wrap?.style.setProperty('--pano-d', `${distance}px`)
    }
    // Pestana oculta o ventana minimizada: se detiene en lugar de gastar GPU sin que nadie lo vea.
    const sync = () => (paused = document.hidden)
    resize()
    sync()
    addEventListener('resize', resize, { passive: true })
    document.addEventListener('visibilitychange', sync)

    let renderer: PanoramaRenderer | null = null
    let frame = 0
    let cancelled = false
    let elapsed = 0
    let last = 0
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      if (!renderer || !canvas) return
      const delta = last ? Math.min(now - last, 100) : 0
      // ~30 imagenes por segundo, como los steps() del CSS: el desenfoque de pantalla completa no se recalcula a 144 Hz.
      if (last && delta < 30) return
      last = now
      if (moves && !paused) elapsed += delta / 1000
      const scale = Math.min(window.devicePixelRatio || 1, 2) * 0.5 // se ve desenfocado: basta media resolucion
      const w = Math.max(1, Math.round(canvas.clientWidth * scale))
      const h = Math.max(1, Math.round(canvas.clientHeight * scale))
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      const pose = (import.meta.env.DEV && window.__panoPose) || panoramaPose(elapsed)
      renderer.draw(pose.heading, pose.down)
      ready = true
    }

    Promise.all([0, 1, 2, 3, 4, 5].map((i) => loadImage(`/assets/panorama/panorama_${i}.png`)))
      .then((images) => {
        if (cancelled || !canvas) return // tambien con `mode === 'css'` (no hay lienzo)
        renderer = createPanoramaRenderer(canvas, images)
        if (!renderer) mode = 'css'
        else frame = requestAnimationFrame(loop)
      })
      .catch(() => (mode = 'css'))

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      renderer?.dispose()
      removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', sync)
    }
  })
</script>

<div class={['panorama-wrap', { still: !moves, paused }]} aria-hidden="true" bind:this={wrap}>
  <div class="panorama">
    {#if mode === 'gl'}
      <canvas class={['pano-gl', { ready }]} bind:this={canvas}></canvas>
    {:else}
      <div class="pano-pitch">
        <div class="pano-cube">
          {#each [0, 1, 2, 3, 4, 5] as face (face)}<div class="pano-face pano-{face}"></div>{/each}
        </div>
      </div>
    {/if}
  </div>
  <div class="panorama-shade"></div>
</div>
