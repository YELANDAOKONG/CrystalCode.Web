import { computed, ref } from 'vue'
import { loadPreference, savePreference } from '@/connection/storage'

// The defaults are the compact look. The earlier, more literal layout is one
// choice away: cards for tool calls, nothing opened or folded for the reader.
//
// How tool calls are listed: one card each; two or more in a row folded into a
// group while a single call stays a card; the same with a single call as a
// quiet line; or a single call also as a group of one.
const TOOL_FOLDINGS = ['each', 'group', 'line', 'single-group'] as const
export type ToolFolding = (typeof TOOL_FOLDINGS)[number]
const stored = loadPreference('tool-grouping')
const toolFolding = ref<ToolFolding>(TOOL_FOLDINGS.find((value) => value === stored) ?? 'single-group')
const groupTools = computed(() => toolFolding.value !== 'each')
const quietTools = computed(() => toolFolding.value === 'line')
const groupSingleTool = computed(() => toolFolding.value === 'single-group')
// How earlier thinking blocks or tool calls close by themselves: not at all,
// all but the newest, or all of them once the turn ends.
const STEP_FOLDINGS = ['off', 'earlier', 'done'] as const
export type StepFolding = (typeof STEP_FOLDINGS)[number]
// A value the first build of run folding saved is read as `earlier`.
function loadStepFolding(name: string, legacyOn: string, legacyOff: string): StepFolding {
  const value = loadPreference(name)
  return STEP_FOLDINGS.find((mode) => mode === value) ?? (value === legacyOn || value === 'newest' ? 'earlier' : value === legacyOff ? 'off' : 'done')
}
const foldTools = ref<StepFolding>(loadStepFolding('tool-latest', 'open', 'keep'))
const foldThinking = ref<StepFolding>(loadStepFolding('thinking-fold', 'fold', 'keep'))
// Runs of thinking and tool steps between two messages fold the same three
// ways, with the newest run kept open under `earlier`.
const runFolding = ref<StepFolding>(loadStepFolding('run-fold', 'fold', 'keep'))
const foldRuns = computed(() => runFolding.value !== 'off')
const keepNewestRun = computed(() => runFolding.value === 'earlier')
const reopenPreviousSteps = ref(loadPreference('reopen-previous-steps') === 'on')
export const MESSAGE_PREVIEWS = ['4', '8', '12', '16', '24', '32', '64', 'off'] as const
export type MessagePreview = (typeof MESSAGE_PREVIEWS)[number]
const savedMessagePreview = loadPreference('message-preview')
const messagePreview = ref<MessagePreview>(MESSAGE_PREVIEWS.find((value) => value === savedMessagePreview) ?? '16')

export const BASH_MODES = ['off', 'compact', 'expanded'] as const
export type BashMode = (typeof BASH_MODES)[number]
export const BASH_LINES = ['3', '6', '8', '12', '16'] as const
export const BASH_INTERVALS = ['250', '500', '1000', '2000'] as const
const savedLines = loadPreference('bash-lines')
const savedInterval = loadPreference('bash-interval')
const bashLines = ref<string>(BASH_LINES.find(value => value === savedLines) ?? '8')
const bashInterval = ref<string>(BASH_INTERVALS.find(value => value === savedInterval) ?? '500')
const storedBashMode = loadPreference('bash-preview')
const bashMode = ref<BashMode>(BASH_MODES.find(mode => mode === storedBashMode) ?? 'compact')

const fadeIn = ref(loadPreference('block-fade') !== 'off')

export function useDisplayStyle() {
  return {
    bashMode,
    bashLines,
    bashInterval,
    setBashLines(value: string) {
      if (!BASH_LINES.some(option => option === value)) return
      bashLines.value = value
      savePreference('bash-lines', value)
    },
    setBashInterval(value: string) {
      if (!BASH_INTERVALS.some(option => option === value)) return
      bashInterval.value = value
      savePreference('bash-interval', value)
    },
    setBashMode(mode: BashMode) {
      bashMode.value = mode
      savePreference('bash-preview', mode)
    },
    toolFolding,
    groupTools,
    quietTools,
    groupSingleTool,
    foldTools,
    foldThinking,
    runFolding,
    foldRuns,
    keepNewestRun,
    reopenPreviousSteps,
    messagePreview,
    fadeIn,
    setToolFolding(value: ToolFolding) {
      toolFolding.value = value
      savePreference('tool-grouping', value)
    },
    setFoldTools(value: StepFolding) {
      foldTools.value = value
      savePreference('tool-latest', value)
    },
    setRunFolding(value: StepFolding) {
      runFolding.value = value
      savePreference('run-fold', value)
    },
    setReopenPreviousSteps(value: boolean) {
      reopenPreviousSteps.value = value
      savePreference('reopen-previous-steps', value ? 'on' : 'off')
    },
    setMessagePreview(value: MessagePreview) {
      messagePreview.value = value
      savePreference('message-preview', value)
    },
    setFadeIn(value: boolean) {
      fadeIn.value = value
      savePreference('block-fade', value ? 'on' : 'off')
    },
    setFoldThinking(value: StepFolding) {
      foldThinking.value = value
      savePreference('thinking-fold', value)
    },
  }
}
