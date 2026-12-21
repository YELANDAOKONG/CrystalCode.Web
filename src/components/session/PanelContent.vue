<script setup lang="ts">
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { showSessionPanel } from '@/composables/session-panel'
import { t } from '@/i18n'
import SessionStatus from './SessionStatus.vue'
import SidePanel from './SidePanel.vue'

defineProps<{ open: boolean }>()
const tab = defineModel<string>({ required: true })
const emit = defineEmits<{ openPursue: [] }>()
</script>

<template>
  <Tabs v-if="showSessionPanel" v-model="tab" class="h-full min-h-0 gap-4">
    <TabsList class="h-auto w-full shrink-0" :aria-label="t('header.panel')">
      <TabsTrigger class="min-h-11 md:min-h-8" value="activity">{{ t('report.section.activity') }}</TabsTrigger>
      <TabsTrigger class="min-h-11 md:min-h-8" value="session">{{ t('settings.tab.session') }}</TabsTrigger>
    </TabsList>
    <TabsContent value="activity" class="min-h-0 overflow-y-auto overscroll-contain px-1 pb-1 focus-visible:ring-2">
      <SidePanel @open-pursue="emit('openPursue')" />
    </TabsContent>
    <TabsContent value="session" class="min-h-0 overflow-y-auto overscroll-contain px-1 pb-1 focus-visible:ring-2">
      <SessionStatus v-if="open" />
    </TabsContent>
  </Tabs>
  <div v-else class="min-h-0 overflow-y-auto overscroll-contain px-1">
    <SidePanel @open-pursue="emit('openPursue')" />
  </div>
</template>
