<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight } from '@lucide/vue'
import { server } from '@/app/server'
import { Badge } from '@/components/ui/badge'
import { useBashFeed } from '@/composables/bash-feed'
import { parseTaskChange } from '@/protocol/parse'
import { t } from '@/i18n'
import { displayToken } from '@/session/display-case'
import CatalogPane from './CatalogPane.vue'
import TaskLog from './TaskLog.vue'

const props = defineProps<{ split?: boolean }>()
const { data, loading, failed, reload } = useBashFeed(() => true, server.loadTasks, parseTaskChange)
const open = ref<string | null>(null)
const selected = computed(() => data.value?.find(task => task.id === open.value) ?? (props.split ? data.value?.[0] : undefined))

const RUNNING = new Set(['starting', 'running'])
const variant = (status: string) => (RUNNING.has(status) ? 'default' : status === 'exited' || status === 'stopped' ? 'secondary' : 'destructive')

const when = (iso: string | null) => {
  if (!iso) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString()
}

function toggle(id: string): void {
  open.value = props.split || open.value !== id ? id : null
}
</script>

<template>
  <CatalogPane :loading="loading" :failed="failed" :empty="!data || data.length === 0" :empty-text="t('catalog.tasks.empty')" @refresh="reload">
    <template #actions>
      <span v-if="props.split" class="text-sm font-medium">{{ t('tasks.list') }}</span>
    </template>
    <div v-if="props.split" class="grid min-h-0 gap-4 lg:grid-cols-[minmax(16rem,0.9fr)_minmax(0,1.6fr)]">
      <ul class="divide-y overflow-y-auto rounded-lg border lg:max-h-[min(66dvh,36rem)]">
        <li v-for="task in data" :key="task.id">
          <button
            type="button"
            class="hover:bg-accent focus-visible:ring-ring flex min-h-16 w-full items-start gap-2 px-3 py-3 text-left outline-none focus-visible:ring-2"
            :class="selected?.id === task.id ? 'bg-accent' : ''"
            :aria-pressed="selected?.id === task.id"
            @click="toggle(task.id)"
          >
            <ChevronRight class="text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform motion-reduce:transition-none" :class="selected?.id === task.id ? 'rotate-90' : ''" />
            <span class="min-w-0 flex-1 space-y-1">
              <span class="block font-mono text-xs leading-5 break-all">{{ task.command }}</span>
              <span class="text-muted-foreground block text-xs">{{ when(task.startedUtc) }}</span>
            </span>
            <Badge :variant="variant(task.status)">{{ displayToken(task.status) }}</Badge>
          </button>
        </li>
      </ul>
      <section v-if="selected" class="flex min-h-0 min-w-0 flex-col gap-2">
        <p class="text-muted-foreground font-mono text-xs break-all">{{ selected.workingDirectory }}</p>
        <TaskLog v-if="server.can('GET /tasks/{id}/logs')" :task="selected" fill />
      </section>
      <p v-else class="text-muted-foreground rounded-lg border p-6 text-center text-sm">{{ t('tasks.select') }}</p>
    </div>
    <ul v-else class="divide-y">
      <li v-for="task in data" :key="task.id" class="py-2">
        <button
          type="button"
          class="hover:bg-accent focus-visible:ring-ring flex min-h-11 w-full items-start gap-2 rounded-md px-1 py-1.5 text-left outline-none focus-visible:ring-2"
          :aria-expanded="open === task.id"
          @click="toggle(task.id)"
        >
          <ChevronRight class="text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform motion-reduce:transition-none" :class="open === task.id ? 'rotate-90' : ''" />
          <span class="min-w-0 flex-1 space-y-1">
            <span class="block font-mono text-xs leading-5 break-all">{{ task.command }}</span>
            <span class="text-muted-foreground block text-xs">
              {{ when(task.startedUtc) }}<template v-if="task.exitCode !== null"> · {{ t('catalog.tasks.exit', { code: task.exitCode }) }}</template>
            </span>
          </span>
          <Badge :variant="variant(task.status)">{{ displayToken(task.status) }}</Badge>
        </button>
        <div v-if="open === task.id" class="space-y-2 pt-2 pl-7">
          <p class="text-muted-foreground font-mono text-xs break-all">{{ task.workingDirectory }}</p>
          <TaskLog v-if="server.can('GET /tasks/{id}/logs')" :task="task" />
        </div>
      </li>
    </ul>
  </CatalogPane>
</template>
