import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { server } from '@/app/server'
import { t } from '@/i18n'
import type { AttachmentPart, ContentPart, MessageContent } from '@/protocol/types'
import {
  composeParts, draftFromParts, MAX_ATTACHMENT_BYTES, resourceKind,
  type AttachmentDraft, type DraftAttachment, type Placement,
} from '@/session/attachment'
import { formatBytes } from '@/session/draft-size'

const emptyDraft = (): AttachmentDraft => ({ text: '', placements: [] })

export function useComposerAttachments() {
  const placements = ref<Placement[]>([])
  const files = reactive(new Map<number, DraftAttachment>())
  const savedDraft = ref<AttachmentDraft | null>(null)
  const recovered = ref<{ id: number; draft: AttachmentDraft }[]>([])
  const sending = reactive(new Map<number, AttachmentDraft>())
  let nextId = 0
  let generation = 0
  let operations = Promise.resolve()
  let draftTimer: ReturnType<typeof setTimeout> | undefined
  const downloads = new AbortController()

  const tray = computed(() => placements.value.flatMap(({ id }) => files.get(id) ?? []))
  const uploading = computed(() => tray.value.some((item) => item.status === 'uploading'))
  const failed = computed(() => tray.value.some((item) => item.status === 'failed'))
  const canAttach = computed(() => server.canOperate.value && server.can('POST /resources/{kind}'))

  // Stage, prune, and submit in order. The operator can keep editing and submitting
  // while acceptance is pending, and a follow-up never overtakes its predecessor.
  function serialize<T>(operation: () => Promise<T>): Promise<T> {
    const next = operations.then(operation)
    operations = next.then(() => undefined, () => undefined)
    return next
  }

  function retainedIds(): Set<number> {
    return new Set([
      ...placements.value,
      ...(savedDraft.value?.placements ?? []),
      ...recovered.value.flatMap(({ draft }) => draft.placements),
      ...[...sending.values()].flatMap((draft) => draft.placements),
    ].map(({ id }) => id))
  }

  function prune(): void {
    const required = retainedIds()
    for (const [id, item] of files) {
      if (required.has(id)) continue
      if (item.preview) URL.revokeObjectURL(item.preview)
      files.delete(id)
    }
  }

  function scheduleSync(): void {
    prune()
    clearTimeout(draftTimer)
    const current = generation
    draftTimer = setTimeout(() => void serialize(async () => {
      if (current !== generation || !canAttach.value) return
      const references = [...files.values()].flatMap((item) => item.reference ?? [])
      await server.syncDraft(references)
    }), 250)
  }

  async function ensureReference(id: number): Promise<AttachmentPart | undefined> {
    const item = files.get(id)
    if (!item || !retainedIds().has(id)) return
    if (item.reference) return item.reference
    if (!item.file) {
      item.status = 'failed'
      return
    }
    item.status = 'uploading'
    const uploaded = await server.uploadResource(item.kind, item.file, item.name)
    // A removed item stays removed even if its upload completes later.
    if (files.get(id) !== item) return
    if (uploaded?.mimeType) item.file = item.file.slice(0, item.file.size, uploaded.mimeType)
    item.reference = uploaded?.reference
    item.status = uploaded ? 'ready' : 'failed'
    return item.reference
  }

  function upload(id: number): void {
    const item = files.get(id)
    if (!item) return
    item.status = 'uploading'
    void serialize(async () => {
      await ensureReference(id)
      scheduleSync()
    })
  }

  function addFiles(incoming: File[], offset: number): void {
    if (!canAttach.value) return
    const added: Placement[] = []
    for (const file of incoming) {
      const kind = resourceKind(file)
      if (!kind) {
        toast.error(t('composer.attach.unsupported', { name: file.name }))
        continue
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        toast.error(t('composer.attach.tooLarge', { name: file.name, limit: formatBytes(MAX_ATTACHMENT_BYTES) }))
        continue
      }

      const id = ++nextId
      const name = file.name || t(`attachment.kind.${kind}`)
      const preview = kind === 'image' ? URL.createObjectURL(file) : undefined
      files.set(id, { id, name, kind, file, preview, status: 'uploading' })
      added.push({ id, offset })
    }
    if (!added.length) return
    placements.value = [...placements.value, ...added].sort((left, right) => left.offset - right.offset)
    for (const { id } of added) upload(id)
  }

  function remove(id: number): void {
    placements.value = placements.value.filter((placement) => placement.id !== id)
    scheduleSync()
  }

  function register(reference: AttachmentPart): number {
    const id = ++nextId
    files.set(id, {
      id, kind: reference.kind, name: t('attachment.number', { kind: t(`attachment.kind.${reference.kind}`), number: reference.number }),
      reference, status: 'ready',
    })
    return id
  }

  function fromMessage(message: MessageContent): AttachmentDraft {
    return draftFromParts(message.content, register)
  }

  function recover(draft: AttachmentDraft): void {
    recovered.value.push({ id: ++nextId, draft })
  }

  function takeRecovered(id: number): AttachmentDraft | undefined {
    const index = recovered.value.findIndex((item) => item.id === id)
    if (index < 0) return
    return recovered.value.splice(index, 1)[0]?.draft
  }

  function wireDraft(draft: AttachmentDraft, measure = false): ContentPart[] {
    return composeParts(draft, (id) => {
      const item = files.get(id)
      return item?.reference ?? (measure && item ? { type: 'attachment', kind: item.kind, number: 2147483647 } : undefined)
    })
  }

  async function send(draft: AttachmentDraft, input: (draft: AttachmentDraft) => string | ContentPart[],
    refuse: (draft: AttachmentDraft) => void): Promise<boolean> {
    const current = generation
    const id = ++nextId
    sending.set(id, draft)
    try {
      return await serialize(async () => {
        if (current !== generation) return false
        for (const item of draft.placements) {
          if (!await ensureReference(item.id)) {
            if (current === generation) refuse(draft)
            return false
          }
        }
        const submitted = new Set(draft.placements.map((part) => part.id))
        const payload = input(draft)
        if (typeof payload !== 'string') {
          // A prompt can release server drafts it does not reference. Keep bytes
          // locally for any retracted or recalled attachments still being edited.
          for (const [otherId, item] of files) {
            if (submitted.has(otherId) || item.file || !item.reference) continue
            const saved = await server.loadResource(item.reference, downloads.signal)
            if (saved && 'blob' in saved && files.get(otherId) === item) {
              item.file = saved.blob
              item.name = saved.fileName ?? item.name
            }
          }
        }

        if (current !== generation) return false
        const result = await server.send(payload)
        if (current !== generation) return false
        if (!result?.accepted) {
          refuse(draft)
          return false
        }

        if (typeof payload !== 'string') {
          for (const [otherId, item] of files) {
            if (!submitted.has(otherId)) item.reference = undefined
          }
        }
        return true
      })
    } finally {
      sending.delete(id)
      scheduleSync()
    }
  }

  watch([() => server.model.sessionId, () => server.model.attachmentRevision], reset)

  function reset(): void {
    generation++
    clearTimeout(draftTimer)
    placements.value = []
    savedDraft.value = null
    recovered.value = []
    sending.clear()
    prune()
  }

  onBeforeUnmount(() => {
    downloads.abort()
    reset()
  })

  return {
    emptyDraft, placements, savedDraft, recovered, tray, uploading, failed, canAttach, addFiles, upload, remove,
    fromMessage, recover, takeRecovered, wireDraft, send, scheduleSync, serialize,
  }
}
