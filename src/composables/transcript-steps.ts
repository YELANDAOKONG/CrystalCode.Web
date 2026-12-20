import { computed } from 'vue'
import type { LiveRound } from '@/protocol/types'
import { foldRuns, groupToolBlocks, type Block, type FoldedBlock } from '@/session/blocks'
import { useDisplayStyle } from './display-style'

export function useTranscriptSteps(
  history: () => Block[],
  currentBlocks: () => Block[],
  live: () => LiveRound | null,
  isActive: () => boolean,
  nextIndex: () => number,
) {
  const { groupTools, groupSingleTool, foldRuns: foldRunsSetting, keepNewestRun, foldThinking, foldTools, reopenPreviousSteps } = useDisplayStyle()

  // The round still streaming is drawn with the saved blocks, so a run of
  // thinking and tool calls folds as one whether or not it has finished.
  const liveBlocks = computed<Block[]>(() => {
    const current = live()
    if (!current) return []
    // Match toBlocks keys across the live round commit so disclosures keep their state.
    const list: Block[] = []
    const index = nextIndex()
    if (current.reasoning) list.push({ kind: 'reasoning', key: `r${index}`, text: current.reasoning, streaming: true })
    if (current.text) list.push({ kind: 'message', key: `m${index + list.length}`, role: 'assistant', text: current.text, content: [], streaming: true })
    for (const call of current.toolCalls) list.push({ kind: 'tool', key: `t${call.callId}`, call, result: null, running: true })
    return list
  })
  function groupSteps(list: Block[]): FoldedBlock[] {
    return foldRuns(groupToolBlocks(list, groupTools.value, groupSingleTool.value), foldRunsSetting.value)
  }

  const turnEntries = computed(() => ({
    history: groupSteps(history()),
    current: groupSteps([...currentBlocks(), ...liveBlocks.value]),
  }))
  const entries = computed(() => [...turnEntries.value.history, ...turnEntries.value.current])

  // A step inside a folded run closes with it. "Fold after the reply" limits
  // automatic expansion to the active turn unless the reader allows reopening.
  const latest = computed(() => {
    const result = { reasoning: null as string | null, tool: null as string | null, run: null as string | null }
    const reopenHistory = isActive() && reopenPreviousSteps.value
    const runEntries = keepNewestRun.value || reopenHistory ? entries.value : isActive() ? turnEntries.value.current : []
    for (const entry of runEntries) {
      if (entry.kind === 'process' || entry.kind === 'reasoning' || entry.kind === 'tool' || entry.kind === 'toolgroup') result.run = entry.key
    }
    const visit = (entry: FoldedBlock, active: boolean) => {
      if (entry.kind === 'process') {
        if (entry.key === result.run) entry.steps.forEach((step) => visit(step, active))
      } else if (entry.kind === 'reasoning' && (active || foldThinking.value === 'earlier')) {
        result.reasoning = entry.key
      } else if ((entry.kind === 'tool' || entry.kind === 'toolgroup') && (active || foldTools.value === 'earlier')) {
        result.tool = entry.key
      }
    }
    turnEntries.value.history.forEach((entry) => visit(entry, reopenHistory))
    turnEntries.value.current.forEach((entry) => visit(entry, isActive()))
    return result
  })

  return { entries, latest }
}
