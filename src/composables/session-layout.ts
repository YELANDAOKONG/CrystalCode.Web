import { computed, ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'
import type { MessageKey } from '@/i18n'

export const presets = ['default', 'standard', 'minimal', 'full', 'custom'] as const
type Preset = typeof presets[number]
export const groups = {
  settings: 'report.section.options', context: 'report.section.context', tokens: 'report.section.tokens',
  cache: 'stats.cache', activity: 'report.section.activity', last: 'panel.lastTurn',
  totals: 'panel.totals', performance: 'panel.performance', tools: 'report.section.tools',
  compaction: 'panel.compaction', attachments: 'panel.attachments', identity: 'panel.identity',
} as const satisfies Record<string, MessageKey>
export type Group = keyof typeof groups

// Field names are stable browser preference keys. No session values are persisted.
export const fields = {
  settings: {
    topic: 'catalog.sessions.topic', model: 'report.field.model', provider: 'report.field.provider',
    mode: 'report.field.mode', approval: 'report.field.approval', thinking: 'report.field.thinking',
    tier: 'report.field.serviceTier', speed: 'report.field.speed', prompt: 'report.field.promptSet', pending: 'panel.pending',
  },
  context: {
    percent: 'report.field.contextUsed', progress: 'panel.progress', usage: 'panel.usage',
    remaining: 'panel.remaining', remainingPercent: 'panel.remainingPercent',
    estimator: 'panel.estimator',
    compactionLimit: 'panel.compactionLimit', compactionHeadroom: 'panel.compactionHeadroom',
  },
  tokens: {
    inputTokens: 'report.field.inputTokens', outputTokens: 'report.field.outputTokens',
    reasoningTokens: 'report.field.reasoningTokens', totalTokens: 'report.field.totalTokens',
  },
  cache: {
    requestCount: 'panel.requests', inputTokens: 'report.field.inputTokens', readRatePercent: 'stats.cache.rate',
    missRatePercent: 'panel.missRate', readTokens: 'stats.cache.reads', writeTokens: 'stats.cache.writes',
    missTokens: 'report.field.uncachedInputTokens', comparableRequests: 'panel.samples',
  },
  activity: {
    status: 'report.status', elapsed: 'progress.elapsed', queued: 'report.field.queuedMessages',
    children: 'panel.children', calls: 'report.field.toolCalls',
    modelBudget: 'panel.modelBudget', toolBudget: 'panel.toolBudget',
  },
  last: {
    reason: 'report.status', elapsed: 'progress.elapsed', models: 'report.field.modelCalls', calls: 'report.field.toolCalls',
  },
  totals: { started: 'report.field.started', turns: 'panel.turns', models: 'report.field.modelCalls', calls: 'report.field.toolCalls' },
  performance: {
    first: 'panel.first', duration: 'panel.duration', rate: 'panel.rate', average: 'panel.average', retries: 'panel.retries',
  },
  tools: { rate: 'panel.successRate', succeeded: 'panel.succeeded', failed: 'panel.failed', rejected: 'panel.rejected' },
  compaction: { count: 'panel.count', completed: 'panel.completed', duration: 'panel.lastDuration' },
  attachments: { uploadReuse: 'panel.uploadReuse' },
  identity: { workspace: 'report.section.workspace', id: 'session.id' },
} as const satisfies Record<Group, Record<string, MessageKey>>

export function fieldNames(group: Group) { return Object.keys(fields[group]) }
const allGroups = Object.keys(groups) as Group[]
function keys(group: Group) { return fieldNames(group).map(name => group + '.' + name) }
const full = allGroups.flatMap(keys)
const defaults = [
  ...keys('settings'), 'context.percent', 'context.progress', 'context.usage', ...keys('tokens'),
  'cache.readRatePercent', 'cache.readTokens', 'cache.writeTokens', 'cache.missTokens',
  'activity.status', 'activity.elapsed', 'activity.queued', 'activity.children', 'activity.calls',
  ...keys('last'), ...keys('identity'),
]
const selections = {
  default: defaults,
  minimal: ['settings.model', 'settings.mode', 'context.percent', 'context.progress', 'tokens.totalTokens', 'activity.status'],
  standard: [...defaults, 'context.remaining', 'cache.missRatePercent', 'performance.rate', 'tools.rate', 'compaction.count'],
  full,
}

interface Layout {
  preset: Preset
  custom: string[]
  order: Group[]
  folding: boolean
  collapsed: Group[]
}

const storageKey = 'session-panel-layout'
function initial(): Layout {
  return { preset: 'default', custom: defaults, order: allGroups, folding: false, collapsed: [] }
}
function restore(): Layout {
  try {
    const saved: unknown = JSON.parse(loadPreference(storageKey) ?? 'null')
    if (!saved || typeof saved !== 'object') return initial()
    const data = saved as Record<string, unknown>
    const order = data.order
    const custom = data.custom
    const collapsed = data.collapsed
    return {
      preset: presets.find(p => p === data.preset) ?? 'default',
      order: Array.isArray(order) ? [...new Set([...order.filter((g): g is Group => allGroups.includes(g)), ...allGroups])] : allGroups,
      custom: Array.isArray(custom) ? full.filter(key => custom.includes(key)) : defaults,
      folding: data.folding === true,
      collapsed: Array.isArray(collapsed) ? allGroups.filter(g => collapsed.includes(g)) : [],
    }
  } catch {
    return initial()
  }
}

export const layout = ref(restore())
export const selected = computed(() => new Set(layout.value.preset === 'custom'
  ? layout.value.custom : selections[layout.value.preset]))
export function visible(group: Group, field: string) { return selected.value.has(group + '.' + field) }
export function updateLayout(change: Partial<Layout>) {
  layout.value = { ...layout.value, ...change }
  savePreference(storageKey, JSON.stringify(layout.value))
}
export function resetLayout() { updateLayout(initial()) }
export function toggle(group: Group, enabled: boolean, field?: string) {
  const next = new Set(selected.value)
  for (const key of field ? [group + '.' + field] : keys(group)) {
    if (enabled) next.add(key)
    else next.delete(key)
  }
  updateLayout({ preset: 'custom', custom: [...next] })
}
export function fold(group: Group) {
  const before = layout.value.collapsed
  updateLayout({ collapsed: before.includes(group) ? before.filter(g => g !== group) : [...before, group] })
}
export function move(group: Group, to: number) {
  const order = layout.value.order.filter(g => g !== group)
  order.splice(to, 0, group)
  updateLayout({ order })
}
