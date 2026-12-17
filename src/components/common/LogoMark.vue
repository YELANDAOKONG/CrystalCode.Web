<script setup lang="ts">
import { SKY_MARK } from '@/theme/themes/sky-mirror'
import { useId } from 'vue'
import { LOOP, LOOP_ANGLES, STARS } from '@/theme/themes/product-marks'
import { FRONTIER_ANGLES, FRONTIER_RAYS } from '@/theme/themes/frontier-mark'
import { useTheme } from '@/theme/theme'
import BoundlessDarkMark from './BoundlessDarkMark.vue'
import EmberCurrentMark from './EmberCurrentMark.vue'
import DeepExplorationMark from './DeepExplorationMark.vue'
import DeepSeaMark from './DeepSeaMark.vue'
import InkMark from './InkMark.vue'
import LavenderMark from './LavenderMark.vue'
import NarutomakiMark from './NarutomakiMark.vue'

const props = defineProps<{ crystal?: boolean }>()
const { theme, activeMark } = useTheme()
const gradient = useId()
const ANGLES = [0, 72, 144, 216, 288]
</script>

<template>
  <svg v-if="theme === 'frontier-intelligence' && activeMark && !props.crystal" viewBox="0 0 32 32" class="size-6" aria-hidden="true" fill="var(--site-accent)">
    <path v-for="angle in FRONTIER_ANGLES" :key="angle" :transform="`rotate(${angle} 16 16)`" :d="FRONTIER_RAYS" />
  </svg>
  <svg v-else-if="theme === 'open-intelligence' && activeMark && !props.crystal" viewBox="0 0 32 32" class="size-6" aria-hidden="true" fill="none" stroke="var(--site-accent)" stroke-width="3" stroke-linecap="round">
    <path v-for="angle in LOOP_ANGLES" :key="angle" :transform="`rotate(${angle} 16 16)`" :d="LOOP" />
  </svg>
  <svg v-else-if="theme === 'twin-stars' && activeMark && !props.crystal" viewBox="0 0 32 32" class="size-6" aria-hidden="true">
    <defs>
      <linearGradient :id="gradient" x2="1" y2="1">
        <stop stop-color="var(--star-blue)" />
        <stop offset="1" stop-color="var(--star-violet)" />
      </linearGradient>
    </defs>
    <path :d="STARS" :fill="`url(#${gradient})`" />
  </svg>
  <DeepSeaMark v-else-if="theme === 'deep-sea-thought' && activeMark && !props.crystal" class="size-6" />
  <DeepExplorationMark v-else-if="theme === 'deep-exploration' && activeMark && !props.crystal" class="size-6" />
  <BoundlessDarkMark v-else-if="theme === 'boundless-dark' && activeMark && !props.crystal" class="size-6" />
  <EmberCurrentMark v-else-if="theme === 'ember-current' && activeMark && !props.crystal" class="size-6" />
  <svg v-else-if="theme === 'sky-mirror' && !props.crystal" viewBox="0 0 32 32" class="size-6" aria-hidden="true">
    <path :d="SKY_MARK" fill="none" stroke="var(--site-accent)" stroke-width="2.4" stroke-linecap="round" />
  </svg>
  <NarutomakiMark v-else-if="theme === 'pride' && !props.crystal" class="size-6" />
  <InkMark v-else-if="theme === 'ink' && !props.crystal" class="size-6" />
  <LavenderMark v-else-if="theme === 'lavender' && !props.crystal" class="size-6" />
  <svg v-else-if="theme === 'sakura' && !props.crystal" viewBox="0 0 32 32" aria-hidden="true" class="size-6" fill="none" stroke="currentColor">
    <path v-for="angle in ANGLES" :key="angle" :transform="`rotate(${angle} 16 16)`" d="M16 16C12 12.2 10.8 7.4 13.6 4.8L16 6.6 18.4 4.8C21.2 7.4 20 12.2 16 16Z" stroke-width="1.4" stroke-linejoin="round" />
    <circle cx="16" cy="16" r="1.7" fill="currentColor" stroke="none" />
  </svg>
  <svg v-else viewBox="0 0 32 32" aria-hidden="true" class="size-6" fill="none" stroke="currentColor">
    <path d="M16 4.5 27.5 16 16 27.5 4.5 16Z" stroke-width="1.5" stroke-linejoin="round" />
    <g fill="currentColor" stroke="none">
      <circle cx="16" cy="4.5" r="1.6" />
      <circle cx="27.5" cy="16" r="1.6" />
      <circle cx="16" cy="27.5" r="1.6" />
      <circle cx="4.5" cy="16" r="1.6" />
    </g>
  </svg>
</template>
