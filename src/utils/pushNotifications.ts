import { supabase } from '../lib/supabase'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return ''
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export type PushSupportStatus =
  | 'unsupported'
  | 'missing_vapid'
  | 'denied'
  | 'subscribed'
  | 'unsubscribed'

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export async function getPushStatus(userId: string): Promise<PushSupportStatus> {
  if (!isPushSupported()) return 'unsupported'
  if (!VAPID_PUBLIC_KEY) return 'missing_vapid'
  if (Notification.permission === 'denied') return 'denied'

  try {
    const registration = await navigator.serviceWorker.ready
    const sub = await registration.pushManager.getSubscription()
    if (!sub) return 'unsubscribed'

    const { data } = await supabase
      .from('push_subscriptions')
      .select('id, is_active')
      .eq('user_id', userId)
      .eq('endpoint', sub.endpoint)
      .maybeSingle()

    return data?.is_active ? 'subscribed' : 'unsubscribed'
  } catch {
    return 'unsubscribed'
  }
}

export async function enablePushNotifications(
  userId: string
): Promise<{ ok: boolean; message: string }> {
  if (!isPushSupported()) {
    return { ok: false, message: 'Browser/perangkat ini belum mendukung Web Push Notification.' }
  }
  if (!VAPID_PUBLIC_KEY) {
    return {
      ok: false,
      message: 'VITE_VAPID_PUBLIC_KEY belum dikonfigurasi di environment (.env).',
    }
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return {
      ok: false,
      message: 'Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan browser.',
    }
  }

  const registration = await navigator.serviceWorker.ready
  let subscription = await registration.pushManager.getSubscription()

  if (!subscription) {
    const keyBytes = urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes.buffer as ArrayBuffer,
    })
  }

  const p256dh = arrayBufferToBase64Url(subscription.getKey('p256dh'))
  const auth = arrayBufferToBase64Url(subscription.getKey('auth'))

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh,
      auth,
      user_agent: navigator.userAgent,
      is_active: true,
    },
    { onConflict: 'user_id,endpoint' }
  )

  if (error) {
    return { ok: false, message: error.message }
  }

  return { ok: true, message: 'Notifikasi push berhasil diaktifkan!' }
}

export async function disablePushNotifications(
  userId: string
): Promise<{ ok: boolean; message: string }> {
  try {
    if (isPushSupported()) {
      const registration = await navigator.serviceWorker.ready
      const sub = await registration.pushManager.getSubscription()
      if (sub) {
        await supabase
          .from('push_subscriptions')
          .update({ is_active: false })
          .eq('user_id', userId)
          .eq('endpoint', sub.endpoint)
        await sub.unsubscribe()
      }
    }
    return { ok: true, message: 'Notifikasi push dinonaktifkan.' }
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menonaktifkan notifikasi push.',
    }
  }
}
