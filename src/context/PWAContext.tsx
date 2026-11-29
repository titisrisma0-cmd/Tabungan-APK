import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

type PlatformType = 'ios' | 'android' | 'desktop'

interface PWAContextValue {
  isOnline: boolean
  isInstalled: boolean
  platform: PlatformType
  canPromptInstall: boolean
  installModalOpen: boolean
  lastSyncedAt: Date | null
  openInstallModal: () => void
  closeInstallModal: () => void
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>
  checkConnection: () => boolean
}

const PWAContext = createContext<PWAContextValue | null>(null)

function detectPlatform(): PlatformType {
  if (typeof navigator === 'undefined') return 'desktop'
  const ua = navigator.userAgent.toLowerCase()
  if (/iphone|ipad|ipod/.test(ua)) return 'ios'
  if (/android/.test(ua)) return 'android'
  return 'desktop'
}

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  )
}

export function PWAProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [isInstalled, setIsInstalled] = useState<boolean>(checkStandalone)
  const [platform] = useState<PlatformType>(detectPlatform)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installModalOpen, setInstallModalOpen] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(new Date())

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      setLastSyncedAt(new Date())
      window.dispatchEvent(new CustomEvent('tabungan:online-sync'))
    }

    const handleOffline = () => {
      setIsOnline(false)
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    const handleAppInstalled = () => {
      setIsInstalled(true)
      setDeferredPrompt(null)
      setInstallModalOpen(false)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleAppInstalled)

    const mq = window.matchMedia('(display-mode: standalone)')
    const onMqChange = (e: MediaQueryListEvent) => setIsInstalled(e.matches)
    mq.addEventListener('change', onMqChange)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleAppInstalled)
      mq.removeEventListener('change', onMqChange)
    }
  }, [])

  const openInstallModal = useCallback(() => setInstallModalOpen(true), [])
  const closeInstallModal = useCallback(() => setInstallModalOpen(false), [])

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) {
      setInstallModalOpen(true)
      return 'unavailable'
    }
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null)
    }
    return choice.outcome
  }, [deferredPrompt])

  const checkConnection = useCallback(() => {
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true
    setIsOnline(online)
    if (online) {
      setLastSyncedAt(new Date())
      window.dispatchEvent(new CustomEvent('tabungan:online-sync'))
    }
    return online
  }, [])

  return (
    <PWAContext.Provider
      value={{
        isOnline,
        isInstalled,
        platform,
        canPromptInstall: Boolean(deferredPrompt),
        installModalOpen,
        lastSyncedAt,
        openInstallModal,
        closeInstallModal,
        promptInstall,
        checkConnection,
      }}
    >
      {children}
    </PWAContext.Provider>
  )
}

export function usePWA() {
  const ctx = useContext(PWAContext)
  if (!ctx) throw new Error('usePWA must be used within PWAProvider')
  return ctx
}
