<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { List, X } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { NavigationDensity } from '@/composables/message-navigation'
import type { NavigationMessage } from '@/composables/transcript-navigation'
import { t } from '@/i18n'

const props = defineProps<{
  messages: NavigationMessage[]
  activeKey: string | null
  side: 'left' | 'right'
  density: NavigationDensity
  desktop: boolean
}>()
const emit = defineEmits<{ navigate: [key: string] }>()
const TICK_HEIGHTS: Record<NavigationDensity, string> = { compact: 'h-4', standard: 'h-6', comfortable: 'h-8' }
const rail = ref<HTMLElement | null>(null)
const mobileList = ref<HTMLElement | null>(null)
const mobileOpen = ref(false)
const hovering = ref(false)
const focused = ref(false)
const interacting = computed(() => hovering.value || focused.value)
const focusKey = ref<string | null>(null)
const tabKey = computed(() => focusKey.value ?? props.activeKey ?? props.messages[0]?.key)
let pendingJump: string | null = null
let leaveTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(leaveTimer))

function role(message: NavigationMessage): string {
  return t(message.role === 'user' ? 'navigation.user' : 'navigation.assistant')
}

function label(message: NavigationMessage, index: number): string {
  return t('navigation.jump', { role: role(message), number: index + 1, text: message.preview })
}

function revealCurrent(container: HTMLElement | null): void {
  const target = container?.querySelector<HTMLElement>('[aria-current="location"]')
  if (!target || !container) return
  const offset = target.getBoundingClientRect().top - container.getBoundingClientRect().top
  if (offset < 0) container.scrollTop += offset
  else if (offset + target.offsetHeight > container.clientHeight) container.scrollTop += offset + target.offsetHeight - container.clientHeight
}

watch(() => [props.activeKey, props.density], async () => {
  await nextTick()
  if (!interacting.value) revealCurrent(rail.value)
}, { immediate: true, flush: 'post' })
watch(() => props.desktop, () => (mobileOpen.value = false))

function finishInteraction(): void {
  clearTimeout(leaveTimer)
  leaveTimer = setTimeout(() => {
    if (interacting.value) return
    focusKey.value = null
    revealCurrent(rail.value)
  }, 200)
}

function leaveFocus(event: FocusEvent): void {
  if (event.relatedTarget instanceof Node && rail.value?.contains(event.relatedTarget)) return
  focused.value = false
  finishInteraction()
}

function move(event: KeyboardEvent, index: number): void {
  let next: number
  switch (event.key) {
    case 'ArrowDown': next = Math.min(index + 1, props.messages.length - 1); break
    case 'ArrowUp': next = Math.max(0, index - 1); break
    case 'Home': next = 0; break
    case 'End': next = props.messages.length - 1; break
    default: return
  }
  event.preventDefault()
  const message = props.messages[next]
  if (!message) return
  focusKey.value = message.key
  rail.value?.querySelectorAll<HTMLButtonElement>('[data-navigation-key]')[next]?.focus()
}

async function openMobile(event: Event): Promise<void> {
  event.preventDefault()
  await nextTick()
  const current = mobileList.value?.querySelector<HTMLElement>('[aria-current="location"]')
  const target = current ?? mobileList.value?.querySelector<HTMLElement>('button')
  target?.focus({ preventScroll: true })
  revealCurrent(mobileList.value)
}

function selectMobile(key: string): void {
  pendingJump = key
  mobileOpen.value = false
}

function closeMobile(event: Event): void {
  if (!pendingJump) return
  event.preventDefault()
  emit('navigate', pendingJump)
  pendingJump = null
}
</script>

<template>
  <div
    v-if="desktop"
    class="pointer-events-none absolute inset-y-4 flex w-10 items-center justify-center"
    :class="side === 'right' ? 'right-3' : 'left-1'"
  >
    <TooltipProvider :delay-duration="180" :skip-delay-duration="350">
      <nav
        ref="rail"
        :aria-label="t('navigation.title')"
        class="acrylic-float pointer-events-auto flex max-h-full w-9 flex-col items-center overflow-y-auto overscroll-contain rounded-full py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        @pointerenter="hovering = true"
        @pointerleave="hovering = false; finishInteraction()"
        @focusin="focused = true"
        @focusout="leaveFocus"
      >
        <Tooltip v-for="(message, index) in messages" :key="message.key" :disable-closing-trigger="true">
          <TooltipTrigger as-child>
            <button
              type="button"
              class="navigation-item text-foreground relative flex w-8 shrink-0 items-center rounded-sm px-1.5 outline-offset-[-2px]"
              :class="[TICK_HEIGHTS[density], side === 'right' ? 'justify-end' : 'justify-start']"
              :data-navigation-key="message.key"
              :aria-label="label(message, index)"
              :aria-current="activeKey === message.key ? 'location' : undefined"
              :tabindex="tabKey === message.key ? 0 : -1"
              @focus="focusKey = message.key"
              @keydown="move($event, index)"
              @click="emit('navigate', message.key)"
            >
              <span
                aria-hidden="true"
                class="navigation-mark bg-current h-0.5 shrink-0 rounded-full"
                :class="message.role === 'user' ? 'w-5' : 'w-2.5'"
              />
              <span
                v-if="activeKey === message.key"
                aria-hidden="true"
                class="bg-current absolute top-1/2 size-1 -translate-y-1/2 rounded-full"
                :class="side === 'right' ? 'left-0.5' : 'right-0.5'"
              />
            </button>
          </TooltipTrigger>
          <TooltipContent
            :side="side === 'right' ? 'left' : 'right'"
            :side-offset="8"
            :collision-padding="12"
            class="acrylic-float bg-popover text-popover-foreground w-72 max-w-[calc(100vw-2rem)] border text-left text-sm leading-relaxed shadow-lg"
            @pointerenter="hovering = true"
            @pointerleave="hovering = false; finishInteraction()"
          >
            <p class="mb-1 text-xs font-medium opacity-70">{{ role(message) }}</p>
            <p class="line-clamp-3 wrap-anywhere whitespace-pre-wrap">{{ message.preview }}</p>
          </TooltipContent>
        </Tooltip>
      </nav>
    </TooltipProvider>
  </div>
  <Sheet v-else v-model:open="mobileOpen">
    <SheetTrigger as-child>
      <Button variant="secondary" size="icon" class="acrylic-float absolute top-0 right-3 size-11" :aria-label="t('navigation.title')">
        <List />
      </Button>
    </SheetTrigger>
    <SheetContent
      side="bottom"
      hide-close
      class="max-h-[80dvh] rounded-t-xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      @open-auto-focus="openMobile"
      @close-auto-focus="closeMobile"
    >
      <SheetHeader class="flex-row items-center justify-between text-left">
        <SheetTitle>{{ t('navigation.title') }}</SheetTitle>
        <SheetDescription class="sr-only">{{ t('settings.messageNavigation.help') }}</SheetDescription>
        <SheetClose as-child>
          <Button variant="ghost" size="icon" class="size-11" :aria-label="t('common.close')"><X /></Button>
        </SheetClose>
      </SheetHeader>
      <nav ref="mobileList" :aria-label="t('navigation.title')" class="flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain">
        <button
          v-for="(message, index) in messages"
          :key="message.key"
          type="button"
          class="navigation-item flex min-h-11 shrink-0 flex-col gap-1 rounded-md px-3 py-2 text-left"
          :aria-label="label(message, index)"
          :aria-current="activeKey === message.key ? 'location' : undefined"
          @click="selectMobile(message.key)"
        >
          <span class="text-muted-foreground text-xs font-medium">{{ role(message) }}</span>
          <span class="line-clamp-2 text-sm wrap-anywhere">{{ message.preview }}</span>
        </button>
      </nav>
    </SheetContent>
  </Sheet>
</template>

<style scoped>
.navigation-item {
  position: relative;
  isolation: isolate;
}

.navigation-item::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: var(--muted);
  opacity: 0;
  transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1);
  pointer-events: none;
}

.navigation-item[aria-current='location']::before,
.navigation-item:focus-visible::before {
  opacity: 1;
}

.navigation-mark {
  opacity: 0.55;
  transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1);
}

.navigation-item[aria-current='location'] .navigation-mark {
  opacity: 1;
}

@media (hover: hover) and (pointer: fine) {
  .navigation-item:hover::before {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .navigation-item::before,
  .navigation-mark {
    transition: none;
  }
}
</style>
