<script setup lang="ts">
import { computed } from 'vue'
import { Check, Copy } from '@lucide/vue'
import { useClipboard } from '@vueuse/core'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { t, type MessageKey } from '@/i18n'
import { displayToken } from '@/session/display-case'
import { modeLabel } from '@/session/mode'
import { formatElapsed } from '@/session/progress'
import { pendingText } from '@/session/pending-text'
import { contextTenths, formatPercent } from '@/session/usage-text'

const model = server.model
const { copy, copied, text, isSupported } = useClipboard()
const used = computed(() => model.usage?.totalTokens ?? model.estimatedContextTokens)
const percent = computed(() => used.value !== null && model.contextWindow > 0
  ? contextTenths(used.value, model.contextWindow) : null)
const waiting = computed(() => model.chrome && pendingText(model.chrome.pending))
const tokenFields = ['inputTokens', 'outputTokens', 'reasoningTokens', 'totalTokens'] as const
const tokens = computed(() => tokenFields.filter(key =>
  model.cumulativeUsage?.[key] != null || model.usage?.[key] != null))

type Row = [MessageKey, string | number | null | undefined]
function available(rows: Row[]) {
  return rows.filter(([, value]) => value != null && value !== '')
}

const settings = computed(() => {
  const c = model.chrome
  return c ? available([
    ['catalog.sessions.topic', c.topic],
    ['report.field.model', c.model],
    ['report.field.provider', c.provider],
    ['report.field.mode', modeLabel(c.mode)],
    ['report.field.approval', displayToken(c.approval)],
    ['report.field.thinking', c.thinking],
    ['report.field.serviceTier', c.serviceTier],
    ['report.field.speed', c.speed],
    ['report.field.promptSet', c.promptSet],
  ]) : []
})

const cache = computed(() => {
  const c = model.cacheUsage
  return c ? available([
    ['stats.cache.rate', c.readRatePercent === null ? null : c.readRatePercent.toLocaleString(undefined, { maximumFractionDigits: 2 }) + '%'],
    ['stats.cache.reads', c.readTokens],
    ['stats.cache.writes', c.writeTokens],
    ['report.field.uncachedInputTokens', c.missTokens],
  ]) : []
})

const children = computed(() => {
  if (!model.chrome?.agentsEnabled) return null
  const running = model.children.filter(child => child.status === 'running').length
  const queued = model.children.filter(child => child.status === 'queued').length
  return t('panel.agentCounts', { running, queued })
})

const activity = computed(() => available([
  ['report.status', displayToken(model.activity)],
  ['report.field.queuedMessages', model.queue.length],
  ['panel.children', children.value],
  ['report.field.toolCalls', model.turnTools],
]))
const lastTurn = computed(() => available([
  ['report.status', model.lastTurn && displayToken(model.lastTurn.reason)],
  ['progress.elapsed', model.lastTurnElapsed === null ? null : formatElapsed(model.lastTurnElapsed)],
  ['report.field.modelCalls', model.lastTurn?.modelCalls],
  ['report.field.toolCalls', model.lastTurn?.toolCalls],
]))
const identity = computed(() => available([
  ['report.section.workspace', model.chrome?.workspace],
  ['session.id', model.sessionId],
]))
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4 divide-y text-sm tabular-nums [overflow-wrap:anywhere]">
    <section v-if="settings.length" class="pb-4">
      <dl class="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-1.5">
        <template v-for="[key, value] in settings" :key="key">
          <dt class="text-muted-foreground">{{ t(key) }}</dt>
          <dd class="text-right">{{ value }}</dd>
        </template>
      </dl>
      <p v-if="waiting" class="text-muted-foreground mt-2">{{ t('status.pending', { value: waiting }) }}</p>
    </section>
    <section v-if="model.contextWindow > 0 || used !== null" class="flex flex-col gap-2 pb-4">
      <h2 class="flex justify-between gap-2 font-medium">
        {{ t('report.section.context') }}
        <span v-if="percent !== null">{{ formatPercent(percent) }}%</span>
      </h2>
      <Progress v-if="percent !== null" :model-value="percent / 10" :aria-label="t('report.section.context')" />
      <p class="text-muted-foreground text-xs">
        {{ used?.toLocaleString() ?? '—' }}<template v-if="model.contextWindow > 0"> / {{ model.contextWindow.toLocaleString() }}</template>
      </p>
    </section>
    <section v-if="tokens.length" class="pb-4">
      <table class="w-full table-fixed text-right text-xs">
        <caption class="mb-2 text-left text-sm font-medium">{{ t('report.section.tokens') }}</caption>
        <thead class="text-muted-foreground">
          <tr><th></th><th scope="col">{{ t('report.field.session') }}</th><th scope="col">{{ t('report.field.lastRequest') }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="key in tokens" :key="key">
            <th scope="row" class="text-muted-foreground py-1 text-left font-normal">{{ t(`report.field.${key}`) }}</th>
            <td>{{ model.cumulativeUsage?.[key]?.toLocaleString() ?? '—' }}</td>
            <td>{{ model.usage?.[key]?.toLocaleString() ?? '—' }}</td>
          </tr>
        </tbody>
      </table>
    </section>
    <template v-for="group in [{ title: t('stats.cache'), rows: cache }, { title: t('report.section.activity'), rows: activity }, { title: t('panel.lastTurn'), rows: lastTurn }]" :key="group.title">
      <section v-if="group.rows.length" class="pb-4">
        <h2 class="mb-2 font-medium">{{ group.title }}</h2>
        <dl class="grid grid-cols-2 gap-x-3 gap-y-1">
          <template v-for="[key, value] in group.rows" :key="key">
            <dt class="text-muted-foreground">{{ t(key) }}</dt>
            <dd class="text-right">{{ value?.toLocaleString() }}</dd>
          </template>
        </dl>
      </section>
    </template>
    <dl v-if="identity.length" class="flex flex-col gap-2">
      <div v-for="[key, value] in identity" :key="key">
        <dt class="flex items-center justify-between font-medium">
          {{ t(key) }}
          <Button v-if="isSupported" variant="ghost" size="icon-sm" :aria-label="t('common.copy') + ' ' + t(key)" @click="copy(String(value)).catch(() => {})">
            <Check v-if="copied && text === value" /><Copy v-else />
          </Button>
        </dt>
        <dd class="text-muted-foreground font-mono text-xs select-text">{{ value }}</dd>
      </div>
    </dl>
  </div>
</template>
