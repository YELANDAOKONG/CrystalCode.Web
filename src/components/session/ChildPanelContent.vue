<script setup lang="ts">
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { childPanelMode } from '@/composables/child-panel'
import { t } from '@/i18n'
import type { ChildSummary } from '@/protocol/types'
import ChildTaskList from './ChildTaskList.vue'
import ChildSessionInfo from './ChildSessionInfo.vue'

defineProps<{ summary: ChildSummary }>()
const tab = defineModel<string>('tab', { required: true })
</script>

<template>
  <Tabs v-if="childPanelMode === 'tabs'" v-model="tab" class="h-full min-h-0 gap-4">
    <TabsList class="h-auto w-full shrink-0" :aria-label="t('header.panel')">
      <TabsTrigger class="min-h-11 md:min-h-8" value="activity">{{ t('report.section.activity') }}</TabsTrigger>
      <TabsTrigger class="min-h-11 md:min-h-8" value="session">{{ t('settings.tab.session') }}</TabsTrigger>
    </TabsList>
    <TabsContent value="activity" class="min-h-0 overflow-y-auto overscroll-contain px-1 pb-1 focus-visible:ring-2">
      <ChildTaskList :todos="summary.todos" :card="false" />
    </TabsContent>
    <TabsContent value="session" class="min-h-0 overflow-y-auto overscroll-contain px-1 pb-1 focus-visible:ring-2">
      <ChildSessionInfo :summary="summary" />
    </TabsContent>
  </Tabs>
  <div v-else class="flex h-full min-h-0 flex-col gap-6 overflow-y-auto overscroll-contain px-1 pb-1" tabindex="0">
    <ChildTaskList :todos="summary.todos" :card="false" />
    <ChildSessionInfo :summary="summary" />
  </div>
</template>
