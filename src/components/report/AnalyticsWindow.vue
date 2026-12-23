<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useStorage } from '@vueuse/core'
import { CalendarDays, Layers, RefreshCw, SlidersHorizontal } from '@lucide/vue'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { server } from '@/app/server'
import { t } from '@/i18n'
import type { Activity, AnalyticsQuery } from '@/protocol/analytics'
import type { StatsReport } from '@/protocol/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Spinner } from '@/components/ui/spinner'
import ActivityCalendar from './ActivityCalendar.vue'
import DailyTokens from './DailyTokens.vue'

const open = defineModel<boolean>('open', { required: true })
const tabs = { overview: 'turn', activity: 'turn', usage: 'request', tools: 'tool', performance: 'round' } as const
const tab = ref<keyof typeof tabs>('overview')
const scope = ref<AnalyticsQuery['scope']>('current')
const days = ref(30)
const heat = useStorage('analytics.heat', true)
const ranking = useStorage('analytics.ranking', true)
const compact = useStorage('analytics.compact', false)
const refresh = ref(0)
const report = shallowRef<StatsReport>()
const rows = shallowRef<Activity[]>([])
const total = ref(0)
const busy = ref(false)
const failed = ref(false)
const kind = computed(() => tabs[tab.value])
let controller: AbortController | undefined

async function load() {
  if (!controller || busy.value) return
  const signal = controller.signal
  busy.value = true
  failed.value = false
  const page = await server.loadAnalytics({ scope: scope.value, days: days.value, kind: kind.value }, rows.value.length, signal)
  if (signal.aborted) return
  busy.value = false
  if (!page || (!page.rows.length && page.total > rows.value.length)) {
    failed.value = true
    return
  }
  report.value = page.report
  total.value = page.total
  rows.value = rows.value.concat(page.rows)
}

watch([open, scope, days, kind, refresh, () => server.model.sessionId], (_, __, cleanup) => {
  rows.value = []
  total.value = 0
  report.value = undefined
  busy.value = false
  failed.value = false
  if (!open.value) return
  const request = new AbortController()
  controller = request
  cleanup(() => request.abort())
  void load()
}, { immediate: true })

const format = computed(() => new Intl.NumberFormat(compact.value ? 'en-US' : undefined, { notation: compact.value ? 'compact' : 'standard', maximumFractionDigits: 1 }))
function number(n: number | null) {
  return n === null ? t('stats.unknown') : format.value.format(n)
}
const metrics = computed(() => {
  const r = report.value
  if (!r) return []
  return [
    [t('report.stats.sessions'), number(r.sessions)], [t('report.field.userTurns'), number(r.userTurns)],
    [t('stats.tokens'), number(r.totalTokens)], [t('report.field.toolCalls'), number(r.toolCalls)],
  ]
})
const charts = computed(() => {
  const r = report.value
  if (!r) return []
  const cache = r.cacheUsage
  const rate = cache?.readRatePercent
  const sum = (r.inputTokens ?? 0) + (r.outputTokens ?? 0)
  const share = sum && r.inputTokens !== null && r.outputTokens !== null ? 100 * r.inputTokens / sum : null
  return [
    { title: t('stats.tokens'), percent: share, color: 'var(--chart-1)', track: 'var(--chart-2)',
      rows: [[t('report.field.inputTokens'), number(r.inputTokens)], [t('report.field.outputTokens'), number(r.outputTokens)]] },
    { title: t('stats.cache.rate'), percent: rate, color: 'var(--chart-2)', track: 'var(--muted)',
      rows: [[t('stats.cache.reads'), number(cache?.readTokens ?? null)], [t('stats.cache.writes'), number(cache?.writeTokens ?? null)]] },
  ].filter(chart => chart.percent != null)
})
const daily = computed(() => {
  const counts = new Map<string, number>()
  for (const row of rows.value) counts.set(row.day, (counts.get(row.day) ?? 0) + row.count)
  return counts
})
const longest = computed(() => {
  let previous = -Infinity, current = 0, best = 0
  for (const day of [...daily.value.keys()].sort()) {
    const date = Date.parse(day)
    current = date - previous === 86400000 ? current + 1 : 1
    previous = date
    best = Math.max(best, current)
  }
  return best
})
const metric = computed(() => ({ turn: t('report.field.userTurns'), request: t('analytics.requests'), tool: t('report.field.toolCalls'), round: t('report.field.modelCalls') })[kind.value])
const model = (r: Activity) => [r.provider, r.model].filter(Boolean).join(' / ')
function group(title: string, key: (row: Activity) => string | null, field: 'count' | 'input' | 'output' | 'reasoning' | 'ticks' = 'count') {
  const sums = new Map<string, { value: number; samples: number }>()
  for (const row of rows.value) {
    const value = row[field]
    if (value === null || (field === 'ticks' && !row.samples)) continue
    const label = key(row) || t('stats.unknown')
    const sum = sums.get(label) ?? { value: 0, samples: 0 }
    sum.value += value
    sum.samples += row.samples
    sums.set(label, sum)
  }
  const items = Array.from(sums, ([label, sum]) => ({ label, value: field === 'ticks' ? sum.value / sum.samples / 10000 : sum.value }))
    .sort((a, b) => b.value - a.value).slice(0, 10)
  return { title, items, peak: items[0]?.value || 1 }
}
const groups = computed(() => {
  switch (tab.value) {
    case 'usage': return [group(metric.value, model), group(t('report.field.inputTokens'), model, 'input'),
      group(t('report.field.outputTokens'), model, 'output'), group(t('report.field.reasoningTokens'), model, 'reasoning')]
    case 'tools': return [group(metric.value, r => r.name), group(t('analytics.outcome'), r => r.outcome)]
    case 'performance': return [group(t('analytics.latency'), model, 'ticks'), group(metric.value, model)]
    case 'activity': return [group(metric.value, r => r.day), group(t('analytics.workspace'), r => r.workspace)]
    default: {
      const tools = report.value?.topTools ?? []
      return [group(metric.value, r => r.day), { title: t('stats.tools'), peak: tools[0]?.count || 1,
        items: tools.map(tool => ({ label: tool.name, value: tool.count })) }]
    }
  }
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex h-[min(92dvh,50rem)] w-[min(56rem,96vw)] max-w-[96vw] flex-col gap-3 overflow-hidden p-4 sm:max-w-[96vw] sm:p-6 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0">
      <div class="flex flex-wrap items-center gap-2 pr-8">
        <DialogTitle class="mr-auto">{{ t('analytics.title') }}</DialogTitle>
        <div class="order-3 flex w-full shrink-0 gap-2 lg:order-0 lg:w-auto">
          <Select v-model="scope">
            <SelectTrigger class="min-w-0 flex-1 lg:flex-none" :aria-label="t('analytics.workspace')"><Layers class="hidden sm:block" /><SelectValue /></SelectTrigger>
            <SelectContent><SelectGroup>
              <SelectItem value="session">{{ t('analytics.session') }}</SelectItem>
              <SelectItem value="current">{{ t('stats.scope.workspace') }}</SelectItem>
              <SelectItem value="all">{{ t('stats.scope.all') }}</SelectItem>
            </SelectGroup></SelectContent>
          </Select>
          <Select v-model="days">
            <SelectTrigger class="min-w-0 flex-1 lg:flex-none" :aria-label="t('analytics.range')"><CalendarDays class="hidden sm:block" /><SelectValue /></SelectTrigger>
            <SelectContent><SelectGroup>
              <SelectItem v-for="n in [7, 30, 90, 365]" :key="n" :value="n">{{ t('analytics.days', { days: String(n) }) }}</SelectItem>
              <SelectItem :value="0">{{ t('analytics.all') }}</SelectItem>
            </SelectGroup></SelectContent>
          </Select>
        </div>
        <Button variant="ghost" size="icon" :aria-label="t('catalog.refresh')" @click="refresh++"><RefreshCw /></Button>
        <Popover>
          <PopoverTrigger as-child><Button variant="outline" size="icon" :aria-label="t('analytics.custom')"><SlidersHorizontal /></Button></PopoverTrigger>
          <PopoverContent align="end" class="grid gap-4 text-sm">
            <label>{{ t('analytics.heat') }}<Switch v-model="heat" /></label>
            <label>{{ t('analytics.ranking') }}<Switch v-model="ranking" /></label>
            <label>{{ t('analytics.compact') }}<Switch v-model="compact" /></label>
          </PopoverContent>
        </Popover>
      </div>
      <Tabs v-model="tab" class="min-h-0 min-w-0 flex-1">
        <TabsList class="h-auto w-full shrink-0 flex-wrap justify-start">
          <TabsTrigger v-for="(label, id) in { overview: t('stats.overview'), activity: t('analytics.activity'), usage: t('stats.tokens'), tools: t('stats.tools'), performance: t('analytics.performance') }" :key="id" :value="id" class="min-h-11 md:min-h-8">{{ label }}</TabsTrigger>
        </TabsList>
      <TabsContent :key="tab" :value="tab" class="grid min-h-0 min-w-0 grid-cols-1 content-start gap-4 overflow-y-auto [scrollbar-gutter:stable]">
      <DialogDescription class="text-xs">{{ t('analytics.note') }}</DialogDescription>
      <div v-if="busy || failed || rows.length < total" role="status" class="flex flex-wrap items-center gap-2 text-sm">
        <template v-if="busy"><Spinner />{{ t('analytics.loading') }}</template>
        <span v-if="failed">{{ t('catalog.failed') }}</span>
        <span v-if="rows.length < total">{{ t('analytics.partial') }} · {{ rows.length }} / {{ total }}</span>
        <Button v-if="!busy" variant="outline" size="sm" @click="load">{{ failed ? t('catalog.refresh') : t('analytics.more') }}</Button>
      </div>
      <template v-if="report">
        <dl class="grid grid-cols-2 gap-4 border-y py-4 sm:grid-cols-4">
          <div v-for="[label, value] in metrics" :key="label">
            <dt class="text-muted-foreground text-xs">{{ label }}</dt>
            <dd class="mt-1 font-mono text-xl tracking-tight break-all sm:text-2xl">{{ value }}</dd>
          </div>
        </dl>
        <DailyTokens v-if="tab === 'usage'" :rows="rows" :days="days" :format="number" />
        <div v-if="charts.length && (tab === 'overview' || tab === 'usage' || !rows.length)" class="grid gap-4 md:grid-cols-2">
          <figure v-for="chart in charts" :key="chart.title" class="flex items-center gap-4 rounded-lg border p-4">
            <svg viewBox="0 0 100 100" class="size-24 shrink-0" aria-hidden="true">
              <circle cx="50" cy="50" r="43" fill="none" :stroke="chart.track" stroke-width="10" />
              <circle cx="50" cy="50" r="43" fill="none" :stroke="chart.color" stroke-width="10" pathLength="100"
                :stroke-dasharray="`${chart.percent} 100`" transform="rotate(-90 50 50)" />
              <text x="50" y="55" text-anchor="middle" fill="currentColor" class="font-mono text-sm">{{ number(chart.percent!) }}%</text>
            </svg>
            <figcaption class="grid min-w-0 flex-1 gap-2 text-xs">
              <strong class="text-sm">{{ chart.title }}</strong>
              <span class="sr-only">{{ number(chart.percent!) }}%</span>
              <div v-for="([name, value], i) in chart.rows" :key="name" class="flex flex-wrap items-center gap-1">
                <span class="size-2 rounded-full" :style="{ background: i ? chart.track : chart.color }" />
                {{ name }} <span class="ml-auto font-mono break-all">{{ value }}</span>
              </div>
            </figcaption>
          </figure>
        </div>
        <p v-if="!rows.length" class="text-muted-foreground text-sm">{{ t('analytics.empty') }}</p>
        <div v-else class="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <strong>{{ metric }}</strong>
          <span>{{ t('analytics.active') }} · {{ daily.size }}</span>
          <span>{{ t('analytics.best') }} · {{ longest }}</span>
        </div>
        <ActivityCalendar v-if="heat && daily.size" :counts="daily" :metric="metric" :days="days" />
        <div v-if="ranking" class="grid gap-6 sm:grid-cols-2">
          <section v-for="g in groups" :key="g.title" class="grid min-w-0 content-start gap-3">
            <h3 class="text-sm font-medium">{{ g.title }}</h3>
            <p v-if="!g.items.length">{{ t('stats.unknown') }}</p>
            <div v-for="item in g.items" :key="item.label" class="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 text-xs">
              <span class="break-all">{{ item.label }}</span><span class="font-mono">{{ number(item.value) }}</span>
              <div class="bg-muted col-span-2 h-1.5 overflow-hidden rounded-full"><div class="bg-primary h-full rounded-full" :style="{ width: `${100 * item.value / g.peak}%` }" /></div>
            </div>
          </section>
        </div>
      </template>
      </TabsContent>
      </Tabs>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
label { display: flex; align-items: center; justify-content: space-between; }
</style>
