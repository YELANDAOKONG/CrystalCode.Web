import { toast } from 'vue-sonner'
import { t } from '@/i18n'

export function prepareOffline(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const standalone = matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (!standalone) return

  const install = async () => {
    const worker = new URL('offline-worker.js', document.baseURI)
    try {
      const registration = await navigator.serviceWorker.register(worker)
      const watchInstallation = () => {
        const installing = registration.installing
        if (!installing) return
        const id = toast.loading(t('offline.preparing'))
        const stateChanged = () => {
          if (installing.state === 'installed' || installing.state === 'activated') {
            toast.success(t('offline.ready'), { id })
          } else if (installing.state === 'redundant') {
            toast.error(t('offline.failed'), { id })
          } else {
            return
          }
          installing.removeEventListener('statechange', stateChanged)
        }
        installing.addEventListener('statechange', stateChanged)
        stateChanged()
      }
      registration.addEventListener('updatefound', watchInstallation)
      watchInstallation()
    } catch {
      if (!navigator.serviceWorker.controller) toast.error(t('offline.failed'))
    }
  }

  if (document.readyState === 'complete') void install()
  else window.addEventListener('load', () => void install(), { once: true })
}
