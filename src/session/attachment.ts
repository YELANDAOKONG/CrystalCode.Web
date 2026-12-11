import type { AttachmentPart, ContentPart, ResourceKind } from '@/protocol/types'

export type AttachmentStatus = 'uploading' | 'ready' | 'failed'

export interface DraftAttachment {
  id: number
  kind: ResourceKind
  name: string
  file?: Blob
  preview?: string
  status: AttachmentStatus
  reference?: AttachmentPart
}

export interface Placement {
  id: number
  offset: number
}

export interface AttachmentDraft {
  text: string
  placements: Placement[]
}

export interface TextEdit {
  start: number
  end: number
  deletion?: 'backward' | 'forward'
}

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024

// The picker suggests the Server's supported formats. The Server validates the bytes.
const extensions: Record<ResourceKind, string[]> = {
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp'],
  audio: ['wav', 'mp3', 'aiff', 'aif', 'aac', 'ogg', 'flac', 'm4a'],
  video: ['mp4', 'mov', 'webm', 'avi', 'flv', 'mpeg', 'mpg', 'wmv', '3gp', '3gpp'],
  document: ['pdf', 'txt'],
}
const kinds = Object.keys(extensions) as ResourceKind[]

export const ATTACHMENT_ACCEPT = kinds.flatMap((kind) => extensions[kind].map((ext) => `.${ext}`))
  .concat(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'audio/*', 'video/*', 'application/pdf', 'text/plain'])
  .join(',')

export function resourceKind(file: File): ResourceKind | undefined {
  // Some operating systems report empty MIME types or classify M4A as MP4.
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const known = kinds.find((kind) => extensions[kind].includes(extension))
  if (known) return known
  if (/^image\/(png|jpeg|gif|webp)$/.test(file.type)) return 'image'
  if (file.type.startsWith('audio/')) return 'audio'
  if (file.type.startsWith('video/')) return 'video'
  if (file.type === 'application/pdf' || file.type === 'text/plain') return 'document'
}

export function editPlacements(
  placements: Placement[],
  previous: string,
  next: string,
  hint?: TextEdit,
): Placement[] {
  if (!placements.length || previous === next) return placements
  const edit = changedRange(previous, next, hint)
  const shift = next.length - previous.length
  return placements.map(({ id, offset }) => ({
    id,
    offset: offset <= edit.start ? offset : offset < edit.end ? edit.start : offset + shift,
  }))
}

function changedRange(previous: string, next: string, hint?: TextEdit): TextEdit {
  // A selection distinguishes edits in repeated text, where comparing just the strings is ambiguous.
  if (hint) {
    const removed = previous.length - next.length
    const singleDeletion = removed > 0 && hint.start === hint.end
    const start = singleDeletion && hint.deletion === 'backward' ? hint.start - removed : hint.start
    const end = singleDeletion && hint.deletion === 'forward' ? hint.end + removed : hint.end
    if (start >= 0 && end <= previous.length
      && next.startsWith(previous.slice(0, start))
      && next.endsWith(previous.slice(end))
      && next.length >= start + previous.length - end) return { start, end }
  }

  let start = 0
  while (start < previous.length && start < next.length && previous[start] === next[start]) start++
  let end = previous.length
  let nextEnd = next.length
  while (end > start && nextEnd > start && previous[end - 1] === next[nextEnd - 1]) {
    end--
    nextEnd--
  }
  return { start, end }
}

export function composeParts(draft: AttachmentDraft, lookup: (id: number) => AttachmentPart | undefined): ContentPart[] {
  const parts: ContentPart[] = []
  let at = 0
  for (const { id, offset } of draft.placements) {
    const attachment = lookup(id)
    if (!attachment) continue
    if (offset > at) parts.push({ type: 'text', text: draft.text.slice(at, offset) })
    parts.push(attachment)
    at = offset
  }
  if (at < draft.text.length) parts.push({ type: 'text', text: draft.text.slice(at) })
  return parts
}

export function draftFromParts(content: ContentPart[], register: (part: AttachmentPart) => number): AttachmentDraft {
  let text = ''
  const placements: Placement[] = []
  for (const part of content) {
    if (part.type === 'text') text += part.text
    else placements.push({ id: register(part), offset: text.length })
  }
  return { text, placements }
}
