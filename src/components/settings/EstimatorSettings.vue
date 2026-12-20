<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { server } from '@/app/server'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import type { Estimator } from '@/protocol/estimator'
import SettingsGroup from './SettingsGroup.vue'
import SessionChoice from './SessionChoice.vue'
import SettingRow from './SettingRow.vue'

const model = server.model
const status = ref<Awaited<ReturnType<typeof server.loadEstimator>>>()
const statistics = ref<Awaited<ReturnType<typeof server.estimatorStatistics>>>()
const choices = ref<Estimator[]>([])
const loading = ref(false)
const saving = ref(false)
const confirming = ref(false)
const live = computed(() => server.phase.value === 'live')
const locked = computed(() => !live.value || !server.isAdmin.value || loading.value || saving.value ||
  model.turnActive || model.activity === 'compacting')
function label(item: Estimator): string {
  const name = 'name' in item ? item.name : item.type
  const title = name.split('_').filter(Boolean).map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
  return item.type === 'plugin' ? item.plugin + ' / ' + (title || name) : title || name
}

const key = (item: Estimator) => JSON.stringify(item)
const options = computed(() => choices.value.map(item => ({ value: key(item), label: label(item), help: '' })))
let read: AbortController | undefined
let write: AbortController | undefined

async function refresh() {
  read?.abort()
  confirming.value = false
  if (!live.value || saving.value) return
  const controller = new AbortController()
  read = controller
  loading.value = true
  const [info, list, stats] = await Promise.all([
    server.loadEstimator(controller.signal),
    server.can('GET /estimators') ? server.loadEstimators(controller.signal) : undefined,
    server.can('GET /estimator/statistics') ? server.estimatorStatistics(false, controller.signal) : undefined,
  ])
  if (controller.signal.aborted) return
  status.value = info
  choices.value = list ?? []
  statistics.value = stats
  loading.value = false
}

async function change(value: string | null) {
  if (locked.value) return
  const choice = choices.value.find(item => key(item) === value)
  if (value !== null && !choice) return
  const controller = new AbortController()
  write = controller
  saving.value = true
  confirming.value = false
  if (choice) await server.saveEstimator(choice, controller.signal)
  else await server.estimatorStatistics(true, controller.signal)
  if (controller.signal.aborted) return
  saving.value = false
  await refresh()
}

watch([live, () => model.sessionId, () => model.snapshotRevision, () => model.chrome?.provider,
  () => model.chrome?.model, () => model.options.find(item => item.id === 'token_estimator')?.current,
  () => model.turnActive], () => {
  status.value = undefined
  statistics.value = undefined
  void refresh()
}, { immediate: true })
onBeforeUnmount(() => { read?.abort(); write?.abort() })
</script>

<template>
  <SettingsGroup :title="t('est.title')" scope="server">
    <SettingRow :label="t('est.active')" :help="status ? status.provider + ' / ' + status.model : undefined">
      <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span v-if="status" class="break-all font-mono">{{ label(status.active) }}<template v-if="key(status.active) !== key(status.resolved)"> → {{ label(status.resolved) }}</template></span>
        <Button size="sm" variant="outline" :disabled="!live || loading || saving" @click="refresh">{{ t('catalog.refresh') }}</Button>
      </div>
    </SettingRow>
    <SessionChoice v-if="status && options.length" id="set-estimator" :label="t('est.next')"
      :help="status.restartRequired ? t('est.restart') : undefined" :options="options" :current="key(status.configured)"
      :disabled="locked || !server.can('PUT /estimator')" admin :loading="saving" @change="change" />
    <SettingRow v-if="statistics?.supported" :label="t('est.learning')"
      :help="t('est.samples', { accepted: statistics.accepted, rejected: statistics.rejected })"
      :note="statistics.error === null ? undefined : t('est.error', { error: (statistics.error * 100).toFixed(1) })">
      <Button v-if="server.isAdmin.value && server.can('DELETE /estimator/statistics')" variant="outline" size="sm"
        :disabled="locked" @click="confirming = true">{{ t('est.reset') }}</Button>
    </SettingRow>
    <div v-if="confirming" class="space-y-2 py-3 text-sm" role="group" :aria-label="t('est.reset')">
      <p>{{ t('est.warning') }}</p>
      <div class="flex justify-end gap-2">
        <Button size="sm" variant="outline" @click="confirming = false">{{ t('common.cancel') }}</Button>
        <Button size="sm" variant="destructive" :disabled="locked" @click="change(null)">{{ t('common.confirm') }}</Button>
      </div>
    </div>
  </SettingsGroup>
</template>
