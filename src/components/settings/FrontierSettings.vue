<script setup lang="ts">
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { useFrontier } from '@/theme/themes/frontier'
import SettingRow from './SettingRow.vue'
import SettingsGroup from './SettingsGroup.vue'

const frontier = useFrontier()
</script>

<template>
  <SettingsGroup :title="t('settings.palette.frontierIntelligence')" scope="browser">
    <SettingRow :label="t('settings.frontier.mark')" :help="t('settings.frontier.mark.help')" label-for="set-frontier-mark">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-frontier-mark" :model-value="frontier.mark.current.value" @update:model-value="(value) => frontier.mark.set(value === true)" />
      </div>
    </SettingRow>
  </SettingsGroup>
</template>
