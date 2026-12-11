import { computed, ref, shallowRef, watch } from 'vue'
import { server } from '@/app/server'
import { externalImage, type PreviewAttachment } from '@/session/media'

type MediaState =
  | { status: 'idle' | 'loading' | 'failed' }
  | { status: 'remote'; uri: string }
  | { status: 'ready'; blob: Blob; url: string; fileName: string }

export function useAttachmentMedia(current: () => PreviewAttachment | undefined) {
  const media = shallowRef<MediaState>({ status: 'idle' })
  const attempt = ref(0)
  const source = computed(current)
  watch(
    [() => source.value?.id, () => source.value?.file, () => source.value?.reference?.kind,
      () => source.value?.reference?.number, () => server.model.sessionId, () => server.model.attachmentRevision, attempt],
    async (_, __, cleanup) => {
      const item = source.value
      if (!item) {
        media.value = { status: 'idle' }
        return
      }
      const controller = new AbortController()
      let url: string | undefined
      cleanup(() => {
        controller.abort()
        if (url) URL.revokeObjectURL(url)
      })
      media.value = { status: 'loading' }
      const loaded = item.file
        ? { blob: item.file, fileName: item.name }
        : item.reference && await server.loadResource(item.reference, controller.signal)
      if (controller.signal.aborted) return
      if (loaded && 'blob' in loaded) {
        const blob = loaded.blob
        url = URL.createObjectURL(blob)
        media.value = { status: 'ready', blob, url, fileName: loaded.fileName ?? item.name }
      } else {
        const uri = loaded && 'uri' in loaded && item.kind === 'image' ? externalImage(loaded.uri) : undefined
        media.value = uri ? { status: 'remote', uri } : { status: 'failed' }
      }
    },
    { immediate: true },
  )
  return { media, retry: () => attempt.value++ }
}
