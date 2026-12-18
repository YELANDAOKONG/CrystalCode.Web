<script setup lang="ts">
import { windAt } from './mirror-wind'
import { useDocumentVisibility, useMediaQuery } from '@vueuse/core'
import { onMounted, onUnmounted, ref, shallowRef, watchEffect } from 'vue'
import { mirrorOptions, useSkyMirror } from '@/theme/themes/sky-mirror'
import { isDark } from '@/theme/theme'
import { createRain } from './mirror-rain'
import { mirrorPreview } from './mirror-preview'
import { createBayTraffic } from './bay-traffic'
import { createMirror } from './mirror-canvas'
import { createYuqing } from './pride-yuqing'
import { createCoast } from './pride-coast'
import { createCity } from './pride-city'

const props = defineProps<{ scene: 'city' | 'coast' | 'yuqing' | 'mirror' }>()
const canvas = ref<HTMLCanvasElement>()
const { rain } = useSkyMirror()
const weather = ref<HTMLCanvasElement>()
type Renderer = NonNullable<ReturnType<typeof import('./mirror-renderer').createMirrorRenderer>>
const gpu = shallowRef<Renderer>()
const fallback = ref(false)
const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
const visibility = useDocumentVisibility()
const size = ref({ width: 0, height: 0 })
let observer: ResizeObserver | undefined
const traffic = createBayTraffic()
let seconds = 0
let cloudTime = 0
let cycleStart = 0
let cycleKey = ''
let currentSeed: number | undefined

function useFallback() {
  gpu.value?.dispose()
  gpu.value = undefined
  fallback.value = true
}

onMounted(() => {
  if (props.scene === 'mirror') {
    void import('./mirror-renderer').then(({ createMirrorRenderer }) => {
      if (!canvas.value) return
      const renderer = createMirrorRenderer(canvas.value, useFallback)
      if (renderer) gpu.value = renderer
      else useFallback()
    }).catch(useFallback)
  }
  observer = new ResizeObserver(([entry]) => {
    if (!entry) return
    const { width, height } = entry.contentRect
    // Limit the cost of the full-screen blur on large and high-density screens.
    const scale = Math.min(window.devicePixelRatio, 2, Math.sqrt(2100000 / (width * height)))
    size.value = { width: Math.round(width * scale), height: Math.round(height * scale) }
  })
  watchEffect((cleanup) => {
    const element = canvas.value
    if (!element) return
    observer?.observe(element)
    cleanup(() => observer?.unobserve(element))
  })
})
onUnmounted(() => {
  observer?.disconnect()
  gpu.value?.dispose()
})

watchEffect((cleanup) => {
  const { width, height } = size.value
  if (!width || !height || visibility.value !== 'visible' || !canvas.value) return
  let draw: (time: number, cycleSeconds: number) => void
  const source = canvas.value
  const options = props.scene === 'mirror' ? mirrorOptions() : null
  if (options && options.seed !== currentSeed) {
    cloudTime = 0
    cycleStart = 0
    seconds = 0
    currentSeed = options.seed
  }
  if (options) {
    options.cloudTimeOffset = cloudTime - windAt(options, seconds).time
    const key = [options.clock, options.minutes, options.period].join('/')
    if (key !== cycleKey) {
      cycleKey = key
      cycleStart = seconds
    }
  }
  if (options && !fallback.value) {
    if (!gpu.value) return
    gpu.value.configure(width, height, isDark.value, options)
    draw = gpu.value.draw
  } else {
    const context = canvas.value.getContext('2d')
    if (!context) return
    context.canvas.width = width
    context.canvas.height = height
    draw = options
      ? createMirror(context, isDark.value, options)
      : props.scene === 'coast'
        ? createCoast(context, isDark.value)
        : props.scene === 'yuqing'
          ? createYuqing(context, isDark.value)
          : createCity(context, isDark.value, traffic)
  }
  const overlay = options?.rain ? weather.value : undefined
  const rainfall = overlay && options && createRain(overlay, width, height, options)
  const preview = options && mirrorPreview.value
  if (preview) {
    preview.width = Math.min(880, width)
    preview.height = Math.round(preview.width * height / width)
  }
  const cycling = options?.clock === 'cycle'
  const classicMotion = options && !options.spatial && !fallback.value && options.wind > 0
    && options.cloudLight !== 'economy'
  const frameInterval = 1000 / (cycling || classicMotion ? 60 : 24)
  const previewInterval = classicMotion ? 1 / 30 - .0005 : .16
  let lastPreview = -1
  function paint() {
    draw(seconds, seconds - cycleStart)
    rainfall?.(seconds)
    if (preview && (cycling || seconds - lastPreview >= previewInterval)) {
      const thumbnail = preview.getContext('2d')
      thumbnail?.drawImage(source, 0, 0, preview.width, preview.height)
      if (overlay) thumbnail?.drawImage(overlay, 0, 0, preview.width, preview.height)
      lastPreview = seconds
    }
  }
  paint()
  if (reduced.value) return

  let last = performance.now()
  function tick(now: number) {
    if (now - last >= frameInterval - .5) {
      const delta = (cycling ? now - last : Math.min(now - last, 100)) / 1000
      seconds += delta
      if (options) cloudTime = windAt(options, seconds).time
      last = now
      paint()
    }
    frame = requestAnimationFrame(tick)
  }
  let frame = requestAnimationFrame(tick)
  cleanup(() => cancelAnimationFrame(frame))
})
</script>

<template>
  <canvas :key="String(fallback)" ref="canvas" aria-hidden="true" @webglcontextlost="useFallback" />
  <canvas v-if="scene === 'mirror' && rain" ref="weather" aria-hidden="true" />
</template>

<style scoped>
canvas {
  position: fixed;
  z-index: 0;
  inset: calc(-1 * var(--background-blur));
  width: calc(100% + 2 * var(--background-blur));
  height: calc(100% + 2 * var(--background-blur));
  filter: blur(var(--background-blur));
  pointer-events: none;
}
</style>
