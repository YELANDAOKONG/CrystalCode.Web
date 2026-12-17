<script setup lang="ts">
import { SKY_MARK, type SkySpinnerStyle } from '@/theme/themes/sky-mirror'

defineProps<{ variant: SkySpinnerStyle }>()
</script>

<template>
  <svg viewBox="0 0 32 32" class="sky-spinner" :data-style="variant" aria-hidden="true"
    fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">
    <g v-if="variant === 'ripple'">
      <path d="M16 3Q7 13 16 14Q25 13 16 3Z" fill="currentColor" stroke="none" />
      <ellipse class="ring" cx="16" cy="22" rx="13" ry="5" />
      <ellipse class="ring" cx="16" cy="22" rx="7" ry="2.5" />
    </g>
    <g v-else-if="variant === 'orbit'" class="orbit" fill="currentColor" stroke="none">
      <path v-for="angle in [0, 120, 240]" :key="angle" :transform="`rotate(${angle} 16 16)`"
        d="M16 0Q17 5 22 6Q17 7 16 12Q15 7 10 6Q15 5 16 0Z" />
    </g>
    <path v-else :class="variant" :d="SKY_MARK" />
  </svg>
</template>

<style scoped>
.sky-spinner {
  color: var(--site-accent);
}

@media (prefers-reduced-motion: no-preference) {
  .drift { animation: drift 2.4s ease-in-out infinite alternate; }
  .breathe { transform-origin: center; animation: breathe 1.4s ease-in-out infinite alternate; }
  .orbit { transform-origin: center; animation: orbit 2.6s linear infinite; }
  .ring { transform-origin: 16px 22px; animation: ripple 1.8s ease-out infinite; }
  .ring:last-child { animation-delay: -.9s; }
}

@keyframes drift {
  from { transform: translate(-2px, 1px); }
  to { transform: translate(2px, -2px); }
}
@keyframes breathe {
  from { opacity: .55; transform: scale(.75); }
  to { opacity: 1; transform: scale(1.06); }
}
@keyframes orbit {
  to { transform: rotate(360deg); }
}
@keyframes ripple {
  from { opacity: 1; transform: scale(.36); }
  to { opacity: 0; transform: scale(1.1); }
}
</style>
