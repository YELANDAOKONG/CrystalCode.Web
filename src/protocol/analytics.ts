import { asObject, isObject, optNum, optStr, str } from './json'
import { parseStatsReport } from './parse'

export interface AnalyticsQuery {
  scope: 'current' | 'session' | 'all'
  days: number
  kind: 'turn' | 'request' | 'tool' | 'round'
}

function measurement(value: unknown): number {
  const n = optNum(value)
  if (n === null || !Number.isSafeInteger(n) || n < 0) throw new Error('Invalid activity count')
  return n
}

function activity(value: unknown, kind: AnalyticsQuery['kind']) {
  const row = asObject(value)
  const day = str(row.day)
  if (row.kind !== kind || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day))) {
    throw new Error('Invalid activity group')
  }
  return {
    day, count: measurement(row.count), workspace: str(row.workspace),
    provider: optStr(row.provider), model: optStr(row.model), name: optStr(row.name), outcome: optStr(row.outcome),
    input: optNum(row.inputTokens), output: optNum(row.outputTokens), reasoning: optNum(row.reasoningTokens),
    ticks: optNum(row.firstTokenTicks), samples: measurement(row.firstTokenReports),
  }
}

export type Activity = ReturnType<typeof activity>

export function parseAnalytics(data: unknown, query: AnalyticsQuery, offset: number) {
  const page = asObject(data)
  if (page.scope !== query.scope || page.offset !== offset || !isObject(page.report) || !Array.isArray(page.activities)) {
    throw new Error('Invalid statistics page')
  }
  return {
    total: measurement(page.total), report: parseStatsReport({ report: page.report, allWorkspaces: query.scope === 'all' }),
    rows: page.activities.map(row => activity(row, query.kind)),
  }
}
