<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import { server } from '@/app/server'
import { t } from '@/i18n'
import { describeProgress, formatElapsed } from '@/session/progress'
import { useConversationWidth } from '@/composables/conversation-width'
import SkySpinner from '@/components/ambient/SkySpinner.vue'
import { useSkyMirror } from '@/theme/themes/sky-mirror'
import InkSpinner from '@/components/ambient/InkSpinner.vue'
import LavenderSpinner from '@/components/ambient/LavenderSpinner.vue'
import PetalSpinner from '@/components/ambient/PetalSpinner.vue'
import PrideSpinner from '@/components/ambient/PrideSpinner.vue'
import { useInk } from '@/theme/themes/ink'
import { useLavender } from '@/theme/themes/lavender'
import { usePride } from '@/theme/themes/pride'
import { useSakura } from '@/theme/themes/sakura'
import { useTheme } from '@/theme/theme'

const { theme } = useTheme()
const sky = useSkyMirror()
const sakura = useSakura()
const pride = usePride()
const ink = useInk()
const lavender = useLavender()
const petalSpinner = computed(() => theme.value === 'sakura' && sakura.spinner.value)
const prideSpinner = computed(() => theme.value === 'pride' && pride.spinner.value)
const inkSpinner = computed(() => theme.value === 'ink' && ink.spinner.current.value)
const lavenderSpinner = computed(() => theme.value === 'lavender' && lavender.spinner.current.value)

const model = server.model
const { fullWidth } = useConversationWidth()

// A once-a-second clock drives both the elapsed time and the retry countdown.
// It runs only while there is a step to show.
const now = ref(Date.now())
const progress = computed(() => describeProgress(model.step, model.interactions, now.value))
const since = computed(() => {
  const pending = model.interactions.find((item) => item.kind === 'approval')
    ?? model.interactions.find((item) => item.kind === 'question')
  return pending?.openedAt ?? model.stepSince
})

let timer: ReturnType<typeof setInterval> | undefined
function stop(): void {
  clearInterval(timer)
  timer = undefined
}

watch(
  () => progress.value?.id ?? null,
  (id) => {
    if (id === null) return stop()
    now.value = Date.now()
    if (timer === undefined) timer = setInterval(() => (now.value = Date.now()), 1000)
  },
  { immediate: true },
)

onBeforeUnmount(stop)

const text = computed(() => {
  const line = progress.value
  if (!line) return ''
  const label = t(line.key, line.params)
  return line.countdown === null ? label : `${label}, ${formatElapsed(line.countdown)}`
})

const elapsed = computed(() => formatElapsed(now.value - since.value))
</script>

<template>
  <!-- One line, and it must not grow. A wrapping status is a flex item in the
       session column; its content height would take the transcript's space,
       leave a sliver of the conversation, and make scrolling jump. The full
       line is in the tooltip. A long retry reason also stays on the live round.
       Only the text is a live region. The timer sits outside it so a screen
       reader is not told the time every second. -->
  <div v-if="progress" class="conv-column text-muted-foreground flex w-full shrink-0 items-center gap-2 overflow-hidden py-1 text-sm" :data-full="fullWidth ? '' : undefined">
    <PetalSpinner v-if="petalSpinner" :variant="sakura.spinnerStyle.value" class="size-4 shrink-0" />
    <PrideSpinner v-else-if="prideSpinner" :variant="pride.spinnerStyle.value" class="size-4 shrink-0" />
    <SkySpinner v-else-if="theme === 'sky-mirror' && sky.spinner.value" :variant="sky.spinnerStyle.current.value" class="size-4 shrink-0" />
    <InkSpinner v-else-if="inkSpinner" :variant="ink.spinnerStyle.current.value" class="size-4 shrink-0" />
    <LavenderSpinner v-else-if="lavenderSpinner" :variant="lavender.spinnerStyle.current.value" class="size-4 shrink-0" />
    <Loader2 v-else class="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
    <span role="status" aria-live="polite" class="min-w-0 flex-1 truncate" :title="text">{{ text }}</span>
    <span v-if="model.preferences?.estimatedTokens && model.streamedTokens !== null && (progress.key === 'progress.thinking' || progress.key === 'progress.writing')" class="shrink-0 font-mono text-xs tabular-nums">
      ~{{ t('est.count', { count: model.streamedTokens }) }}
    </span>
    <span class="shrink-0 font-mono text-xs tabular-nums" :title="t('progress.elapsed')">{{ elapsed }}</span>
  </div>
</template>
