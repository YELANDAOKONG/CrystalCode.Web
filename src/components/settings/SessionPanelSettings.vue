<script setup lang="ts">
import { ref } from 'vue'
import { ArrowDown, ArrowUp, ChevronRight, GripVertical, Minus, Check, RotateCcw, SlidersHorizontal } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import SettingRow from './SettingRow.vue'
import { Switch } from '@/components/ui/switch'
import {
  fields, fieldNames, groups, layout, move, presets, resetLayout, toggle, updateLayout, visible, type Group,
} from '@/composables/session-layout'
import { t } from '@/i18n'

const open = ref(false)
const expanded = ref<Group | null>(null)
const dragging = ref<Group | null>(null)
function count(group: Group) { return fieldNames(group).filter(key => visible(group, key)).length }
function drop(index: number) {
  if (dragging.value) move(dragging.value, index)
  dragging.value = null
}
</script>

<template>
  <div>
    <SettingRow :label="t('panel.customize')" label-for="set-panel-layout">
      <Button id="set-panel-layout" variant="outline" class="w-full justify-between"
        :aria-expanded="open" aria-controls="panel-layout" @click="open = !open">
        <SlidersHorizontal />{{ t(`panel.preset.${layout.preset}`) }}
        <ChevronRight :class="{ 'rotate-90': open }" />
      </Button>
    </SettingRow>
    <div v-show="open" id="panel-layout" class="flex min-w-0 flex-col gap-3 pb-4">
      <p class="text-muted-foreground text-xs">{{ t('panel.guide') }}</p>
      <div class="flex flex-wrap gap-1" role="group" :aria-label="t('panel.preset')">
        <Button v-for="preset in presets" :key="preset" size="sm" :variant="layout.preset === preset ? 'default' : 'outline'"
          :aria-pressed="layout.preset === preset" @click="updateLayout({ preset })">
          {{ t(`panel.preset.${preset}`) }}
        </Button>
      </div>
      <label class="flex items-center justify-between gap-2 text-sm">
        {{ t('panel.folding') }}
        <Switch :model-value="layout.folding" @update:model-value="updateLayout({ folding: $event })" />
      </label>
      <ol class="divide-y border-y px-1 text-sm">
        <li v-for="(group, index) in layout.order" :key="group" @dragover.prevent @drop.prevent="drop(index)">
          <div class="flex items-center gap-1 py-1">
            <span draggable="true" aria-hidden="true" class="text-muted-foreground hidden cursor-grab p-1 sm:block"
              @dragstart="dragging = group" @dragend="dragging = null"><GripVertical class="size-4" /></span>
            <Checkbox :aria-label="t(groups[group])" :model-value="count(group) === 0 ? false : count(group) === fieldNames(group).length ? true : 'indeterminate'"
              @update:model-value="toggle(group, $event === true)">
              <Minus v-if="count(group) < fieldNames(group).length" class="size-3.5" />
              <Check v-else class="size-3.5" />
            </Checkbox>
            <Button variant="ghost" size="sm" class="h-auto min-w-0 flex-1 shrink justify-start gap-1 whitespace-normal text-left"
              :aria-expanded="expanded === group" @click="expanded = expanded === group ? null : group">
              <ChevronRight :class="{ 'rotate-90': expanded === group }" />
              {{ t(groups[group]) }}
              <span class="text-muted-foreground ml-auto text-xs tabular-nums">{{ count(group) }}/{{ fieldNames(group).length }}</span>
            </Button>
            <Button variant="ghost" size="icon-sm" :disabled="!index" :aria-label="t('panel.up', { group: t(groups[group]) })"
              @click="move(group, index - 1)"><ArrowUp /></Button>
            <Button variant="ghost" size="icon-sm" :disabled="index === layout.order.length - 1" :aria-label="t('panel.down', { group: t(groups[group]) })"
              @click="move(group, index + 1)"><ArrowDown /></Button>
          </div>
          <div v-if="expanded === group" class="grid gap-x-3 pb-2 pl-5 sm:grid-cols-2">
            <label v-for="(label, key) in fields[group]" :key="key" class="flex cursor-pointer items-center gap-2 py-2">
              <Checkbox :model-value="visible(group, key)" @update:model-value="toggle(group, $event === true, key)" />
              {{ t(label) }}
            </label>
          </div>
        </li>
      </ol>
      <Button variant="ghost" class="self-start" @click="resetLayout">
        <RotateCcw />{{ t('settings.resetToDefault') }}
      </Button>
    </div>
  </div>
</template>
