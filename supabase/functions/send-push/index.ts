import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY')
    const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY')
    const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@tabungan-apk.local'

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Verify caller is Admin
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const {
      data: { user: caller },
    } = await callerClient.auth.getUser()
    if (!caller) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)
    const { data: roleData } = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', caller.id)
      .single()

    if (roleData?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Hanya admin yang dapat mengirim push notification' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { user_ids, title, body, url = '/member/notifications', type = 'general' } = await req.json()
    if (!Array.isArray(user_ids) || user_ids.length === 0 || !title || !body) {
      return new Response(JSON.stringify({ error: 'user_ids, title, dan body wajib diisi' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const hasVapid = Boolean(vapidPublic && vapidPrivate)
    if (hasVapid) {
      webpush.setVapidDetails(vapidSubject, vapidPublic!, vapidPrivate!)
    }

    const { data: subs } = await adminClient
      .from('push_subscriptions')
      .select('*')
      .in('user_id', user_ids)
      .eq('is_active', true)

    let sentCount = 0
    let failedCount = 0

    for (const sub of subs ?? []) {
      if (!hasVapid) {
        await adminClient.from('notification_logs').insert({
          user_id: sub.user_id,
          channel: 'push',
          status: 'simulated',
          response: { reason: 'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY belum diset', title, type },
        })
        continue
      }

      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify({ title, body, url, tag: `tabungan-${type}` })
        )
        sentCount++
        await adminClient.from('notification_logs').insert({
          user_id: sub.user_id,
          channel: 'push',
          status: 'sent',
          response: { endpoint: sub.endpoint, title, type },
        })
      } catch (err) {
        failedCount++
        const statusCode = (err as { statusCode?: number }).statusCode
        if (statusCode === 404 || statusCode === 410) {
          await adminClient
            .from('push_subscriptions')
            .update({ is_active: false })
            .eq('id', sub.id)
        }
        await adminClient.from('notification_logs').insert({
          user_id: sub.user_id,
          channel: 'push',
          status: 'failed',
          response: { error: err instanceof Error ? err.message : String(err), statusCode },
        })
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        mode: hasVapid ? 'live' : 'simulated',
        subscriptions_found: (subs ?? []).length,
        sent: sentCount,
        failed: failedCount,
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
