<script setup lang="ts">
import { cn } from 'cn'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { Ellipsis, LockKeyhole, Search } from '@lucide/vue'
import { server } from '@/app/server'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { t } from '@/i18n'
import type { SessionCategory, SessionSummary } from '@/protocol/types'
import { modeLabel } from '@/session/mode'

const props = defineProps<{
  sessions: SessionSummary[]
  currentId?: string | null
  showWorkspace: boolean
  scrollList?: boolean
  disabled: boolean
  busyId?: string
}>()
const emit = defineEmits<{ resume: [id: string]; moved: [] }>()
const categories = computed(() => server.info.value?.sessionCategories ?? [])
const filters = computed(() => [...categories.value, 'any'] as const)
const filter = ref<SessionCategory | 'any'>('interactive')
const search = ref('')
const moving = ref<string | null>(null)
const changes = ref(new Map<string, SessionCategory>())
watch(() => props.sessions, () => changes.value.clear())
const categoryOf = (item: SessionSummary) => changes.value.get(item.id) ?? item.category
const current = (item: SessionSummary) => item.current || item.id === props.currentId
const locked = (item: SessionSummary) => item.open && !current(item)
const classified = computed(() => categories.value.length > 0)
const canMove = computed(() => server.isAdmin.value && server.model.server.state === 'ready'
  && server.can('PUT /sessions/{id}/category'))
const resumeClass = cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'h-10 md:h-8')
const moveClass = cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-10 md:size-8')
const menu = shallowRef<{ item: SessionSummary; anchor: HTMLElement } | null>(null)

function openMenu(event: Event, item: SessionSummary) {
  menu.value = { item, anchor: event.currentTarget as HTMLElement }
}

async function closeMenu() {
  const anchor = menu.value?.anchor
  menu.value = null
  await nextTick()
  anchor?.focus({ preventScroll: true })
}

const matches = computed(() => {
  const query = search.value.trim().toLowerCase()
  if (!query) return props.sessions
  return props.sessions.filter(item => [item.topic, item.preview, item.id, item.workspace]
    .some(value => value?.toLowerCase().includes(query)))
})
const counts = computed(() => {
  const result = new Map<SessionCategory | 'any', number>()
  result.set('any', matches.value.length)
  for (const item of matches.value) {
    const category = categoryOf(item)
    if (category) result.set(category, (result.get(category) ?? 0) + 1)
  }
  return result
})
const activeFilter = computed(() => classified.value ? filter.value : 'any')
const hasMatches = computed(() => counts.value.has(activeFilter.value) && matches.value.length > 0)
const label = (group: SessionCategory | 'any' | null) => group ? t(`catalog.sessions.${group}`) : ''
const title = (item: SessionSummary) => item.topic || item.preview || t('catalog.sessions.untitled')

function when(iso: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString()
}

async function move(item: SessionSummary, category: SessionCategory | null) {
  if (moving.value || locked(item) || !canMove.value) return
  moving.value = item.id
  try {
    if (await server.moveSession(item.id, category)) {
      const next = category ?? item.defaultCategory
      if (next) changes.value.set(item.id, next)
      emit('moved')
    }
  } finally {
    moving.value = null
  }
}
</script>

<template>
  <div class="flex min-h-0 min-w-0 flex-col gap-3">
    <div class="relative">
      <Search class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
      <Input v-model="search" type="search" class="pl-9" :placeholder="t('catalog.sessions.search')" :aria-label="t('catalog.sessions.search')" />
    </div>
    <div v-if="classified" role="group" :aria-label="t('catalog.sessions.categories')" class="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap">
      <Button v-for="group in filters" :key="group" size="sm" :variant="filter === group ? 'secondary' : 'ghost'"
        :aria-pressed="filter === group" class="h-9 gap-1.5 px-2 text-xs sm:text-sm" @click="filter = group">
        {{ label(group) }}
        <span class="text-muted-foreground font-mono text-xs">{{ counts.get(group) ?? 0 }}</span>
      </Button>
    </div>
    <p v-if="!hasMatches" class="text-muted-foreground py-6 text-center text-sm" role="status">{{ t('catalog.sessions.noMatch') }}</p>
    <!-- The catalog scrolls its tab panel. Only the bounded resume dialog needs a separate scroll area. -->
    <ul v-show="hasMatches" class="divide-y" :class="scrollList && 'min-h-0 overflow-y-auto overscroll-contain'">
      <li v-for="item in matches" :key="item.id"
        v-show="activeFilter === 'any' || categoryOf(item) === activeFilter" class="flex items-start gap-2 py-3">
        <div class="min-w-0 flex-1 space-y-1">
          <p class="line-clamp-2 text-sm font-medium break-words">{{ title(item) }}</p>
          <p v-if="item.topic && item.preview" class="text-muted-foreground line-clamp-1 text-xs break-words">{{ item.preview }}</p>
          <div class="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
            <Badge v-if="current(item)" variant="outline" class="border-emerald-500/30 bg-emerald-500/10 font-semibold text-emerald-800 dark:text-emerald-300">{{ t('catalog.sessions.current') }}</Badge>
            <Badge v-else-if="locked(item)" variant="outline" class="border-amber-500/30 bg-amber-500/10 font-semibold text-amber-800 dark:text-amber-300"><LockKeyhole />{{ t('catalog.sessions.locked') }}</Badge>
            <span v-if="filter === 'any' && categoryOf(item)">{{ label(categoryOf(item)) }} ·</span>
            <span>{{ item.userTurns === 1 ? t('catalog.sessions.oneTurn') : t('catalog.sessions.turns', { count: item.userTurns }) }} · {{ modeLabel(item.mode) }}</span>
            <span v-if="item.updatedUtc">· {{ when(item.updatedUtc) }}</span>
          </div>
          <p v-if="showWorkspace" class="text-muted-foreground font-mono text-xs break-all">{{ item.workspace }}</p>
        </div>
        <div v-if="!locked(item)" class="flex shrink-0 items-center gap-1">
          <button v-if="!current(item)" type="button" :class="resumeClass"
            :disabled="disabled || !!moving" :aria-busy="busyId === item.id || undefined"
            :title="!server.isAdmin.value && disabled ? t('settings.adminOnly') : undefined"
            :aria-label="t('catalog.sessions.resume') + ' ' + title(item)" @click="emit('resume', item.id)">
            <Spinner v-if="busyId === item.id" class="size-3.5 motion-reduce:animate-none" />
            {{ t('catalog.sessions.resume') }}
          </button>
          <button v-if="canMove && item.defaultCategory" type="button" :class="moveClass" :disabled="disabled || !!moving"
            aria-haspopup="menu" :aria-expanded="menu?.item.id === item.id"
            :title="t('catalog.sessions.move')" :aria-label="t('catalog.sessions.move') + ' ' + title(item)"
            @click="openMenu($event, item)" @keydown.down.prevent="openMenu($event, item)">
            <Spinner v-if="moving === item.id" class="size-4 motion-reduce:animate-none" />
            <Ellipsis v-else class="size-4" />
          </button>
        </div>
      </li>
    </ul>
    <!-- Share one menu across the list, anchored to the invoking button. -->
    <DropdownMenu v-if="menu && canMove" default-open @update:open="!$event && closeMenu()">
      <DropdownMenuContent :reference="menu.anchor" align="end" :aria-label="t('catalog.sessions.move')">
        <DropdownMenuLabel>{{ t('catalog.sessions.move') }}</DropdownMenuLabel>
        <DropdownMenuItem v-for="group in categories" :key="group" @select="menu && move(menu.item, group)">
          {{ label(group) }}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem @select="menu && move(menu.item, null)">
          {{ t('catalog.sessions.default', { category: label(menu.item.defaultCategory) }) }}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>

<style scoped>
li {
  content-visibility: auto;
  contain-intrinsic-block-size: auto 68px;
}
</style>
