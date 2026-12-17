<script setup lang="ts">
import { useDocumentVisibility, useMediaQuery } from '@vueuse/core'
import { onMounted, onUnmounted, ref, watchEffect } from 'vue'
import { isDark } from '@/theme/theme'
import { createBayTraffic } from './bay-traffic'
import { createMirror } from './pride-mirror'
import { createCoast } from './pride-coast'
import { createCity } from './pride-city'

const props = defineProps<{ scene: 'city' | 'coast' | 'mirror' }>()
const canvas = ref<HTMLCanvasElement>()
const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
const visibility = useDocumentVisibility()
const size = ref({ width: 0, height: 0 })
let observer: ResizeObserver | undefined
const traffic = createBayTraffic()
let seconds = 0

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (!entry) return
    const { width, height } = entry.contentRect
    // Limit the cost of the full-screen blur on large and high-density screens.
    const scale = Math.min(window.devicePixelRatio, 2, Math.sqrt(2100000 / (width * height)))
    size.value = { width: Math.round(width * scale), height: Math.round(height * scale) }
  })
  if (canvas.value) observer.observe(canvas.value)
})
onUnmounted(() => observer?.disconnect())

watchEffect((cleanup) => {
  const { width, height } = size.value
  const context = canvas.value?.getContext('2d')
  if (!context || !width || !height || visibility.value !== 'visible') return
  context.canvas.width = width
  context.canvas.height = height
  const draw = props.scene === 'mirror'
    ? createMirror(context, isDark.value)
    : props.scene === 'coast'
      ? createCoast(context, isDark.value)
      : createCity(context, isDark.value, traffic)
  if (reduced.value) return draw(seconds)
  draw(seconds)

  let last = performance.now()
  function tick(now: number) {
    if (now - last >= 1000 / 24) {
      seconds += Math.min(now - last, 100) / 1000
      last = now
      draw(seconds)
    }
    frame = requestAnimationFrame(tick)
  }
  let frame = requestAnimationFrame(tick)
  cleanup(() => cancelAnimationFrame(frame))
})
</script>

<template>
  <canvas ref="canvas" aria-hidden="true" />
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
