<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { parseModelsReport } from '@/protocol/parse'

const props = defineProps<{ data: Record<string, unknown> }>()
const groups = computed(() => parseModelsReport(props.data))
</script>

<template>
  <p v-if="!groups" class="text-destructive">{{ t('report.models.invalid') }}</p>
  <p v-else-if="!groups.length" class="text-muted-foreground">{{ t('catalog.models.empty') }}</p>
  <div v-else class="space-y-3">
    <section v-for="group in groups" :key="group.provider" class="space-y-1.5">
      <h4 class="text-muted-foreground text-xs font-medium wrap-anywhere">{{ group.provider }}</h4>
      <ul class="space-y-1">
        <li v-for="entry in group.entries" :key="entry.model" class="flex items-start gap-2">
          <code class="min-w-0 text-xs leading-5 whitespace-pre-wrap wrap-anywhere">{{ entry.model }}</code>
          <span
            v-if="entry.current"
            class="shrink-0 rounded bg-emerald-500/10 px-1.5 text-xs leading-5 font-medium text-emerald-800 dark:text-emerald-300"
          >{{ t('catalog.models.current') }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
