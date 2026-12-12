<script setup lang="ts">
import { EMBER_CELL, EMBER_PIXELS } from '@/theme/themes/emberCurrentMark'
</script>

<template>
  <svg viewBox="0 0 32 32" aria-hidden="true" fill="var(--site-accent)">
    <rect v-for="pixel in EMBER_PIXELS" :key="`${pixel.x}-${pixel.y}`" :x="pixel.x" :y="pixel.y" :width="EMBER_CELL" :height="EMBER_CELL" :opacity="pixel.opacity" />
  </svg>
</template>
