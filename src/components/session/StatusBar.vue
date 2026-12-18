<script setup lang="ts">
import { showSessionPanel } from '@/composables/session-panel'
import { computed } from 'vue'
import { server } from '@/app/server'
import { t } from '@/i18n'
import { displayToken } from '@/session/display-case'
import { pendingText } from '@/session/pending-text'
import { contextTenths, formatContextUsed, formatCount, formatWindow } from '@/session/usage-text'

const emit = defineEmits<{ openSession: [] }>()
const model = server.model

// The built-in status line of the terminal. The server sends `statusFields`
// only when the operator turned the custom status line on.
const tokens = computed(() => model.cumulativeUsage ?? model.usage)

// CTX is the last call's total over the window, `--` until a call returns.
const contextTokens = computed(() => model.usage?.totalTokens ?? model.estimatedContextTokens ?? null)
const contextLabel = computed(() => formatContextUsed(contextTokens.value, model.contextWindow))

// Colour steps match the terminal: 60% amber, 80% red.
const contextClass = computed(() => {
  const used = contextTokens.value
  if (used === null) return ''
  const percent = contextTenths(used, model.contextWindow) / 10
  if (percent >= 80) return 'text-destructive'
  return percent >= 60 ? 'text-warn' : ''
})

// Settings chosen during a turn wait for the next one. Show them the way the
// terminal's status bar does, so the operator sees they were recorded.
const waiting = computed(() => (model.chrome ? pendingText(model.chrome.pending) : ''))

// The terminal capitalises the stop reason like any other token.
const lastTurn = computed(() => (model.lastTurn ? displayToken(model.lastTurn.reason) : ''))
</script>

<template>
  <footer class="acrylic-panel text-muted-foreground flex shrink-0 flex-wrap gap-x-4 gap-y-1 border-t px-4 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] text-xs">
    <template v-if="model.statusFields.length">
      <span v-for="field in model.statusFields" :key="field.name">{{ field.text }}</span>
    </template>
    <template v-else>
      <template v-if="model.chrome">
        <span v-if="model.chrome.approval">{{ displayToken(model.chrome.approval) }}</span>
        <span v-if="model.chrome.serviceTier">{{ model.chrome.serviceTier }}</span>
        <span v-if="model.chrome.speed">{{ model.chrome.speed }}</span>
      </template>
      <component
        :is="showSessionPanel ? 'button' : 'span'"
        :type="showSessionPanel ? 'button' : undefined"
        :class="showSessionPanel ? 'flex flex-wrap gap-x-4 gap-y-1 hover:text-foreground focus-visible:ring-2 rounded-sm cursor-pointer' : 'contents'"
        :title="showSessionPanel ? t('settings.sessionPanel') : undefined"
        @click="showSessionPanel && emit('openSession')"
      >
        <span v-if="model.contextWindow">{{ t('status.context.window', { window: formatWindow(model.contextWindow) }) }}</span>
        <span :class="contextClass">{{ contextLabel }}</span>
        <span v-if="tokens">{{ formatCount(tokens.inputTokens) }} IN / {{ formatCount(tokens.outputTokens) }} OUT</span>
      </component>
      <span v-if="model.queue.length">{{ t('status.queued', { count: model.queue.length }) }}</span>
    </template>
    <span v-if="waiting">{{ t('status.pending', { value: waiting }) }}</span>
    <span v-if="model.lastTurn">{{ t('status.turn', { reason: lastTurn }) }}</span>
    <span v-if="model.sessionId" class="ml-auto max-w-full text-right">
      {{ t('session.id') }}: <span class="select-text break-all font-mono">{{ model.sessionId }}</span>
    </span>
  </footer>
</template>
