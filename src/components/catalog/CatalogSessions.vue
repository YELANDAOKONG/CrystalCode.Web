<script setup lang="ts">
import { ref, watch } from 'vue'
import { server } from '@/app/server'
import SessionBrowser from '@/components/session/SessionBrowser.vue'
import { Switch } from '@/components/ui/switch'
import { useBusy } from '@/composables/busy'
import { useQuery } from '@/composables/query'
import { t } from '@/i18n'
import CatalogPane from './CatalogPane.vue'

const emit = defineEmits<{ leave: [] }>()
const { isAdmin } = server

const all = ref(false)
const { data, loading, failed, reload } = useQuery(() => server.loadSessions(all.value))
watch(all, () => void reload())

// /resume replaces the session in this process. The transcript redraws from
// the conversation.replayed event, so the dialog only has to get out of the way.
const { busy, anyBusy, run } = useBusy()
async function resume(id: string): Promise<void> {
  const result = await run(id, () => server.send(`/resume ${id}`))
  if (result?.accepted) emit('leave')
}
</script>

<template>
  <CatalogPane :loading="loading" :failed="failed" :empty="!data || data.length === 0" :empty-text="t('catalog.sessions.empty')" @refresh="reload">
    <template #actions>
      <label class="flex min-h-10 items-center gap-2 text-sm">
        <Switch v-model="all" />
        {{ t('catalog.sessions.all') }}
      </label>
    </template>
    <SessionBrowser
      v-if="data"
      :sessions="data"
      :show-workspace="all"
      :disabled="!isAdmin || anyBusy() || loading"
      :busy-id="data.find(item => busy(item.id))?.id"
      @resume="resume"
      @moved="reload"
    />
  </CatalogPane>
</template>
