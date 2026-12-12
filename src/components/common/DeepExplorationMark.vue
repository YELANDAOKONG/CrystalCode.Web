<script setup lang="ts">
import { DEEP_EXPLORATION_STAR } from '@/theme/themes/deepExplorationMark'
</script>

<template>
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path :d="DEEP_EXPLORATION_STAR" fill="none" stroke="var(--site-accent)" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter" />
  </svg>
</template>
