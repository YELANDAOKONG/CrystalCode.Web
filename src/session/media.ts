import { AudioLines, FileText, Film, Image } from '@lucide/vue'
import type { AttachmentPart, ResourceKind } from '@/protocol/types'

export interface PreviewAttachment {
  id: string
  kind: ResourceKind
  name: string
  file?: Blob
  reference?: AttachmentPart
}

export const resourceIcon = { image: Image, audio: AudioLines, video: Film, document: FileText }

export function externalImage(uri: string): string | undefined {
  try {
    const url = new URL(uri)
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) return url.href
  } catch {
    // An invalid address has no action.
  }
}

export function downloadName(name: string, mimeType: string): string {
  const extensions: Record<string, string> = {
    'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp',
    'audio/wav': 'wav', 'audio/mpeg': 'mp3', 'audio/aiff': 'aiff', 'audio/ogg': 'ogg',
    'audio/flac': 'flac', 'audio/aac': 'aac', 'audio/mp4': 'm4a',
    'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm',
    'application/pdf': 'pdf', 'text/plain': 'txt',
  }
  const extension = extensions[mimeType]
  return extension && !/\.[a-z0-9]{1,8}$/i.test(name) ? `${name}.${extension}` : name
}
