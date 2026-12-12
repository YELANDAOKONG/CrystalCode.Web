<script setup lang="ts">
import { BOUNDLESS_MOON, BOUNDLESS_RING } from '@/theme/themes/boundlessDarkMark'
</script>

<template>
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path :d="BOUNDLESS_RING" fill="none" stroke="var(--site-accent)" stroke-width="3" stroke-linecap="butt" />
    <path :d="BOUNDLESS_MOON" fill="var(--site-accent)" />
  </svg>
</template>
