<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, ChevronRight, Copy } from '@lucide/vue'
import { useClipboard } from '@vueuse/core'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { fields, fold, groups, layout, visible, type Group } from '@/composables/session-layout'
import { t, type MessageKey } from '@/i18n'
import { displayToken } from '@/session/display-case'
import { modeLabel } from '@/session/mode'
import { activityLabel, formatElapsed } from '@/session/progress'
import { pendingText } from '@/session/pending-text'
import { contextTenths } from '@/session/usage-text'

const model = server.model
const { copy, copied, text, isSupported } = useClipboard()
const now = ref(performance.now())
watch(() => model.turnStartedAt, (start, _, cleanup) => {
  if (start === null) return
  now.value = performance.now()
  const timer = setInterval(() => { now.value = performance.now() }, 1000)
  cleanup(() => clearInterval(timer))
}, { immediate: true })

const children = computed(() => {
  if (!model.chrome?.agentsEnabled) return null
  const running = model.children.filter(child => child.status === 'running').length
  const queued = model.children.filter(child => child.status === 'queued').length
  return t('panel.agentCounts', { running, queued })
})

function date(value?: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return null
  return new Date(value).toLocaleString()
}
function number(value?: number | null, suffix = '') {
  return value == null ? null : value.toLocaleString(undefined, { maximumFractionDigits: 2 }) + suffix
}
function ratio(used: number, total: number) {
  return t('panel.countOfTotal', { used: used.toLocaleString(), total: total.toLocaleString() })
}
type Cell = string | number | undefined | null
type Values = { [G in Group]: { [K in keyof typeof fields[G]]: Cell } }
const context = computed(() => {
  const stats = model.sessionStats?.context
  const used = stats ? stats.usedTokens : model.usage?.totalTokens ?? model.estimatedContextTokens
  const capacity = stats ? stats.capacity : model.contextWindow
  const percent = stats ? stats.usedPercent : used != null && capacity ? contextTenths(used, capacity) / 10 : null
  const usage = used != null || capacity ? [number(used) ?? '—', capacity ? number(capacity) : null].filter(Boolean).join(' / ') : null
  const chrome = model.chrome
  const limit = chrome?.compactionLimit
  const estimate = model.estimatedContextTokens
  const contextTokens = estimate ?? used
  const headroom = limit != null && contextTokens != null ? number(Math.max(0, limit - contextTokens)) : null
  return {
    percent: number(percent, '%'), progress: percent, usage: stats?.estimated && usage ? '≈ ' + usage : usage,
    remaining: stats?.remainingTokens, remainingPercent: number(stats?.remainingPercent, '%'),
    estimator: chrome?.tokenEstimator,
    compactionLimit: number(limit),
    compactionHeadroom: headroom != null && (estimate != null || stats?.estimated) ? '≈ ' + headroom : headroom,
  }
})

const tables = computed(() => {
  const s = model.sessionStats
  const cumulative = s ? s.cumulative : model.cumulativeUsage
  const last = s ? s.lastRequest : model.usage
  function tokens(value: typeof cumulative) {
    return {
      inputTokens: value?.inputTokens, outputTokens: value?.outputTokens,
      reasoningTokens: value?.reasoningTokens, totalTokens: value?.totalTokens,
    }
  }
  function cache(value: typeof model.cacheUsage) {
    return {
      requestCount: value?.requestCount, inputTokens: value?.inputTokens,
      readRatePercent: number(value?.readRatePercent, '%'), missRatePercent: number(value?.missRatePercent, '%'),
      readTokens: value?.readTokens, writeTokens: value?.writeTokens, missTokens: value?.missTokens,
      comparableRequests: value?.comparableRequests,
    }
  }
  return {
    tokens: [tokens(cumulative), tokens(last)],
    cache: [cache(s ? s.cumulative.cache : model.cacheUsage), cache(s?.lastRequest.cache ?? null)],
  } as const
})

const sections = computed(() => {
  const c = model.chrome
  const s = model.sessionStats
  const { modelBudget, toolBudget, attachmentUploads } = model
  const values: Values = {
    settings: {
      topic: c?.topic, model: c?.model, provider: c?.provider, mode: c && modeLabel(c.mode),
      approval: c && displayToken(c.approval), thinking: c?.thinking, tier: c?.serviceTier,
      speed: c?.speed, prompt: c?.promptSet, pending: c && pendingText(c.pending),
    },
    context: context.value,
    tokens: tables.value.tokens[0],
    cache: tables.value.cache[0],
    activity: {
      status: activityLabel(model.step, model.interactions),
      elapsed: model.turnStartedAt === null ? null : formatElapsed(now.value - model.turnStartedAt),
      queued: model.queue.length, children: children.value, calls: model.turnTools,
      modelBudget: modelBudget && ratio(modelBudget.used, modelBudget.limit),
      toolBudget: toolBudget && ratio(toolBudget.used, toolBudget.limit),
    },
    last: {
      reason: model.lastTurn && displayToken(model.lastTurn.reason),
      elapsed: model.lastTurn?.elapsedMilliseconds == null ? null : formatElapsed(model.lastTurn.elapsedMilliseconds),
      models: model.lastTurn?.modelCalls, calls: model.lastTurn?.toolCalls,
    },
    totals: { started: date(s?.startedUtc), turns: s?.turns, models: s?.modelCalls, calls: s?.toolCalls },
    performance: {
      first: number(s?.performance.firstTokenMs, ' ms'), duration: number(s?.performance.durationMs, ' ms'),
      rate: number(s?.performance.outputTokensPerSecond, ' tok/s'),
      average: number(s?.performance.averageOutputTokensPerSecond, ' tok/s'), retries: s?.performance.retries,
    },
    tools: {
      rate: number(s?.tools.successRatePercent, '%'), succeeded: s?.tools.succeeded,
      failed: s?.tools.failed, rejected: s?.tools.rejected,
    },
    compaction: {
      count: s?.compaction.count, completed: date(s?.compaction.lastCompletedUtc),
      duration: number(s?.compaction.lastDurationMs, ' ms'),
    },
    attachments: { uploadReuse: attachmentUploads && ratio(attachmentUploads.reused, attachmentUploads.total) },
    identity: { workspace: c?.workspace, id: model.sessionId },
  }
  return layout.value.order.flatMap(group => {
    const labels: Record<string, MessageKey> = fields[group]
    const cells: Record<string, Cell> = values[group]
    const request: Record<string, Cell> | null = group === 'tokens' || group === 'cache' ? tables.value[group][1] : null
    const rows = Object.entries(labels).flatMap(([key, label]) => {
      if (!visible(group, key)) return []
      const value = cells[key]?.toLocaleString()
      const last = request?.[key]?.toLocaleString()
      return value || last ? [{ key, label, value, last }] : []
    })
    const collapsed = layout.value.folding && layout.value.collapsed.includes(group)
    return rows.length ? [{ group, rows, collapsed, compare: group === 'tokens' || rows.some(row => row.last) }] : []
  })
})
</script>

<template>
  <div class="flex min-w-0 flex-col gap-3 text-sm tabular-nums [overflow-wrap:anywhere]">
    <p v-if="!sections.length" class="text-muted-foreground">{{ t('panel.empty') }}</p>
    <section v-for="{ group, rows, collapsed, compare } in sections" :key="group" class="border-b pb-3 last:border-0">
      <h2 class="font-medium">
        <button v-if="layout.folding" type="button" :aria-expanded="!collapsed" class="hover:text-primary flex w-full items-center gap-1 rounded-sm py-1 focus-visible:ring-2" @click="fold(group)">
          <ChevronRight class="size-4" :class="{ 'rotate-90': !collapsed }" />{{ t(groups[group]) }}
        </button>
        <span v-else>{{ t(groups[group]) }}</span>
      </h2>
      <template v-if="!collapsed">
        <div v-if="group === 'context'" class="mt-2 flex flex-col gap-1.5">
          <template v-for="row in rows" :key="row.key">
            <Progress v-if="row.key === 'progress'" :model-value="Math.min(100, Math.max(0, context.progress ?? 0))" :aria-label="t(groups.context)" />
            <div v-else class="flex justify-between gap-2">
              <span class="text-muted-foreground">{{ t(row.label) }}</span><span class="text-right">{{ row.value }}</span>
            </div>
          </template>
        </div>
        <table v-else-if="compare" :aria-label="t(groups[group])" class="mt-2 w-full table-fixed text-right text-xs">
          <thead class="text-muted-foreground">
            <tr><th></th><th scope="col">{{ t('report.field.session') }}</th><th scope="col">{{ t('report.field.lastRequest') }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.key">
              <th scope="row" class="text-muted-foreground py-1 text-left font-normal">{{ t(row.label) }}</th>
              <td>{{ row.value ?? '—' }}</td><td>{{ row.last ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
        <dl v-else-if="group === 'identity'" class="mt-2 flex flex-col gap-2">
          <div v-for="row in rows" :key="row.key">
            <dt class="flex items-center justify-between">
              {{ t(row.label) }}
              <Button v-if="isSupported && row.value" variant="ghost" size="icon-sm" :aria-label="t('common.copy') + ' ' + t(row.label)" @click="copy(row.value).catch(() => {})">
                <Check v-if="copied && text === row.value" /><Copy v-else />
              </Button>
            </dt>
            <dd class="text-muted-foreground font-mono text-xs select-text">{{ row.value }}</dd>
          </div>
        </dl>
        <dl v-else class="mt-2 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-1.5">
          <template v-for="row in rows" :key="row.key">
            <dt class="text-muted-foreground">{{ t(row.label) }}</dt>
            <dd class="text-right">{{ row.value }}</dd>
          </template>
        </dl>
      </template>
    </section>
  </div>
</template>
