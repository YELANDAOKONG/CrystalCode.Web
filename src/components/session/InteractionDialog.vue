<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { ArrowUpRight, ExternalLink, GitBranch, ShieldCheck } from '@lucide/vue'
import { server } from '@/app/server'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { t, type MessageKey } from '@/i18n'
import { displayToken } from '@/session/display-case'
import SessionBrowser from './SessionBrowser.vue'
import type { Interaction, Verdict } from '@/protocol/types'
import { prettyArguments } from '@/session/blocks'
import QuestionForm from './QuestionForm.vue'

const props = defineProps<{ interaction: Interaction; waiting: number }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ hidden: [] }>()

const { canOperate, isAdmin } = server
const busy = ref(false)
const denialReason = ref('')
const denialReasonId = useId()

// The server offers the choices; this dialog only labels them.
const CHOICE_LABELS: Record<string, MessageKey> = {
  once: 'interaction.approval.once',
  session: 'interaction.approval.session',
  always: 'interaction.approval.always',
  deny: 'interaction.approval.deny',
}

const needsAdmin = computed(() => props.interaction.kind === 'trust' || props.interaction.kind === 'login')
const allowed = computed(() => canOperate.value && (!needsAdmin.value || isAdmin.value))
const disabled = computed(() => busy.value || !allowed.value)

async function answer(body: unknown): Promise<void> {
  busy.value = true
  try {
    await server.answer(props.interaction.id, body)
  } finally {
    busy.value = false
  }
}

function answerApproval(choice: string): Promise<void> {
  const reason = choice === 'deny' ? denialReason.value.trim() : ''
  return answer(reason ? { choice, reason } : { choice })
}

function verdictLines(verdict: Verdict | null): string {
  return verdict
    ? `${displayToken(verdict.outcome)} · ${displayToken(verdict.riskLevel)} · ${displayToken(verdict.userAuthorization)}\n${verdict.rationale}`
    : ''
}

const title = computed<MessageKey>(() => {
  switch (props.interaction.kind) {
    case 'approval':
      return 'interaction.approval.title'
    case 'trust':
      return 'interaction.trust.title'
    case 'choose_session':
      return 'interaction.session.title'
    case 'choose_child':
      return 'interaction.child.title'
    case 'login':
      return 'interaction.login.title'
    default:
      return 'interaction.pending'
  }
})

// Narrowed views of the payload for the template.
const approval = computed(() => (props.interaction.kind === 'approval' ? (props.interaction as Extract<Interaction, { kind: 'approval' }>) : null))
// ChildApprovalPrompt embeds ChildTurnObserver.Origin in the summary.
// This is a display hint only. Leave unfamiliar summaries intact.
const childSummary = computed(() => {
  const summary = approval.value?.classification.summary
  const match = summary?.match(/^Child ([^\r\n]+?) \/ ([^\r\n]*?) \/ ([^\s/:]+): ([\s\S]*)$/)
  if (!match) return null
  const [, agent, label, id, description] = match
  return { agent, label, id, description }
})
const question = computed(() => (props.interaction.kind === 'question' ? (props.interaction as Extract<Interaction, { kind: 'question' }>) : null))
const trust = computed(() => (props.interaction.kind === 'trust' ? (props.interaction as Extract<Interaction, { kind: 'trust' }>) : null))
const sessions = computed(() => (props.interaction.kind === 'choose_session' ? (props.interaction as Extract<Interaction, { kind: 'choose_session' }>) : null))
const children = computed(() => (props.interaction.kind === 'choose_child' ? (props.interaction as Extract<Interaction, { kind: 'choose_child' }>) : null))
const login = computed(() => (props.interaction.kind === 'login' ? (props.interaction as Extract<Interaction, { kind: 'login' }>) : null))
const loginAddress = ref('')
const loginLink = computed(() => {
  try {
    const url = new URL(login.value?.link ?? '')
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
})
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent
      class="grid-cols-1 overflow-y-auto overscroll-contain"
      :class="sessions ? 'flex max-h-[min(88dvh,46rem)] flex-col sm:w-[88dvw] sm:max-w-4xl' : 'max-h-[90dvh] sm:max-w-xl'"
      @escape-key-down.prevent="open = false"
      @close-auto-focus.prevent="emit('hidden')"
    >
      <AlertDialogHeader class="shrink-0 text-left">
        <AlertDialogTitle>{{ t(title) }}</AlertDialogTitle>
        <AlertDialogDescription v-if="waiting > 0">{{ t('interaction.more', { count: waiting }) }}</AlertDialogDescription>
        <AlertDialogDescription v-else class="sr-only">{{ t('interaction.pending') }}</AlertDialogDescription>
      </AlertDialogHeader>

      <p v-if="!canOperate" class="text-destructive text-sm">{{ t('interaction.needsOperate') }}</p>
      <p v-else-if="needsAdmin && !isAdmin" class="text-destructive text-sm">{{ t('interaction.needsAdmin') }}</p>

      <div v-if="approval" class="space-y-3">
        <div v-if="childSummary" class="flex items-start gap-2 border-b pb-3 text-sm wrap-anywhere">
          <GitBranch aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-[var(--site-accent)]" />
          <div class="min-w-0">
            <div class="flex flex-wrap items-baseline gap-x-2">
              <span class="text-muted-foreground">{{ t('interaction.approval.child') }}</span>
              <bdi class="font-medium">{{ childSummary.agent }}</bdi>
            </div>
            <p v-if="childSummary.label" class="mt-1 whitespace-pre-wrap">{{ childSummary.label }}</p>
            <p class="text-muted-foreground mt-1 font-mono text-xs">{{ childSummary.id }}</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-mono text-sm font-medium wrap-anywhere">{{ approval.call.name }}</span>
          <Badge variant="outline">{{ t('interaction.approval.risk', { risk: displayToken(approval.classification.risk) }) }}</Badge>
          <Badge variant="outline">{{ t('interaction.approval.authority', { authority: displayToken(approval.classification.authority) }) }}</Badge>
        </div>
        <p v-if="childSummary ? childSummary.description : approval.classification.summary" class="text-sm wrap-anywhere whitespace-pre-wrap">{{ childSummary?.description ?? approval.classification.summary }}</p>
        <pre class="bg-muted max-h-56 overflow-auto rounded-md p-2 font-mono text-xs wrap-anywhere whitespace-pre-wrap">{{ prettyArguments(approval.call.arguments) }}</pre>
        <div v-if="approval.review" class="text-sm">
          <div class="text-muted-foreground text-xs font-medium">{{ t('interaction.approval.review') }}</div>
          <p class="wrap-anywhere whitespace-pre-wrap">{{ verdictLines(approval.review) }}</p>
        </div>
        <div v-if="approval.extendedReview" class="text-sm">
          <div class="text-muted-foreground text-xs font-medium">{{ t('interaction.approval.extended') }}</div>
          <p class="wrap-anywhere whitespace-pre-wrap">{{ verdictLines(approval.extendedReview) }}</p>
        </div>
        <div v-if="approval.choices.includes('deny')" class="flex flex-col gap-2">
          <label :for="denialReasonId" class="text-sm font-medium">{{ t('interaction.approval.denialReason') }}</label>
          <Textarea
            :id="denialReasonId"
            v-model="denialReason"
            class="max-h-40 resize-y"
            :aria-describedby="`${denialReasonId}-hint`"
            :disabled="disabled"
          />
          <p :id="`${denialReasonId}-hint`" class="text-muted-foreground text-xs">{{ t('interaction.approval.denialReasonHint') }}</p>
        </div>
        <div class="flex flex-wrap items-center justify-end gap-2">
          <Button variant="ghost" class="-ml-3 mr-auto px-3" @click="open = false">{{ t('interaction.hide') }}</Button>
          <Button
            v-for="choice in approval.choices"
            :key="choice"
            :variant="choice === 'deny' ? 'outline' : choice === 'once' ? 'default' : 'secondary'"
            :disabled="disabled"
            @click="answerApproval(choice)"
          >
            {{ CHOICE_LABELS[choice] ? t(CHOICE_LABELS[choice]) : choice }}
          </Button>
        </div>
      </div>

      <QuestionForm
        v-else-if="question"
        :questions="question.questions"
        :disabled="disabled"
        @submit="(answers) => answer({ answers })"
        @dismiss="answer({ dismissed: true })"
        @hide="open = false"
      />

      <div v-else-if="trust" class="space-y-3 text-sm">
        <dl class="space-y-2">
          <div>
            <dt class="text-muted-foreground text-xs">{{ t('interaction.trust.workspace') }}</dt>
            <dd class="font-mono break-all">{{ trust.workspace }}</dd>
          </div>
          <div>
            <dt class="text-muted-foreground text-xs">{{ t('interaction.trust.root') }}</dt>
            <dd class="font-mono break-all">{{ trust.trustRoot }}</dd>
          </div>
        </dl>
        <p v-if="trust.coversRepository" class="text-muted-foreground">{{ t('interaction.trust.repository') }}</p>
        <div class="flex flex-wrap items-center justify-end gap-2">
          <Button variant="ghost" class="-ml-3 mr-auto px-3" @click="open = false">{{ t('interaction.hide') }}</Button>
          <Button variant="outline" :disabled="disabled" @click="answer({ trust: false })">{{ t('interaction.trust.no') }}</Button>
          <Button :disabled="disabled" @click="answer({ trust: true })">{{ t('interaction.trust.yes') }}</Button>
        </div>
      </div>

      <SessionBrowser
        v-else-if="sessions"
        :key="interaction.id"
        :sessions="sessions.sessions"
        scroll-list
        :current-id="sessions.currentId"
        :show-workspace="sessions.listWorkspace"
        :disabled="disabled"
        @resume="answer({ sessionId: $event })"
      />

      <div v-else-if="children" class="space-y-2">
        <ul class="max-h-80 space-y-1 overflow-y-auto">
          <li v-for="item in children.children" :key="item.id">
            <button
              type="button"
              class="hover:bg-accent focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 disabled:opacity-50"
              :disabled="disabled"
              @click="answer({ childId: item.id })"
            >
              <span class="font-medium">{{ item.label || item.id }}</span>
              <span class="text-muted-foreground block text-xs">{{ item.agent }} · {{ displayToken(item.status) }}</span>
            </button>
          </li>
        </ul>
      </div>

      <div v-else-if="login" class="login-flow">
        <p class="login-provider text-base font-semibold break-words">{{ login.provider }}</p>

        <ol v-if="login.steps.length" class="login-steps" :aria-label="t('interaction.login.steps')">
          <li v-for="(step, index) in login.steps" :key="index" class="login-step wrap-anywhere whitespace-pre-wrap">{{ step }}</li>
        </ol>

        <a
          v-if="loginLink && allowed"
          :href="loginLink"
          target="_blank"
          rel="noopener noreferrer"
          class="login-link"
        >
          <span class="login-link-icon"><ExternalLink class="size-4" /></span>
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-semibold">{{ login.linkLabel || t('interaction.login.openLink') }}</span>
            <span class="text-muted-foreground mt-1 block break-all font-mono text-xs">{{ loginLink }}</span>
          </span>
          <ArrowUpRight class="mt-0.5 size-4 shrink-0" />
        </a>
        <p v-else-if="login.link && !loginLink" class="text-destructive text-sm" role="alert">{{ t('interaction.login.invalidLink') }}</p>
        <p v-else-if="!allowed" class="text-muted-foreground text-sm">{{ t('interaction.login.hint') }}</p>

        <div class="login-security" role="note">
          <ShieldCheck class="mt-0.5 size-4 shrink-0" />
          <p>{{ t('interaction.login.hint') }}</p>
        </div>

        <form class="login-return" @submit.prevent="answer({ address: loginAddress.trim() })">
          <label for="login-address" class="block text-sm font-medium wrap-anywhere whitespace-pre-wrap">{{ login.prompt || t('interaction.login.address') }}</label>
          <p class="text-muted-foreground mt-1.5 text-xs leading-5">{{ t('interaction.login.addressHint') }}</p>
          <Input id="login-address" v-model="loginAddress" class="mt-3 h-11 font-mono text-sm" type="url" autocomplete="off" :disabled="disabled" />
          <div class="mt-4 flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="ghost" class="-ml-3 mr-auto px-3" @click="open = false">{{ t('interaction.hide') }}</Button>
            <Button type="button" variant="outline" :disabled="disabled" @click="answer({ cancelled: true })">{{ t('common.cancel') }}</Button>
            <Button type="submit" :disabled="disabled || !loginAddress.trim()">{{ t('interaction.login.submit') }}</Button>
          </div>
        </form>
      </div>

      <p v-else class="text-sm">{{ t('interaction.unknown', { kind: interaction.kind }) }}</p>
      <div v-if="!approval && !question && !trust && !login" class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t pt-3">
        <Button variant="ghost" class="-ml-3 px-3" @click="open = false">{{ t('interaction.hide') }}</Button>
        <Button v-if="sessions" variant="ghost" :disabled="disabled" @click="answer({ sessionId: null })">{{ t('interaction.decline') }}</Button>
        <Button v-else-if="children" variant="ghost" :disabled="disabled" @click="answer({ childId: null })">{{ t('interaction.decline') }}</Button>
      </div>
    </AlertDialogContent>
  </AlertDialog>
</template>

<style scoped>
.login-flow {
  display: grid;
  gap: 1rem;
  font-size: 0.875rem;
}

.login-provider {
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--site-line);
}

.login-steps {
  display: grid;
  gap: 0.625rem;
  margin: 0;
  padding-left: 1.5rem;
  list-style: decimal;
}

.login-step {
  line-height: 1.5rem;
  padding-left: 0.25rem;
}

.login-link {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  gap: 0.875rem;
  padding: 0.875rem;
  border: 1px solid var(--site-line-strong);
  border-radius: var(--radius);
  color: var(--site-ink);
  text-decoration: none;
}

.login-link:hover {
  background: var(--site-hover);
}

.login-link:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}

.login-link-icon {
  display: grid;
  width: 2rem;
  height: 2rem;
  flex: 0 0 2rem;
  place-items: center;
  border-radius: calc(var(--radius) - 0.125rem);
  background: var(--site-raised);
  color: var(--site-accent);
}

.login-security {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  color: var(--site-muted);
  font-size: 0.8125rem;
  line-height: 1.375rem;
}

.login-security p {
  overflow-wrap: anywhere;
}

.login-security svg {
  color: var(--site-accent);
}

.login-return {
  padding-top: 1rem;
  border-top: 1px solid var(--site-line);
}
</style>
