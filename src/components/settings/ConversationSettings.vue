<script setup lang="ts">
import { computed } from 'vue'
import { server } from '@/app/server'
import { Switch } from '@/components/ui/switch'
import { BASH_LINES, BASH_MODES, type BashMode, MESSAGE_PREVIEWS, useDisplayStyle, type MessagePreview, type StepFolding, type ToolFolding } from '@/composables/display-style'
import { t, type MessageKey } from '@/i18n'
import { useMessageNavigation } from '@/composables/message-navigation'
import type { Preferences } from '@/protocol/types'
import ChoiceSelect from './ChoiceSelect.vue'
import SettingRow from './SettingRow.vue'
import SettingsGroup from './SettingsGroup.vue'

const model = server.model
const { enabled: navigationEnabled, side: navigationSide, density: navigationDensity, setEnabled: setNavigationEnabled, setSide: setNavigationSide, setDensity: setNavigationDensity } = useMessageNavigation()
const { canOperate, isAdmin } = server
const {
  bashMode, setBashMode, bashLines, setBashLines,
  toolFolding, foldTools, foldThinking, runFolding, reopenPreviousSteps, messagePreview,
  setToolFolding, setFoldTools, setFoldThinking, setRunFolding, setReopenPreviousSteps, setMessagePreview,
} = useDisplayStyle()

const foldingOptions = (): { value: string; label: string; help: string }[] => [
  { value: 'each', label: t('settings.toolFolding.each'), help: '' },
  { value: 'group', label: t('settings.toolFolding.group'), help: '' },
  { value: 'line', label: t('settings.toolFolding.line'), help: '' },
  { value: 'single-group', label: t('settings.toolFolding.singleGroup'), help: '' },
]

const stepOptions = (): { value: string; label: string; help: string }[] => [
  { value: 'off', label: t('settings.stepFolding.off'), help: '' },
  { value: 'earlier', label: t('settings.stepFolding.earlier'), help: '' },
  { value: 'done', label: t('settings.stepFolding.done'), help: '' },
]

const messagePreviewOptions = () => MESSAGE_PREVIEWS.map((value) => ({
  value,
  label: value === 'off' ? t('settings.messagePreview.off') : t('settings.messagePreview.lines', { count: value }),
  help: '',
}))

// The wire names are the engine's `VerboseTarget` values.
const TARGETS = [
  ['tools', 'verboseTools'],
  ['commands', 'verboseCommands'],
  ['results', 'verboseResults'],
  ['calls', 'verboseCalls'],
  ['approvals', 'verboseApprovals'],
  ['review', 'verboseReview'],
  ['thinking', 'verboseThinking'],
] as const satisfies readonly (readonly [string, keyof Preferences])[]

const preferences = computed(() => model.preferences)

function toggle(target: string, enabled: boolean | 'indeterminate'): void {
  void server.setVerbose(target, enabled === true)
}

// /tokens takes on or off. Admin: it writes config.json.
const setTokens = (on: boolean | 'indeterminate') => void server.send(`/tokens ${on === true ? 'on' : 'off'}`)
</script>

<template>
  <div class="space-y-8">
    <SettingsGroup v-if="preferences" :title="t('settings.verbose')" :help="t('settings.verbose.help')" scope="server">
      <SettingRow
        v-for="[target, field] in TARGETS"
        :key="target"
        :label="t(`verbose.${target}` as MessageKey)"
        :label-for="`verbose-${target}`"
      >
        <div class="flex items-center sm:justify-end">
          <Switch
            :id="`verbose-${target}`"
            :model-value="preferences[field] as boolean"
            :disabled="!canOperate"
            @update:model-value="(value) => toggle(target, value)"
          />
        </div>
      </SettingRow>
      <SettingRow
        :label="t('settings.tokens')"
        :help="t('settings.tokens.help')"
        :note="canOperate && !isAdmin ? t('settings.adminOnly') : undefined"
        label-for="set-tokens"
      >
        <div class="flex items-center sm:justify-end">
          <Switch id="set-tokens" :model-value="preferences.estimatedTokens" :disabled="!isAdmin" @update:model-value="setTokens" />
        </div>
      </SettingRow>
    </SettingsGroup>

    <SettingsGroup v-if="server.can('GET /bash/previews')" :title="t('bash.preview')" scope="browser">
      <SettingRow :label="t('bash.mode')" :help="t('bash.help')" label-for="set-bash">
        <ChoiceSelect id="set-bash" :options="BASH_MODES.map(value => ({ value, label: t(`bash.${value}`), help: '' }))"
          :model-value="bashMode" @change="(v) => setBashMode(v as BashMode)" />
      </SettingRow>
      <template v-if="bashMode !== 'off'">
        <SettingRow :label="t('bash.lines')" label-for="set-bash-lines">
          <ChoiceSelect id="set-bash-lines" :model-value="bashLines" @change="setBashLines"
            :options="BASH_LINES.map(value => ({ value, label: t('settings.messagePreview.lines', { count: value }), help: '' }))" />
        </SettingRow>
      </template>
    </SettingsGroup>

    <SettingsGroup :title="t('settings.messageNavigation')" scope="browser">
      <SettingRow :label="t('settings.messageNavigation')" :help="t('settings.messageNavigation.help')" label-for="set-message-navigation">
        <div class="flex items-center sm:justify-end">
          <Switch id="set-message-navigation" :model-value="navigationEnabled" @update:model-value="setNavigationEnabled" />
        </div>
      </SettingRow>
      <SettingRow v-if="navigationEnabled" :label="t('settings.messageNavigation.side')" label-for="set-message-navigation-side">
        <ChoiceSelect
          id="set-message-navigation-side"
          :model-value="navigationSide"
          :options="[
            { value: 'left', label: t('settings.messageNavigation.left'), help: '' },
            { value: 'right', label: t('settings.messageNavigation.right'), help: '' },
          ]"
          @change="setNavigationSide"
        />
      </SettingRow>
      <SettingRow v-if="navigationEnabled" :label="t('settings.messageNavigation.density')" label-for="set-message-navigation-density">
        <ChoiceSelect
          id="set-message-navigation-density"
          :model-value="navigationDensity"
          :options="[
            { value: 'compact', label: t('settings.messageNavigation.compact'), help: '' },
            { value: 'standard', label: t('settings.messageNavigation.standard'), help: '' },
            { value: 'comfortable', label: t('settings.messageNavigation.comfortable'), help: '' },
          ]"
          @change="setNavigationDensity"
        />
      </SettingRow>
    </SettingsGroup>

    <SettingsGroup :title="t('settings.group.layout')" scope="browser">
      <SettingRow :label="t('settings.messagePreview')" :help="t('settings.messagePreview.help')" label-for="set-message-preview">
        <ChoiceSelect id="set-message-preview" :options="messagePreviewOptions()" :model-value="messagePreview" @change="(value) => setMessagePreview(value as MessagePreview)" />
      </SettingRow>
      <SettingRow :label="t('settings.toolFolding')" :help="t('settings.toolFolding.help')" label-for="set-tool-folding">
        <ChoiceSelect id="set-tool-folding" :options="foldingOptions()" :model-value="toolFolding" @change="(v) => setToolFolding(v as ToolFolding)" />
      </SettingRow>
      <SettingRow :label="t('settings.foldTools')" :help="t('settings.foldTools.help')" label-for="set-fold-tools">
        <ChoiceSelect id="set-fold-tools" :options="stepOptions()" :model-value="foldTools" @change="(v) => setFoldTools(v as StepFolding)" />
      </SettingRow>
      <SettingRow :label="t('settings.foldThinking')" :help="t('settings.foldThinking.help')" label-for="set-fold-thinking">
        <ChoiceSelect id="set-fold-thinking" :options="stepOptions()" :model-value="foldThinking" @change="(v) => setFoldThinking(v as StepFolding)" />
      </SettingRow>
      <SettingRow :label="t('settings.foldRuns')" :help="t('settings.foldRuns.help')" label-for="set-fold-runs">
        <ChoiceSelect id="set-fold-runs" :options="stepOptions()" :model-value="runFolding" @change="(v) => setRunFolding(v as StepFolding)" />
      </SettingRow>
      <SettingRow
        :label="t('settings.reopenPreviousSteps')"
        :help="t('settings.reopenPreviousSteps.help')"
        label-for="set-reopen-previous-steps"
      >
        <div class="flex items-center sm:justify-end">
          <Switch
            id="set-reopen-previous-steps"
            :model-value="reopenPreviousSteps"
            @update:model-value="setReopenPreviousSteps"
          />
        </div>
      </SettingRow>
    </SettingsGroup>
  </div>
</template>
