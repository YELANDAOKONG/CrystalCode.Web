import type { MessageKey } from '@/i18n'
import type { Interaction, LiveRound, Snapshot } from '@/protocol/types'
import { displayToken } from './display-case'

// What the main session is doing right now, as the terminal's progress row
// shows it. The server reports only a few activities; the rest is read from the
// stream, tool, retry, and review events, exactly as the terminal does.

export type Step =
  | { kind: 'waiting' }
  | { kind: 'uploading' }
  | { kind: 'thinking' }
  | { kind: 'writing' }
  | { kind: 'calling'; name: string }
  | { kind: 'running'; name: string }
  | { kind: 'retrying'; attempt: number; until: number; message: string }
  | { kind: 'reviewing'; extended: boolean }
  | { kind: 'compacting' }
  | { kind: 'naming-topic' }
  | { kind: 'loading-tools' }
  | { kind: 'loading-plugins' }
  | { kind: 'loading-item'; category: 'tool_set' | 'plugin' | 'mcp_server'; name: string }
  | { kind: 'checking-objective' }
  | { kind: 'waiting-task' }

export interface Progress {
  /** Changes when the wording changes, so the elapsed timer can start over. */
  id: string
  key: MessageKey
  params: Record<string, string | number>
  /** Milliseconds until the next retry, or null when the step is not a retry wait. */
  countdown: number | null
}

/** The step an `activity` value stands for. `idle` and unknown values stand for none. */
export function stepForActivity(activity: string): Step | null {
  switch (activity) {
    case 'loading_tools':
      return { kind: 'loading-tools' }
    case 'loading_plugins':
      return { kind: 'loading-plugins' }
    case 'compacting':
      return { kind: 'compacting' }
    case 'naming_topic':
      return { kind: 'naming-topic' }
    case 'uploading':
      return { kind: 'uploading' }
    case 'waiting_for_model':
      return { kind: 'waiting' }
    case 'checking_objective':
      return { kind: 'checking-objective' }
    case 'waiting_for_task':
      return { kind: 'waiting-task' }
    default:
      return null
  }
}

const ACTIVITY_STEPS = new Set<Step['kind']>([
  'uploading',
  'compacting',
  'naming-topic',
  'loading-tools',
  'loading-plugins',
  'loading-item',
  'checking-objective',
  'waiting-task',
])

/** True for a step that only an `activity` event sets, so the next `idle` ends it. */
export function isActivityStep(step: Step | null): boolean {
  return step !== null && ACTIVITY_STEPS.has(step.kind)
}

/** Older servers only provide the live round and activity. */
export function restoredStep(snapshot: Snapshot, since: number): Step | null {
  const progress = snapshot.progress
  if (progress) {
    const { phase, detail, attempt, delay } = progress
    switch (phase) {
      case 'waiting':
      case 'thinking':
      case 'writing':
        return { kind: phase }
      case 'activity':
        return stepForActivity(detail)
      case 'loading':
        if (detail === 'tool_set' || detail === 'plugin' || detail === 'mcp_server') {
          return { kind: 'loading-item', category: detail, name: progress.name }
        }
        break
      case 'running':
        return { kind: 'running', name: detail }
      case 'reviewing':
        return { kind: 'reviewing', extended: detail === 'extended' }
      case 'retrying':
        return { kind: 'retrying', attempt, until: since + delay, message: '' }
      case 'calling': {
        const call = snapshot.live?.toolCalls.at(-1)
        if (call) return { kind: 'calling', name: call.name }
        break
      }
    }
  }
  return stepFromSnapshot(snapshot.activity, snapshot.turnActive, snapshot.live)
}


export function stepFromSnapshot(activity: string, turnActive: boolean, live: LiveRound | null): Step | null {
  const fromActivity = stepForActivity(activity)
  if (fromActivity && fromActivity.kind !== 'waiting') return fromActivity
  if (!turnActive) return null
  if (live?.text) return { kind: 'writing' }
  if (live?.reasoning) return { kind: 'thinking' }
  const call = live?.toolCalls.at(-1)
  return call ? { kind: 'calling', name: call.name } : { kind: 'waiting' }
}

/** True when `next` would read the same, so a token stream does not churn the page. */
export function sameStep(a: Step | null, b: Step | null): boolean {
  if (a === null || b === null) return a === b
  if (a.kind !== b.kind) return false
  if (a.kind === 'loading-item' && b.kind === 'loading-item') return a.category === b.category && a.name === b.name
  if ((a.kind === 'calling' || a.kind === 'running') && (b.kind === 'calling' || b.kind === 'running')) {
    return a.name === b.name
  }

  if (a.kind === 'reviewing' && b.kind === 'reviewing') return a.extended === b.extended
  return a.kind !== 'retrying'
}

// The terminal's wording for what each built-in tool is doing. A tool that is
// not listed (an external or MCP tool) reads "Running <name>".
const TOOL_PHRASES: Record<string, MessageKey> = {
  bash: 'progress.tool.bash',
  bash_start: 'progress.tool.bashStart',
  bash_status: 'progress.tool.bashStatus',
  bash_logs: 'progress.tool.bashLogs',
  bash_stop: 'progress.tool.bashStop',
  read: 'progress.tool.read',
  list: 'progress.tool.list',
  tree: 'progress.tool.list',
  write: 'progress.tool.write',
  edit: 'progress.tool.edit',
  apply_patch: 'progress.tool.patch',
  glob: 'progress.tool.search',
  grep: 'progress.tool.search',
  search: 'progress.tool.search',
  todowrite: 'progress.tool.todoWrite',
  todoread: 'progress.tool.todoRead',
  question: 'progress.tool.question',
  skill: 'progress.tool.skill',
}

const plain = (key: MessageKey): Progress => ({ id: key, key, params: {}, countdown: null })

/** The live-round retry line. A snapshot has a count and an empty message. */
export function retryLine(count: number, message: string): { key: MessageKey; params: Record<string, string | number> } {
  const reason = message.trim()
  if (reason.length === 0) return { key: 'session.retrying', params: { count } }
  return { key: 'session.retrying.reason', params: { count, reason } }
}

/**
 * The line to show, or null when nothing is happening. A question waiting for
 * this client's answer wins over the step, as in the terminal.
 */
export function describeProgress(step: Step | null, interactions: Interaction[], now: number): Progress | null {
  if (interactions.some((item) => item.kind === 'approval')) return plain('progress.approval')
  if (interactions.some((item) => item.kind === 'question')) return plain('progress.answer')
  if (step === null) return null

  switch (step.kind) {
    case 'waiting':
      return plain('progress.waiting')
    case 'uploading':
      return plain('progress.uploading')
    case 'thinking':
      return plain('progress.thinking')
    case 'writing':
      return plain('progress.writing')
    case 'compacting':
      return plain('progress.compacting')
    case 'naming-topic':
      return plain('progress.namingTopic')
    case 'loading-tools':
      return plain('progress.loadingTools')
    case 'loading-plugins':
      return plain('progress.loadingPlugins')
    case 'loading-item': {
      const key = step.category === 'tool_set' ? 'progress.loadingToolSet' : step.category === 'plugin' ? 'progress.loadingPlugin' : 'progress.loadingMcp'
      return { id: `${step.category}:${step.name}`, key, params: { name: step.name }, countdown: null }
    }
    case 'checking-objective':
      return plain('progress.checkingObjective')
    case 'waiting-task':
      return plain('progress.waitingTask')
    case 'reviewing':
      return plain(step.extended ? 'progress.extended' : 'progress.reviewing')
    case 'calling':
      return { id: `calling:${step.name}`, key: 'progress.calling', params: { name: displayToken(step.name) }, countdown: null }
    case 'retrying': {
      const reason = step.message.replace(/\s+/g, ' ').trim()
      return {
        id: `retrying:${step.attempt}`,
        key: reason.length > 0 ? 'progress.retrying.reason' : 'progress.retrying',
        params: { attempt: step.attempt, reason },
        countdown: Math.max(0, step.until - now),
      }
    }
    case 'running': {
      const phrase = TOOL_PHRASES[step.name.toLowerCase()]
      if (phrase) return plain(phrase)
      return { id: `running:${step.name}`, key: 'progress.run', params: { name: displayToken(step.name) }, countdown: null }
    }
  }
}

/** The sidebar uses the terminal's English activity labels. */
export function activityLabel(step: Step | null, interactions: Interaction[]): string {
  if (interactions.some((item) => item.kind === 'approval')) return 'Awaiting Approval'
  if (interactions.some((item) => item.kind === 'question')) return 'Awaiting Answer'
  if (step === null) return 'Idle'
  switch (step.kind) {
    case 'waiting': return 'Running'
    case 'calling':
    case 'running': return displayToken(step.name)
    case 'reviewing': return step.extended ? 'Extended Review' : 'Reviewing'
    case 'loading-item': return displayToken(`loading_${step.category}`)
    case 'waiting-task': return 'Waiting for Task'
    default: return displayToken(step.kind.replaceAll('-', '_'))
  }
}

/** The terminal's compact duration: 5s, 2m18s, 1h2m3s. */
export function formatElapsed(milliseconds: number): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (hours > 0) return `${hours}h${minutes}m${seconds}s`
  if (minutes > 0) return `${minutes}m${seconds}s`
  return `${seconds}s`
}
