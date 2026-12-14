<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { parseAccessReport } from '@/protocol/parse'

const props = defineProps<{ data: Record<string, unknown> }>()
const report = computed(() => parseAccessReport(props.data))
const sections = computed(() => {
  const value = report.value
  if (!value) return []
  if (value.scope === 'default') return [{ title: '', rules: value.rules }]
  const groups = [{ title: t('report.section.workspace'), rules: [value.workspace] }]
  if (value.rules.length) groups.push({ title: t('report.access.session'), rules: value.rules })
  return groups
})
</script>

<template>
  <p v-if="!report" class="text-destructive">{{ t('report.access.invalid') }}</p>
  <p v-else-if="report.scope === 'default' && !report.rules.length" class="text-muted-foreground">
    {{ t('report.access.empty') }}
  </p>
  <div v-else class="space-y-3">
    <section v-for="section in sections" :key="section.title" class="space-y-1.5">
      <h4 v-if="section.title" class="text-muted-foreground text-xs font-medium">{{ section.title }}</h4>
      <ul class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-1.5">
        <li v-for="rule in section.rules" :key="rule.path" class="col-span-2 grid grid-cols-subgrid items-start">
          <span
            class="rounded px-1.5 text-center text-xs leading-5 font-medium"
            :class="rule.mode === 'read'
              ? 'bg-sky-500/10 text-sky-800 dark:text-sky-300'
              : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'"
          >{{ rule.mode === 'read' ? t('report.access.read') : t('report.access.write') }}</span>
          <code class="text-xs leading-5 whitespace-pre-wrap wrap-anywhere">{{ rule.path }}</code>
        </li>
      </ul>
    </section>
    <p v-if="report.scope === 'session'" class="text-muted-foreground border-t pt-2 text-xs wrap-anywhere">
      {{ report.description }}
    </p>
  </div>
</template>
