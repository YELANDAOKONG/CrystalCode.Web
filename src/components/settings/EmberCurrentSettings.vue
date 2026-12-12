<script setup lang="ts">
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { useEmberCurrent } from '@/theme/themes/emberCurrent'
import SettingRow from './SettingRow.vue'
import SettingsGroup from './SettingsGroup.vue'

const emberCurrent = useEmberCurrent()
</script>

<template>
  <SettingsGroup :title="t('settings.palette.emberCurrent')" scope="browser">
    <SettingRow :label="t('settings.emberCurrent.slogan')" :help="t('settings.emberCurrent.slogan.help')" label-for="set-ember-current-slogan">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-ember-current-slogan" :model-value="emberCurrent.slogan.current.value" @update:model-value="(value) => emberCurrent.slogan.set(value === true)" />
      </div>
    </SettingRow>
    <SettingRow :label="t('settings.emberCurrent.mark')" :help="t('settings.emberCurrent.mark.help')" label-for="set-ember-current-mark">
      <div class="flex items-center sm:justify-end">
        <Switch id="set-ember-current-mark" :model-value="emberCurrent.mark.current.value" @update:model-value="(value) => emberCurrent.mark.set(value === true)" />
      </div>
    </SettingRow>
  </SettingsGroup>
</template>
