<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import type { Activity } from '@/protocol/analytics'
import ActivityCalendar from './ActivityCalendar.vue'

const props = defineProps<{ rows: Activity[]; days: number; format: (n: number | null) => string }>()
const fields = ['input', 'output', 'reasoning'] as const
const labels = computed(() => ({ input: t('report.field.inputTokens'), output: t('report.field.outputTokens'), reasoning: t('report.field.reasoningTokens') }))
const totals = computed(() => {
  const result = new Map<string, Record<typeof fields[number], number | null>>()
  for (const row of props.rows) {
    const day = result.get(row.day) ?? { input: null, output: null, reasoning: null }
    for (const field of fields) {
      const value = row[field]
      if (value !== null) day[field] = (day[field] ?? 0) + value
    }
    result.set(row.day, day)
  }
  return result
})
const counts = computed(() => {
  const result = new Map<string, number>()
  for (const [day, { input, output }] of totals.value) {
    if (input !== null || output !== null) result.set(day, (input ?? 0) + (output ?? 0))
  }
  return result
})
</script>

<template>
  <ActivityCalendar v-if="counts.size" :counts="counts" :days="days"
    :title="t('analytics.dailyTokens')" :metric="t('stats.tokens')">
    <template #default="{ day }">
      <div v-if="day" class="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <span v-for="field in fields" :key="field">
          {{ labels[field] }} <b class="font-mono">{{ format(totals.get(day)?.[field] ?? null) }}</b>
        </span>
      </div>
    </template>
  </ActivityCalendar>
  <p v-else class="text-muted-foreground text-xs">{{ t('analytics.noDailyTokens') }}</p>
</template>
