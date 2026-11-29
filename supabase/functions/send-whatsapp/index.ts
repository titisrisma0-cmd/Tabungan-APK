import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface RecipientPayload {
  user_id: string
  full_name: string
  phone: string | null
  total_paid: number
  target_amount: number
  shortage: number
  custom_message?: string
}

function formatIDR(val: number): string {
  return 'Rp' + new Intl.NumberFormat('id-ID').format(Math.round(val))
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.startsWith('0')) return '62' + digits.slice(1)
  if (digits.startsWith('62')) return digits
  return '62' + digits
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

    const waToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN')
    const waPhoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID')
    const waTemplateName = Deno.env.get('WHATSAPP_TEMPLATE_NAME') || 'pengingat_tabungan_apk'

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: userError } = await userClient.auth.getUser()
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)
    const { data: roleData } = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (roleData?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Hanya admin utama yang dapat mengirim pesan WhatsApp.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { recipients, reminder_note, title, notif_type } = await req.json() as {
      recipients: RecipientPayload[]
      reminder_note?: string
      title?: string
      notif_type?: string
    }

    if (!Array.isArray(recipients) || recipients.length === 0) {
      return new Response(JSON.stringify({ error: 'Daftar penerima tidak boleh kosong.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const isSimulation = !waToken || !waPhoneNumberId
    const results = []

    for (const r of recipients) {
      const note = r.custom_message || reminder_note || 'Yuk tetap semangat menabung untuk liburan bersama!'
      const messageText =
        `Halo ${r.full_name}!\n` +
        `Update Tabungan-APK kamu:\n` +
        `- Total Tabungan: ${formatIDR(r.total_paid)}\n` +
        `- Target: ${formatIDR(r.target_amount)}\n` +
        `- Kekurangan Saat Ini: ${formatIDR(r.shortage)}\n\n` +
        `${note}`

      // 1. Insert in-app notification
      await adminClient.from('notifications').insert({
        user_id: r.user_id,
        title: title || 'Pengingat Setoran Tabungan',
        message: messageText,
        type: notif_type || (r.shortage > 0 ? 'shortage' : 'reminder'),
      })

      // 2. Send or simulate WhatsApp
      let waStatus: 'sent' | 'simulated' | 'failed' = isSimulation ? 'simulated' : 'sent'
      let waResponse: Record<string, unknown> = {}

      if (!r.phone) {
        waStatus = 'failed'
        waResponse = { error: 'Nomor WhatsApp belum terdaftar' }
      } else if (isSimulation) {
        waResponse = {
          mode: 'simulation',
          to: normalizePhone(r.phone),
          template: waTemplateName,
          preview: messageText,
        }
      } else {
        const waEndpoint = `https://graph.facebook.com/v19.0/${waPhoneNumberId}/messages`
        const resp = await fetch(waEndpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${waToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizePhone(r.phone),
            type: 'template',
            template: {
              name: waTemplateName,
              language: { code: 'id' },
              components: [
                {
                  type: 'body',
                  parameters: [
                    { type: 'text', text: r.full_name },
                    { type: 'text', text: formatIDR(r.total_paid) },
                    { type: 'text', text: formatIDR(r.target_amount) },
                    { type: 'text', text: formatIDR(r.shortage) },
                    { type: 'text', text: note },
                  ],
                },
              ],
            },
          }),
        })
        const json = await resp.json()
        waStatus = resp.ok ? 'sent' : 'failed'
        waResponse = json
      }

      await adminClient.from('notification_logs').insert({
        user_id: r.user_id,
        channel: 'whatsapp',
        status: waStatus,
        response: waResponse,
      })

      results.push({
        user_id: r.user_id,
        full_name: r.full_name,
        status: waStatus,
        response: waResponse,
      })
    }

    return new Response(
      JSON.stringify({
        success: true,
        simulation_mode: isSimulation,
        processed: results.length,
        results,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
