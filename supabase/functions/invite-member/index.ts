import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Verify caller is authenticated admin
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
      return new Response(JSON.stringify({ error: 'Hanya admin utama yang dapat mengundang anggota.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { email, full_name, username, phone, group_id, redirect_to } = await req.json()
    if (!email || !full_name || !phone || !group_id) {
      return new Response(JSON.stringify({ error: 'Email, nama lengkap, nomor WhatsApp, dan grup wajib diisi.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Invite user via Supabase Auth Admin API (sends email for member to set password)
    const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(
      email,
      {
        data: { full_name, username, phone },
        redirectTo: redirect_to || undefined,
      }
    )

    if (inviteError) {
      return new Response(JSON.stringify({ error: inviteError.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const newUserId = inviteData.user.id

    // Ensure profile fields are up to date
    await adminClient
      .from('profiles')
      .upsert({
        id: newUserId,
        full_name,
        username: username || null,
        email,
        phone,
      })

    // Ensure member role
    await adminClient
      .from('user_roles')
      .upsert({ user_id: newUserId, role: 'member' }, { onConflict: 'user_id' })

    // Add to savings group
    await adminClient
      .from('group_members')
      .upsert(
        { group_id, user_id: newUserId, status: 'active' },
        { onConflict: 'group_id,user_id' }
      )

    // Audit log
    await adminClient.from('activity_logs').insert({
      actor_id: user.id,
      action: 'INVITE_MEMBER',
      entity_type: 'group_members',
      entity_id: newUserId,
      details: { email, full_name, group_id },
    })

    return new Response(
      JSON.stringify({
        success: true,
        user_id: newUserId,
        message: `Undangan berhasil dikirim ke ${email}`,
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
