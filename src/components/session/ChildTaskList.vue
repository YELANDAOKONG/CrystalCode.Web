<script setup lang="ts">
import { Circle, CircleCheck, CircleDot, CircleX } from '@lucide/vue'
import { t, type MessageKey } from '@/i18n'
import { displayToken } from '@/session/display-case'
import type { Todo } from '@/protocol/types'

withDefaults(defineProps<{ todos: Todo[]; card?: boolean }>(), { card: true })

const KNOWN_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'] as const

function statusLabel(status: string): string {
  return (KNOWN_STATUSES as readonly string[]).includes(status) ? t(`todo.status.${status}` as MessageKey) : displayToken(status)
}

function isKnownStatus(status: string): boolean {
  return (KNOWN_STATUSES as readonly string[]).includes(status)
}
</script>

<template>
  <section :class="card ? 'bg-card/90 rounded-lg border p-3' : ''">
    <h3 class="mb-2 text-sm font-medium">{{ t('child.tasks') }}</h3>
    <p v-if="!todos.length" class="text-muted-foreground text-sm">{{ t('panel.todos.empty') }}</p>
    <ul v-else class="flex flex-col gap-2.5 text-sm">
      <li v-for="todo in todos" :key="todo.id" class="relative flex items-start gap-2.5">
        <CircleCheck v-if="todo.status === 'completed'" class="text-ok mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <CircleDot v-else-if="todo.status === 'in_progress'" class="text-ring mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <CircleX v-else-if="todo.status === 'cancelled'" class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <Circle v-else-if="todo.status === 'pending'" class="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span v-if="isKnownStatus(todo.status)" class="sr-only">{{ statusLabel(todo.status) }}:</span>
        <span v-else class="text-muted-foreground w-24 shrink-0 text-xs leading-5">{{ statusLabel(todo.status) }}</span>
        <span
          class="min-w-0 wrap-anywhere"
          :class="{
            'text-muted-foreground': todo.status === 'completed' || todo.status === 'cancelled',
            'line-through': todo.status === 'cancelled',
          }"
        >
          {{ todo.content }}
        </span>
      </li>
    </ul>
  </section>
</template>
