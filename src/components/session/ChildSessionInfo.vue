<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import type { ChildSummary } from '@/protocol/types'

const props = defineProps<{ summary: ChildSummary }>()
const number = new Intl.NumberFormat()
const usage = computed(() => props.summary.cumulativeUsage ?? props.summary.usage)
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <section class="flex flex-col gap-2">
      <h3 class="text-sm font-medium">{{ t('child.details') }}</h3>
      <dl class="text-muted-foreground grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs">
        <template v-if="summary.model.model">
          <dt>{{ t('child.model') }}</dt>
          <dd class="wrap-anywhere">{{ [summary.model.provider, summary.model.model, summary.model.thinking].filter(Boolean).join(' · ') }}</dd>
        </template>
        <template v-if="summary.tools.length">
          <dt>{{ t('child.tools') }}</dt>
          <dd class="font-mono wrap-anywhere">{{ summary.tools.join(', ') }}</dd>
        </template>
        <template v-if="usage">
          <dt>{{ t('child.usage') }}</dt>
          <dd class="tabular-nums wrap-anywhere">{{ number.format(usage.inputTokens) }} IN / {{ number.format(usage.outputTokens) }} OUT</dd>
        </template>
        <dt>{{ t('session.id') }}</dt>
        <dd class="font-mono break-all select-text">{{ summary.id }}</dd>
      </dl>
      <p class="text-muted-foreground text-xs">{{ t('panel.children.calls', { model: summary.modelCalls, tool: summary.toolCalls }) }}</p>
    </section>
    <section v-if="summary.notes.length" class="flex flex-col gap-2">
      <h3 class="text-sm font-medium">{{ t('child.notes') }}</h3>
      <ul class="text-muted-foreground flex list-disc flex-col gap-2 pl-5 text-sm">
        <li v-for="(note, index) in summary.notes" :key="index" class="wrap-anywhere whitespace-pre-wrap">{{ note }}</li>
      </ul>
    </section>
  </div>
</template>
