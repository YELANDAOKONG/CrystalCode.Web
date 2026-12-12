<script setup lang="ts">
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { useDeepExploration } from '@/theme/themes/deepExploration'
import SettingRow from './SettingRow.vue'
import SettingsGroup from './SettingsGroup.vue'

const deepExploration = useDeepExploration()
</script>

<template>
  <SettingsGroup :title="t('settings.palette.deepExploration')" scope="browser">
    <SettingRow :label="t('settings.deepExploration.slogan')" :help="t('settings.deepExploration.slogan.help')" label-for="set-deep-exploration-slogan">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-deep-exploration-slogan" :model-value="deepExploration.slogan.current.value" @update:model-value="(value) => deepExploration.slogan.set(value === true)" />
      </div>
    </SettingRow>
    <SettingRow :label="t('settings.deepExploration.mark')" :help="t('settings.deepExploration.mark.help')" label-for="set-deep-exploration-mark">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-deep-exploration-mark" :model-value="deepExploration.mark.current.value" @update:model-value="(value) => deepExploration.mark.set(value === true)" />
      </div>
    </SettingRow>
  </SettingsGroup>
</template>
