import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function getJakartaNow(): { dateISO: string; hour: number; dow: number; dom: number } {
  const now = new Date()
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  })
  const parts = fmt.formatToParts(now)
  const map: Record<string, string> = {}
  for (const p of parts) map[p.type] = p.value

  const dateISO = `${map.year}-${map.month}-${map.day}`
  const hour = Number(map.hour === '24' ? '0' : map.hour)
  const jakartaDate = new Date(`${dateISO}T12:00:00+07:00`)
  const jsDay = jakartaDate.getUTCDay()
  const dow = jsDay === 0 ? 7 : jsDay
  const dom = Number(map.day)

  return { dateISO, hour, dow, dom }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY')
    const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY')
    const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@tabungan-apk.local'

    let force = false
    let targetGroupId: string | null = null
    if (req.method === 'POST') {
      try {
        const body = await req.json()
        force = Boolean(body?.force)
        targetGroupId = body?.group_id || null
      } catch {
        // empty body is fine for cron GET/POST
      }
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)
    const hasVapid = Boolean(vapidPublic && vapidPrivate)
    if (hasVapid) {
      webpush.setVapidDetails(vapidSubject, vapidPublic!, vapidPrivate!)
    }

    const { dateISO, hour, dow, dom } = getJakartaNow()

    let query = adminClient.from('reminder_settings').select('*').eq('is_enabled', true)
    if (targetGroupId) query = query.eq('group_id', targetGroupId)
    const { data: settingsList, error: setErr } = await query
    if (setErr) throw setErr

    let totalNotified = 0
    let totalPushSent = 0
    let skippedDuplicates = 0

    for (const cfg of settingsList ?? []) {
      const targetHour = Number((cfg.reminder_time || '19:00').split(':')[0])

      if (!force) {
        if (hour !== targetHour) continue
        if (cfg.frequency === 'weekly' && cfg.day_of_week && cfg.day_of_week !== dow) continue
        if (cfg.frequency === 'monthly' && cfg.day_of_month && cfg.day_of_month !== dom) continue
      }

      const { data: members } = await adminClient
        .from('group_members')
        .select('user_id')
        .eq('group_id', cfg.group_id)
        .eq('status', 'active')

      if (!members || members.length === 0) continue

      const { data: paidTodayRows } = await adminClient
        .from('savings_transactions')
        .select('member_id')
        .eq('group_id', cfg.group_id)
        .eq('payment_date', dateISO)
        .eq('status', 'completed')

      const paidSet = new Set((paidTodayRows ?? []).map((r) => r.member_id))

      for (const m of members) {
        const idempotencyKey = `reminder:${cfg.group_id}:${m.user_id}:${dateISO}`

        // Idempotency check to prevent duplicate notifications
        const { data: existingLog } = await adminClient
          .from('notification_logs')
          .select('id')
          .eq('idempotency_key', idempotencyKey)
          .maybeSingle()

        if (existingLog) {
          skippedDuplicates++
          continue
        }

        const hasPaidToday = paidSet.has(m.user_id)
        const title = hasPaidToday ? 'Setoran Hari Ini Tercatat' : 'Pengingat Setoran Tabungan'
        const message = hasPaidToday
          ? 'Terima kasih! Setoran hari ini sudah tercatat.'
          : 'Jangan lupa setor tabungan hari ini.'

        // 1. Insert in-app notification (triggers Supabase Realtime)
        await adminClient.from('notifications').insert({
          user_id: m.user_id,
          title,
          message,
          type: 'reminder',
        })
        totalNotified++

        // 2. Send Web Push to member's active devices
        const { data: subs } = await adminClient
          .from('push_subscriptions')
          .select('*')
          .eq('user_id', m.user_id)
          .eq('is_active', true)

        let pushStatus: 'sent' | 'simulated' | 'failed' = hasVapid ? 'sent' : 'simulated'
        const pushErrors: string[] = []

        if (hasVapid && subs && subs.length > 0) {
          for (const sub of subs) {
            try {
              await webpush.sendNotification(
                {
                  endpoint: sub.endpoint,
                  keys: { p256dh: sub.p256dh, auth: sub.auth },
                },
                JSON.stringify({
                  title,
                  body: message,
                  url: '/member/notifications',
                  tag: `reminder-${dateISO}`,
                })
              )
              totalPushSent++
            } catch (err) {
              pushStatus = 'failed'
              pushErrors.push(err instanceof Error ? err.message : String(err))
              const statusCode = (err as { statusCode?: number }).statusCode
              if (statusCode === 404 || statusCode === 410) {
                await adminClient
                  .from('push_subscriptions')
                  .update({ is_active: false })
                  .eq('id', sub.id)
              }
            }
          }
        }

        await adminClient.from('notification_logs').insert({
          user_id: m.user_id,
          channel: 'push',
          status: pushStatus,
          idempotency_key: idempotencyKey,
          response: {
            date: dateISO,
            has_paid_today: hasPaidToday,
            subs_count: subs?.length ?? 0,
            errors: pushErrors,
          },
        })
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        date_jakarta: dateISO,
        hour_jakarta: hour,
        notified: totalNotified,
        push_sent: totalPushSent,
        skipped_duplicates: skippedDuplicates,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
