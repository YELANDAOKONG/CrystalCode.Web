import { arr, asObject, bool, isObject, num, optNum, optStr, str, strings, type JsonObject } from './json'
import { REQUEST_USAGE_TOKEN_FIELDS } from './types'
import type {
  AccessReport,
  AttachmentUploads,
  DirectoryRule,
  BuildIdentity,
  Chrome,
  ChildSummary,
  Classification,
  ConversationItem,
  Interaction,
  LastTurn,
  LiveRound,
  Preferences,
  Pursue,
  AttachmentPart,
  ContentPart,
  MessageContent,
  PursueCheck,
  PursueCheckPage,
  PursueConfiguration,
  PursueModelConfiguration,
  Question,
  QuickPromptCatalog,
  Scope,
  ServerEvent,
  ServerInfo,
  Side,
  SessionCategory,
  SessionSummary,
  SlashCommand,
  Snapshot,
  SessionCacheUsage,
  SessionStats,
  StatusField,
  Todo,
  ToolCall,
  TurnBudget,
  TurnFailureDetails,
  Usage,
  Verdict,
  StatusReport,
  RequestUsage,
  StatsReport,
  ToolDefinitionInfo,
  ToolsReport,
  HelpReport,
  PendingSettings,
  ReportDocument,
  Reviewer,
  ExtendedReviewer,
  AgentsReport,
  BackgroundTask,
  BashPreview,
  McpReport,
  ModelCatalog,
  OptionCatalog,
  PluginsReport,
  SavedSession,
  SessionOption,
  SkillsReport,
  TaskLog,
} from './types'

export function parseScope(value: unknown): Scope {
  return value === 'admin' || value === 'operate' ? value : 'observe'
}

export function parseUsage(value: unknown): Usage | null {
  if (!isObject(value)) return null
  return {
    inputTokens: num(value.inputTokens),
    outputTokens: num(value.outputTokens),
    reasoningTokens: optNum(value.reasoningTokens),
    totalTokens: num(value.totalTokens),
  }
}

function parseBuild(value: unknown): BuildIdentity {
  const o = asObject(value)
  return {
    crystalCode: optStr(o.crystalCode),
    crystal: optStr(o.crystal),
    sdk: optStr(o.sdk),
    configuration: optStr(o.configuration),
    runtime: optStr(o.runtime),
    os: optStr(o.os),
  }
}

export function parseInfo(value: unknown): ServerInfo {
  const o = asObject(value)
  return {
    product: str(o.product),
    build: parseBuild(o.build),
    state: str(o.state),
    startedUtc: optStr(o.startedUtc),
    error: optStr(o.error),
    sessionId: optStr(o.sessionId),
    workspace: optStr(o.workspace),
    scope: parseScope(o.scope),
    authentication: bool(o.authentication, true),
    operations: strings(o.operations),
    sessionCategories: strings(o.sessionCategories).map(sessionCategory).filter(value => value !== null),
    eventTypes: strings(o.eventTypes),
    interactionKinds: strings(o.interactionKinds),
    slashCommands: strings(o.slashCommands),
  }
}

export function parsePending(value: unknown): PendingSettings {
  const o = asObject(value)
  const pending: PendingSettings = {}
  const provider = optStr(o.provider)
  const model = optStr(o.model)
  if (provider !== null && model !== null) {
    pending.provider = provider
    pending.model = model
  }

  const contextWindow = optNum(o.contextWindow)
  if (contextWindow !== null) pending.contextWindow = contextWindow
  for (const key of ['serviceTier', 'speed', 'thinking', 'mode', 'approval'] as const) {
    const text = optStr(o[key])
    if (text !== null) pending[key] = text
  }

  return pending
}

function parseReviewer(value: unknown): Reviewer | null {
  if (!isObject(value)) return null
  return {
    provider: str(value.provider),
    model: str(value.model),
    thinking: str(value.thinking),
    serviceTier: str(value.serviceTier),
    speed: str(value.speed),
  }
}

function parseExtendedReviewer(value: unknown): ExtendedReviewer | null {
  const reviewer = parseReviewer(value)
  if (!reviewer || !isObject(value)) return null
  return { ...reviewer, trigger: str(value.trigger), includePrimaryReview: bool(value.includePrimaryReview) }
}

function optCount(value: unknown): number | null {
  const count = optNum(value)
  return count !== null && Number.isSafeInteger(count) && count >= 0 ? count : null
}

export function parseChrome(value: unknown): Chrome | null {
  if (!isObject(value)) return null
  return {
    provider: str(value.provider),
    model: str(value.model),
    workspace: str(value.workspace),
    mode: str(value.mode, 'work'),
    planMode: bool(value.planMode),
    approval: str(value.approval),
    thinking: str(value.thinking),
    promptSet: str(value.promptSet),
    contextWindow: num(value.contextWindow),
    tokenEstimator: optStr(value.tokenEstimator),
    compactionLimit: optCount(value.compactionLimit) || null,
    serviceTier: str(value.serviceTier),
    speed: str(value.speed),
    agentsEnabled: bool(value.agentsEnabled),
    pending: parsePending(value.pending),
    reviewer: parseReviewer(value.reviewer),
    extendedApproval: parseExtendedReviewer(value.extendedApproval),
    compaction: parseReviewer(value.compaction),
    image: parseReviewer(value.image),
    audio: parseReviewer(value.audio),
    video: parseReviewer(value.video),
    topic: str(value.topic),
  }
}

export function parseTurnBudget(value: unknown): TurnBudget | null {
  const data = asObject(value)
  const used = optCount(data.used)
  const limit = optCount(data.limit)
  return used !== null && limit !== null && used <= limit ? { used, limit } : null
}

export function parseAttachmentUploads(value: unknown): AttachmentUploads | null {
  const data = asObject(value)
  const reused = optCount(data.reused)
  const total = optCount(data.total)
  return reused !== null && total !== null && total > 0 && reused <= total ? { reused, total } : null
}

export function parsePreferences(value: unknown): Preferences | null {
  if (!isObject(value)) return null
  return {
    estimatedTokens: bool(value.estimatedTokens),
    todoBar: bool(value.todoBar),
    todoBarRows: num(value.todoBarRows),
    verboseTools: bool(value.verboseTools),
    verboseCommands: bool(value.verboseCommands),
    verboseResults: bool(value.verboseResults),
    verboseCalls: bool(value.verboseCalls),
    verboseApprovals: bool(value.verboseApprovals),
    verboseReview: bool(value.verboseReview),
    verboseThinking: bool(value.verboseThinking),
    statusLineEnabled: bool(value.statusLineEnabled),
    statusLineFields: strings(value.statusLineFields),
  }
}

export function parseCommands(value: unknown): SlashCommand[] {
  return arr(value).map((item) => {
    const o = asObject(item)
    return {
      name: str(o.name),
      help: str(o.help),
      keys: strings(o.keys),
      argumentsOptional: bool(o.argumentsOptional),
      arguments: parseCommands(o.arguments),
      argumentsAfterValue: parseCommands(o.argumentsAfterValue),
    }
  })
}

export function parseToolCall(value: unknown): ToolCall {
  const o = asObject(value)
  return {
    callId: str(o.callId),
    name: str(o.name),
    arguments: str(o.arguments),
    inputKind: str(o.inputKind, 'json'),
  }
}

function numbers(value: unknown): number[] {
  return arr(value).filter((item): item is number => typeof item === 'number')
}

export function parseAttachment(value: unknown): AttachmentPart | null {
  const { kind, number } = asObject(value)
  if (kind !== 'image' && kind !== 'audio' && kind !== 'video' && kind !== 'document') return null
  if (typeof number !== 'number' || !Number.isSafeInteger(number) || number <= 0) return null
  return { type: 'attachment', kind, number }
}

export function parseMessageContent(value: unknown): MessageContent {
  const wire = asObject(value)
  if (!Array.isArray(wire.content)) {
    const text = str(wire.text)
    return { text, content: text ? [{ type: 'text', text }] : [] }
  }

  const content: ContentPart[] = []
  for (const value of wire.content) {
    const part = asObject(value)
    if (part.type === 'text' && typeof part.text === 'string') {
      content.push({ type: 'text', text: part.text })
    } else if (part.type === 'attachment') {
      const attachment = parseAttachment(part)
      if (attachment) content.push(attachment)
    }
  }
  return { text: content.map((part) => part.type === 'text' ? part.text : '').join(''), content }
}

export function parseItem(value: unknown): ConversationItem {
  const o = asObject(value)
  switch (o.kind) {
    case 'message':
      return { kind: 'message', role: str(o.role), ...parseMessageContent(o) }
    case 'turn_failure':
      return { kind: 'turn_failure', text: str(o.text), failure: parseTurnFailure(o.failure) }
    case 'reasoning':
      return {
        kind: 'reasoning',
        segments: arr(o.segments).map((segment) => {
          const s = asObject(segment)
          return { kind: str(s.kind), text: str(s.text) }
        }),
        hasState: bool(o.hasState),
      }
    case 'tool_call':
      return { kind: 'tool_call', ...parseToolCall(o) }
    case 'tool_result':
      return {
        kind: 'tool_result',
        callId: str(o.callId),
        status: str(o.status),
        ...parseMessageContent(o),
      }
    default:
      return { kind: 'unknown' }
  }
}

export function parseTurnFailure(value: unknown): TurnFailureDetails | null {
  if (!isObject(value) || typeof value.summary !== 'string') return null
  return {
    summary: value.summary,
    httpStatusCode: optNum(value.httpStatusCode),
    errorCode: optStr(value.errorCode),
    message: str(value.message),
    providerMessage: optStr(value.providerMessage),
  }
}

export function parseItems(value: unknown): ConversationItem[] {
  return arr(value).map(parseItem)
}

export function parseLive(value: unknown): LiveRound | null {
  if (!isObject(value)) return null
  return {
    text: str(value.text),
    reasoning: str(value.reasoning),
    toolCalls: arr(value.toolCalls).map(parseToolCall),
    retries: num(value.retries),
    retryMessage: '',
  }
}

export function parseTodos(value: unknown): Todo[] {
  return arr(value).map((item) => {
    const o = asObject(item)
    return { id: str(o.id), content: str(o.content), status: str(o.status) }
  })
}

export function parseStatusFields(value: unknown): StatusField[] {
  return arr(value).map((item) => {
    const o = asObject(item)
    return { name: str(o.name), text: str(o.text) }
  })
}

export function parseSide(value: unknown): Side {
  const o = asObject(value)
  return {
    announce: bool(o.announce),
    running: bool(o.running),
    thinking: bool(o.thinking),
    pendingQuestion: str(o.pendingQuestion),
    liveAnswer: str(o.liveAnswer),
    failure: optStr(o.failure),
    exchanges: arr(o.exchanges).map((item) => {
      const e = asObject(item)
      return { question: str(e.question), answer: str(e.answer) }
    }),
  }
}

export function parseChild(value: unknown): ChildSummary {
  const o = asObject(value)
  const model = asObject(o.model)
  return {
    id: str(o.id),
    parentCallId: str(o.parentCallId),
    agent: str(o.agent),
    label: str(o.label),
    status: str(o.status),
    stopReason: optStr(o.stopReason),
    model: {
      provider: optStr(model.provider),
      model: optStr(model.model),
      thinking: optStr(model.thinking),
      contextWindow: optNum(model.contextWindow),
      serviceTier: optStr(model.serviceTier),
      speed: optStr(model.speed),
    },
    tools: strings(o.tools),
    todos: parseTodos(o.todos),
    usage: parseUsage(o.usage),
    cumulativeUsage: parseUsage(o.cumulativeUsage),
    modelCalls: num(o.modelCalls),
    toolCalls: num(o.toolCalls),
    notes: strings(o.notes),
    archive: Array.isArray(o.archive) ? parseItems(o.archive) : null,
  }
}

export function parseClassification(value: unknown): Classification {
  const o = asObject(value)
  return {
    risk: str(o.risk),
    authority: str(o.authority),
    summary: str(o.summary),
    requirePrompt: bool(o.requirePrompt),
    allowsReusableGrant: bool(o.allowsReusableGrant),
  }
}

export function parseVerdict(value: unknown): Verdict | null {
  if (!isObject(value)) return null
  return {
    outcome: str(value.outcome),
    riskLevel: str(value.riskLevel),
    userAuthorization: str(value.userAuthorization),
    rationale: str(value.rationale),
  }
}

function parseQuestions(value: unknown): Question[] {
  return arr(value).map((item) => {
    const o = asObject(item)
    return {
      header: str(o.header),
      text: str(o.text),
      multiple: bool(o.multiple),
      custom: bool(o.custom),
      options: arr(o.options).map((option) => {
        const p = asObject(option)
        return { label: str(p.label), description: str(p.description) }
      }),
    }
  })
}

function sessionCategory(value: unknown): SessionCategory | null {
  return value === 'interactive' || value === 'automation' || value === 'archived' ? value : null
}

export function parseSessionSummary(value: unknown): SessionSummary {
  const o = asObject(value)
  return {
    id: str(o.id),
    workspace: str(o.workspace),
    mode: str(o.mode),
    createdUtc: optStr(o.createdUtc),
    updatedUtc: optStr(o.updatedUtc),
    userTurns: num(o.userTurns),
    source: optStr(o.source),
    category: sessionCategory(o.category),
    defaultCategory: sessionCategory(o.defaultCategory),
    current: bool(o.current),
    open: bool(o.open),
    preview: str(o.preview),
    topic: optStr(o.topic),
  }
}

export function parseInteraction(value: unknown): Interaction {
  const o = asObject(value)
  const p: JsonObject = asObject(o.payload)
  const base = { openedAt: Date.now() - Math.max(0, num(o.elapsedMilliseconds)), id: str(o.id), target: optStr(o.target) }
  switch (o.kind) {
    case 'approval':
      return {
        ...base,
        kind: 'approval',
        call: parseToolCall(p.call),
        classification: parseClassification(p.classification),
        review: parseVerdict(p.review),
        extendedReview: parseVerdict(p.extendedReview),
        choices: strings(p.choices),
      }
    case 'question':
      return { ...base, kind: 'question', questions: parseQuestions(p.questions) }
    case 'trust':
      return {
        ...base,
        kind: 'trust',
        workspace: str(p.workspace),
        trustRoot: str(p.trustRoot),
        coversRepository: bool(p.coversRepository),
      }
    case 'choose_session':
      return {
        ...base,
        kind: 'choose_session',
        currentId: optStr(p.currentId),
        listWorkspace: bool(p.listWorkspace),
        sessions: arr(p.sessions).map(parseSessionSummary),
      }
    case 'choose_child':
      return { ...base, kind: 'choose_child', children: arr(p.children).map(parseChild) }
    case 'login':
      return { ...base, kind: 'login', provider: str(p.provider), steps: strings(p.steps), linkLabel: optStr(p.linkLabel), link: optStr(p.link), prompt: str(p.prompt) }
    default:
      return { ...base, kind: str(o.kind, 'unknown') }
  }
}

export function parsePursue(value: unknown): Pursue | null {
  if (!isObject(value)) return null
  return {
    id: str(value.id),
    runId: str(value.runId),
    checkCount: num(value.checkCount, num(value.checks)),
    latestCheck: isObject(value.latestCheck) ? parsePursueCheck(value.latestCheck) : null,
    objective: str(value.objective),
    status: str(value.status),
    phase: str(value.phase, 'none'),
    reasonCode: str(value.reasonCode),
    reason: str(value.reason),
    checks: num(value.checks),
    continuations: num(value.continuations),
    stalls: num(value.stalls),
    nextStep: str(value.nextStep),
  }
}

export function parsePursueCheck(value: unknown): PursueCheck {
  const o = asObject(value)
  return {
    id: str(o.id),
    objectiveId: str(o.objectiveId),
    runId: str(o.runId),
    index: num(o.index),
    checkedUtc: str(o.checkedUtc),
    verdict: str(o.verdict),
    reason: str(o.reason),
    nextStep: str(o.nextStep),
    evidence: numbers(o.evidence),
    evidenceContent: arr(o.evidenceContent).map((value) => {
      const entry = asObject(value)
      return { number: num(entry.number), kind: str(entry.kind), text: str(entry.text) }
    }),
    waitFor: strings(o.waitFor),
    usage: parseUsage(o.usage),
  }
}

export function parsePursueCheckPage(value: unknown): PursueCheckPage {
  const o = asObject(value)
  return {
    objectiveId: optStr(o.objectiveId),
    checks: arr(o.checks).map(parsePursueCheck),
    nextOffset: num(o.nextOffset),
    hasMore: bool(o.hasMore),
  }
}

function parsePursueModel(value: unknown): PursueModelConfiguration {
  const o = asObject(value)
  return {
    provider: optStr(o.provider),
    model: optStr(o.model),
    thinking: str(o.thinking),
    tier: optStr(o.tier),
    speed: optStr(o.speed),
    context: optNum(o.context),
  }
}

export function parsePursueConfiguration(value: unknown): PursueConfiguration {
  const o = asObject(asObject(value).configuration)
  const limits = asObject(o.limits)
  return {
    model: { ...parsePursueModel(o.model), usesSessionModel: bool(asObject(o.model).usesSessionModel) },
    compaction: { ...parsePursueModel(o.compaction), usesSessionSetting: bool(asObject(o.compaction).usesSessionSetting) },
    limits: {
      continuations: optNum(limits.continuations),
      stalls: optNum(limits.stalls),
      modelCalls: optNum(limits.modelCalls),
      toolCalls: optNum(limits.toolCalls),
      durationSeconds: optNum(limits.durationSeconds),
      waitSeconds: optNum(limits.waitSeconds),
    },
  }
}

export function parseLastTurn(o: JsonObject): LastTurn {
  return {
    reason: str(o.reason),
    modelCalls: num(o.modelCalls),
    toolCalls: num(o.toolCalls),
    elapsedMilliseconds: optNum(o.elapsedMilliseconds),
  }
}

export function parseSessionCache(value: unknown): SessionCacheUsage | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const cache = asObject(value)
  return {
    requestCount: optNum(cache.requestCount),
    comparableRequests: optNum(cache.comparableRequests),
    inputTokens: optNum(cache.inputTokens),
    missRatePercent: optNum(cache.missRatePercent),
    readRatePercent: optNum(cache.hitRatePercent) ?? optNum(cache.readRatePercent),
    readTokens: optNum(cache.readTokens),
    writeTokens: optNum(cache.writeTokens),
    missTokens: optNum(cache.missTokens),
  }
}

function sessionTokens(value: unknown): SessionStats['lastRequest'] {
  const tokens = asObject(value)
  return {
    inputTokens: optNum(tokens.inputTokens),
    outputTokens: optNum(tokens.outputTokens),
    reasoningTokens: optNum(tokens.reasoningTokens),
    totalTokens: optNum(tokens.totalTokens),
    cache: parseSessionCache(tokens.cache),
  }
}

export function parseSessionStats(value: unknown, sessionId: string | null): SessionStats | null {
  if (!isObject(value) || !sessionId || value.sessionId !== sessionId) return null
  const context = asObject(value.context)
  const performance = asObject(value.performance)
  const compaction = asObject(value.compaction)
  const tools = asObject(value.tools)
  return {
    sessionId,
    startedUtc: optStr(value.startedUtc),
    turns: optNum(value.turns),
    modelCalls: optNum(value.modelCalls),
    toolCalls: optNum(value.toolCalls),
    context: {
      capacity: optNum(context.capacity),
      usedTokens: optNum(context.usedTokens),
      remainingTokens: optNum(context.remainingTokens),
      usedPercent: optNum(context.usedPercent),
      remainingPercent: optNum(context.remainingPercent),
      estimated: bool(context.estimated),
    },
    lastRequest: sessionTokens(value.lastRequest),
    cumulative: sessionTokens(value.cumulative),
    performance: {
      firstTokenMs: optNum(performance.firstTokenMs),
      durationMs: optNum(performance.durationMs),
      outputTokensPerSecond: optNum(performance.outputTokensPerSecond),
      averageOutputTokensPerSecond: optNum(performance.averageOutputTokensPerSecond),
      retries: optNum(performance.retries),
    },
    compaction: {
      count: optNum(compaction.count),
      lastCompletedUtc: optStr(compaction.lastCompletedUtc),
      lastDurationMs: optNum(compaction.lastDurationMs),
    },
    tools: {
      succeeded: optNum(tools.succeeded),
      failed: optNum(tools.failed),
      rejected: optNum(tools.rejected),
      successRatePercent: optNum(tools.successRatePercent),
    },
  }
}

export function parseSnapshot(value: unknown): Snapshot {
  const o = asObject(value)
  return {
    state: str(o.state),
    sessionId: optStr(o.sessionId),
    lastSeq: num(o.lastSeq),
    chrome: parseChrome(o.chrome),
    preferences: parsePreferences(o.preferences),
    commands: parseCommands(o.commands),
    promptHistory: strings(o.promptHistory),
    conversation: parseItems(o.conversation),
    live: parseLive(o.live),
    progress: isObject(o.progress) ? {
      phase: str(o.progress.phase),
      detail: str(o.progress.detail),
      name: str(o.progress.name),
      elapsed: Math.max(0, num(o.progress.elapsedMilliseconds)),
      attempt: num(o.progress.attempt),
      delay: num(o.progress.delayMilliseconds),
    } : null,
    turnActive: bool(o.turnActive),
    turnElapsedMilliseconds: optNum(o.turnElapsedMilliseconds),
    turnToolCalls: optNum(o.turnToolCalls),
    activity: str(o.activity, 'idle'),
    queue: arr(o.queue).map(parseMessageContent),
    todos: parseTodos(o.todos),
    statusFields: parseStatusFields(o.statusFields),
    usage: parseUsage(o.usage),
    sessionStats: parseSessionStats(o.sessionStats, optStr(o.sessionId)),
    cacheUsage: parseSessionCache(o.cacheUsage),
    cumulativeUsage: parseUsage(o.cumulativeUsage),
    contextWindow: num(o.contextWindow),
    estimatedContextTokens: optNum(o.estimatedContextTokens),
    side: parseSide(o.side),
    children: arr(o.children).map(parseChild),
    pursue: parsePursue(o.pursue),
    lastTurn: isObject(o.lastTurn) ? parseLastTurn(o.lastTurn) : null,
    interactions: arr(o.interactions).map(parseInteraction),
  }
}

export function parseEvent(value: unknown): ServerEvent | null {
  if (!isObject(value) || typeof value.seq !== 'number' || typeof value.type !== 'string') return null
  const source = isObject(value.source)
    ? { childSessionId: str(value.source.childSessionId), invocationId: str(value.source.invocationId) }
    : null
  return {
    seq: value.seq,
    type: value.type,
    time: str(value.time),
    sessionId: optStr(value.sessionId),
    origin: optStr(value.origin),
    target: optStr(value.target),
    source,
    data: asObject(value.data),
  }
}

export function parseQuickPrompts(value: unknown): QuickPromptCatalog {
  const o = asObject(value)
  return {
    directory: str(o.directory),
    error: optStr(o.error),
    prompts: arr(o.prompts).map((item) => {
      const p = asObject(item)
      return { name: str(p.name), text: str(p.text), error: optStr(p.error) }
    }),
  }
}

const STATUS_COUNTS = [
  'userTurns', 'modelCalls', 'toolCalls', 'queuedMessages', 'todos', 'planTools', 'workTools',
  'externalTools', 'plugins', 'mcpServers', 'mcpTools',
] as const

const STATUS_FLAGS = [
  'skillsEnabled', 'externalToolsEnabled', 'pluginsEnabled', 'mcpEnabled', 'globalRulesEnabled',
  'projectRulesEnabled', 'estimatedTokensEnabled', 'customStatusLineEnabled',
] as const

const STATUS_SLOTS = [
  'approvalModel', 'approvalThinking', 'extendedApprovalModel', 'extendedApprovalThinking',
  'extendedApprovalTrigger', 'compactionModel', 'microCompaction', 'retry', 'approvalRetry',
] as const

function parseRequestUsage(value: unknown): RequestUsage[] {
  return arr(value).filter(isObject).map((entry) => {
    const coverage = asObject(entry.coverage)
    const tokenCounts = (source: JsonObject) => Object.fromEntries(
      REQUEST_USAGE_TOKEN_FIELDS.map((field) => [field, optNum(source[field])]),
    ) as RequestUsage['tokens']

    return {
      scope: str(entry.scope),
      provider: str(entry.provider),
      model: str(entry.model),
      httpAttempts: num(entry.httpAttempts),
      requestCount: optNum(entry.requestCount),
      usageReports: num(entry.usageReports),
      tokens: tokenCounts(entry),
      coverage: tokenCounts(coverage),
      cacheWritesByLifetime: arr(entry.cacheWritesByLifetime).filter(isObject).flatMap((item) => {
        const lifetimeSeconds = optNum(item.lifetimeSeconds)
        const tokens = optNum(item.tokens)
        return lifetimeSeconds === null || tokens === null
          ? []
          : [{ lifetimeSeconds, tokens, reports: optNum(item.reports) }]
      }),
    }
  })
}

export function parseStatusReport(data: unknown): StatusReport {
  const root = asObject(data)
  const o = asObject(root.status)
  const counts: Record<string, number> = {}
  for (const key of STATUS_COUNTS) counts[key] = num(o[key])
  const flags: Record<string, boolean> = {}
  for (const key of STATUS_FLAGS) flags[key] = bool(o[key])
  const slots: Record<string, string> = {}
  for (const key of STATUS_SLOTS) {
    const value = optStr(o[key])
    if (value !== null && value !== '') slots[key] = value
  }

  return {
    full: bool(root.full),
    sessionId: str(o.sessionId),
    startedUtc: str(o.startedUtc),
    workspace: str(o.workspace),
    mode: str(o.mode),
    approval: str(o.approval),
    thinking: str(o.thinking),
    promptSet: str(o.promptSet),
    provider: str(o.provider),
    model: str(o.model),
    contextWindow: num(o.contextWindow),
    serviceTier: str(o.serviceTier),
    speed: str(o.speed),
    usage: parseUsage(o.usage),
    cumulativeUsage: parseUsage(o.cumulativeUsage),
    requestUsage: parseRequestUsage(o.requestUsage),
    counts,
    flags,
    slots,
  }
}

export function parseStatsReport(data: unknown): StatsReport {
  const root = asObject(data)
  const o = asObject(root.report)
  const cache = asObject(o.cacheUsage)
  return {
    allWorkspaces: bool(root.allWorkspaces),
    sessions: num(o.sessions),
    userTurns: num(o.userTurns),
    modelCalls: num(o.modelCalls),
    toolCalls: num(o.toolCalls),
    inputTokens: optNum(o.inputTokens),
    outputTokens: optNum(o.outputTokens),
    reasoningTokens: optNum(o.reasoningTokens),
    totalTokens: optNum(o.totalTokens),
    averageTokensPerSession: optNum(o.averageTokensPerSession),
    medianTokensPerSession: optNum(o.medianTokensPerSession),
    windowDays: num(o.windowDays),
    tokenTrackedSessions: optNum(o.tokenTrackedSessions),
    reasoningTrackedSessions: optNum(o.reasoningTrackedSessions),
    cacheTrackedSessions: optNum(o.cacheTrackedSessions),
    cacheWindowDays: optNum(o.cacheWindowDays),
    cacheUsage: o.cacheUsage !== null && typeof o.cacheUsage === 'object' && !Array.isArray(o.cacheUsage) ? {
      requestCount: num(cache.requestCount),
      readTokens: optNum(cache.readTokens),
      writeTokens: optNum(cache.writeTokens),
      readReports: num(cache.readReports),
      writeReports: num(cache.writeReports),
      comparableRequests: num(cache.comparableRequests),
      readRatePercent: optNum(cache.readRatePercent),
      writesByLifetime: arr(cache.writesByLifetime).flatMap((item) => {
        const write = asObject(item)
        const lifetimeSeconds = optNum(write.lifetimeSeconds)
        const tokens = optNum(write.tokens)
        const reports = optNum(write.reports)
        return lifetimeSeconds === null || tokens === null || reports === null
          ? []
          : [{ lifetimeSeconds, tokens, reports }]
      }),
    } : null,
    earliest: optStr(o.earliest),
    latest: optStr(o.latest),
    topTools: arr(o.topTools).map((item) => {
      const t = asObject(item)
      return { name: str(t.name), count: num(t.count) }
    }),
  }
}

function parseToolDefinitions(value: unknown): ToolDefinitionInfo[] {
  return arr(value).map((item) => {
    const o = asObject(item)
    return { name: str(o.name), description: optStr(o.description), inputKind: str(o.inputKind), schema: o.schema ?? null }
  })
}

export function parseToolsReport(data: unknown): ToolsReport {
  const o = asObject(asObject(data).report)
  const approval = asObject(o.externalApproval)
  return {
    plan: parseToolDefinitions(o.plan),
    work: parseToolDefinitions(o.work),
    external: arr(o.external).map((item) => {
      const e = asObject(item)
      return {
        name: str(e.name),
        set: str(e.set),
        source: str(e.source),
        plan: bool(e.plan),
        work: bool(e.work),
        declaredApproval: str(e.declaredApproval),
        effectiveApproval: str(e.effectiveApproval),
        hasApprovalClassifier: bool(e.hasApprovalClassifier),
      }
    }),
    externalNotes: strings(o.externalNotes),
    externalToolsEnabled: bool(o.externalToolsEnabled),
    externalApproval: { home: str(approval.home), project: str(approval.project) },
  }
}

export function parseHelpReport(data: unknown): HelpReport {
  const o = asObject(data)
  return { builtIn: parseCommands(o.builtIn), plugins: parseCommands(o.plugins) }
}

function parseDirectoryRule(data: unknown): DirectoryRule | null {
  const { path, mode } = asObject(data)
  if (typeof path !== 'string' || !path || (mode !== 'read' && mode !== 'write')) return null
  return { path, mode }
}

export function parseAccessReport(data: unknown): AccessReport | null {
  const o = asObject(data)
  if (!Array.isArray(o.rules)) return null
  const rules: DirectoryRule[] = []
  for (const item of o.rules) {
    const rule = parseDirectoryRule(item)
    if (!rule) return null
    rules.push(rule)
  }
  if (o.scope === 'default') return { scope: 'default', rules }
  const workspace = parseDirectoryRule(o.workspace)
  if (o.scope !== 'session' || !workspace || typeof o.description !== 'string') return null
  return { scope: 'session', workspace, rules, description: o.description }
}

export function parseDocument(data: unknown): ReportDocument {
  const o = asObject(asObject(data).document)
  return {
    title: str(o.title),
    blocks: arr(o.blocks).map((item) => {
      const b = asObject(item)
      return {
        type: str(b.type),
        columns: strings(b.columns),
        rows: arr(b.rows).map(strings),
        lines: strings(b.lines),
        omitted: num(b.omitted),
      }
    }),
  }
}

export function parseSavedSessions(data: unknown): SavedSession[] {
  return arr(asObject(data).sessions).map(parseSessionSummary)
}

export function parseModelCatalog(data: unknown): ModelCatalog {
  const o = asObject(data)
  return {
    models: arr(o.models).map((item) => {
      const m = asObject(item)
      return {
        provider: str(m.provider),
        model: str(m.model),
        protocol: str(m.protocol),
        type: str(m.type),
        current: bool(m.current),
        credentialReady: bool(m.credentialReady),
        contextWindows: arr(m.contextWindows).filter((w): w is number => typeof w === 'number'),
        thinking: bool(m.thinking),
        thinkingCanDisable: bool(m.thinkingCanDisable),
        thinkingEfforts: strings(m.thinkingEfforts),
        serviceTiers: strings(m.serviceTiers),
        speeds: strings(m.speeds),
        imageInput: bool(m.imageInput),
        maxTokens: optNum(m.maxTokens),
      }
    }),
    pending: parsePending(o.pending),
  }
}

export function parseOptions(value: unknown): SessionOption[] {
  return arr(value).map((item) => {
    const o = asObject(item)
    return {
      id: str(o.id),
      name: str(o.name),
      category: str(o.category),
      current: str(o.current),
      switch: bool(o.switch),
      description: optStr(o.description),
      values: arr(o.values).map((entry) => {
        const v = asObject(entry)
        return {
          value: str(v.value),
          name: str(v.name),
          command: str(v.command),
          description: optStr(v.description),
          group: optStr(v.group),
        }
      }),
    }
  })
}

export function parseOptionCatalog(data: unknown, pendingKey = 'pending'): OptionCatalog {
  const o = asObject(data)
  return { options: parseOptions(o.options), pending: parsePending(o[pendingKey]) }
}

export function parseAgents(data: unknown): AgentsReport {
  const o = asObject(data)
  const limits = asObject(o.limits)
  return {
    enabled: bool(o.enabled),
    concurrency: num(o.concurrency),
    limits: {
      modelCalls: optNum(limits.modelCalls),
      toolCalls: optNum(limits.toolCalls),
      durationSeconds: optNum(limits.durationSeconds),
    },
    agents: arr(o.agents).map((item) => {
      const a = asObject(item)
      const model = asObject(a.model)
      return {
        name: str(a.name),
        description: str(a.description),
        custom: bool(a.custom),
        model: {
          provider: optStr(model.provider),
          model: optStr(model.model),
          thinking: optStr(model.thinking),
          context: optNum(model.context),
          tier: optStr(model.tier),
          speed: optStr(model.speed),
        },
        tools: Array.isArray(a.tools) ? strings(a.tools) : null,
      }
    }),
    notes: strings(o.notes),
  }
}

export function parseSkills(data: unknown): SkillsReport {
  const o = asObject(data)
  return {
    enabled: bool(o.enabled),
    skills: arr(o.skills).map((item) => {
      const s = asObject(item)
      return { name: str(s.name), description: str(s.description), source: str(s.source), location: str(s.location) }
    }),
  }
}

export function parseMcp(data: unknown): McpReport {
  const o = asObject(data)
  return {
    enabled: bool(o.enabled),
    servers: arr(o.servers).map((item) => {
      const s = asObject(item)
      return {
        name: str(s.name),
        source: str(s.source),
        transport: str(s.transport),
        status: str(s.status),
        tools: strings(s.tools),
        error: str(s.error),
        // An older server omits both: treat its servers as on and in effect.
        enabled: s.enabled === undefined ? true : bool(s.enabled),
        effective: s.effective === undefined ? true : bool(s.effective),
      }
    }),
    notes: strings(o.notes),
  }
}

export function parsePlugins(data: unknown): PluginsReport {
  const o = asObject(data)
  return {
    enabled: bool(o.enabled),
    plugins: arr(o.plugins).map((item) => {
      const p = asObject(item)
      return {
        directory: str(p.directory),
        source: str(p.source),
        name: optStr(p.name),
        enabled: typeof p.enabled === 'boolean' ? p.enabled : null,
        effective: bool(p.effective),
        loaded: bool(p.loaded),
        tools: num(p.tools),
        commands: num(p.commands),
        hooks: num(p.hooks),
        error: str(p.error),
      }
    }),
    notes: strings(o.notes),
  }
}

export function parseBashPreviews(data: unknown): BashPreview[] {
  return arr(asObject(data).previews).flatMap((item) => {
    const preview = asObject(item)
    if (typeof preview.background !== 'boolean' || !str(preview.id)) return []
    return [{ id: str(preview.id), background: preview.background, text: str(preview.text).slice(-8192) }]
  })
}

export function parsePreviewChange(event: ServerEvent) {
  if (event.type !== 'bash.preview') return
  const { id, text, finished } = event.data
  if (typeof id !== 'string' || !id || typeof text !== 'string' || typeof finished !== 'boolean') return
  return { id, item: finished ? null : { id, background: false, text: text.slice(-8192) } }
}

export function parseTaskChange(event: ServerEvent) {
  if (event.type !== 'bash.task') return
  const task = parseTask(event.data.task)
  if (!task.id) return
  return { id: task.id, item: { ...task, suffix: str(event.data.text).slice(-8192) } }
}

export function parseTasks(data: unknown): BackgroundTask[] {
  return arr(asObject(data).tasks).map(parseTask)
}

function parseTask(item: unknown): BackgroundTask {
  const o = asObject(item)
  return {
    id: str(o.id),
    command: str(o.command),
    workingDirectory: str(o.workingDirectory),
    status: str(o.status),
    exitCode: optNum(o.exitCode),
    startedUtc: optStr(o.startedUtc),
    finishedUtc: optStr(o.finishedUtc),
    logStartOffset: num(o.logStartOffset),
    logEndOffset: num(o.logEndOffset),
  }
}

export function parseTaskLog(data: unknown): TaskLog {
  const o = asObject(data)
  return { text: str(o.text), nextOffset: num(o.nextOffset), hasMore: bool(o.hasMore) }
}

export function parseModelsReport(data: unknown) {
  const { models } = asObject(data)
  if (!Array.isArray(models)) return null
  const groups = new Map<string, { model: string; current: boolean }[]>()
  for (const item of models) {
    const { provider, model, current } = asObject(item)
    if (typeof provider !== 'string' || typeof model !== 'string' || typeof current !== 'boolean') return null
    const entries = groups.get(provider) ?? []
    entries.push({ model, current })
    groups.set(provider, entries)
  }
  return Array.from(groups, ([provider, entries]) => ({ provider, entries }))
}
