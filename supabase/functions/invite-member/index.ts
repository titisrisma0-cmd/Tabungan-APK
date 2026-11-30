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
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser()
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Token sesi tidak valid. Silakan login ulang.' }), {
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
      return new Response(
        JSON.stringify({ error: 'Hanya admin utama yang dapat mengundang anggota.' }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    const { email, full_name, username, phone, group_id, redirect_to } = await req.json()
    if (!email || !full_name || !phone || !group_id) {
      return new Response(
        JSON.stringify({ error: 'Email, nama lengkap, nomor WhatsApp, dan grup wajib diisi.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    const cleanEmail = String(email).trim().toLowerCase()
    const cleanUsername = username ? String(username).trim().replace(/\s+/g, '_') : null

    let newUserId: string | null = null
    let emailSent = true
    let actionLink: string | null = null

    // 1. Try standard inviteUserByEmail
    const { data: inviteData, error: inviteError } =
      await adminClient.auth.admin.inviteUserByEmail(cleanEmail, {
        data: { full_name, username: cleanUsername, phone },
        redirectTo: redirect_to || undefined,
      })

    if (!inviteError && inviteData?.user) {
      newUserId = inviteData.user.id
    } else {
      const errMsg = (inviteError?.message || '').toLowerCase()

      // Check if user already exists in auth.users
      if (errMsg.includes('already') || errMsg.includes('registered') || errMsg.includes('exists')) {
        const { data: existingProf } = await adminClient
          .from('profiles')
          .select('id')
          .ilike('email', cleanEmail)
          .maybeSingle()

        if (!existingProf?.id) {
          return new Response(
            JSON.stringify({
              error:
                'Email ini sudah terdaftar. Gunakan tab "Tambah Akun Terdaftar" untuk memasukkannya ke grup.',
            }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }
        newUserId = existingProf.id
        emailSent = false
      } else {
        // Fallback when Supabase free-tier SMTP blocks/rate-limits invite email:
        // Create user directly + generate activation/password-setup link for WhatsApp sharing
        const { data: createdData, error: createErr } =
          await adminClient.auth.admin.createUser({
            email: cleanEmail,
            email_confirm: true,
            user_metadata: { full_name, username: cleanUsername, phone },
          })

        if (createErr || !createdData?.user) {
          return new Response(
            JSON.stringify({
              error: createErr?.message || inviteError?.message || 'Gagal membuat akun anggota.',
            }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        newUserId = createdData.user.id
        emailSent = false

        const { data: linkData } = await adminClient.auth.admin.generateLink({
          type: 'recovery',
          email: cleanEmail,
          options: { redirectTo: redirect_to || undefined },
        })
        actionLink = linkData?.properties?.action_link || null
      }
    }

    // Ensure profile fields are up to date
    await adminClient.from('profiles').upsert({
      id: newUserId,
      full_name,
      username: cleanUsername,
      email: cleanEmail,
      phone,
    })

    // Ensure member role
    await adminClient
      .from('user_roles')
      .upsert({ user_id: newUserId, role: 'member' }, { onConflict: 'user_id' })

    // Add to savings group
    await adminClient.from('group_members').upsert(
      { group_id, user_id: newUserId, status: 'active' },
      { onConflict: 'group_id,user_id' }
    )

    // Audit log
    await adminClient.from('activity_logs').insert({
      actor_id: user.id,
      action: 'INVITE_MEMBER',
      entity_type: 'group_members',
      entity_id: newUserId,
      details: { email: cleanEmail, full_name, group_id, email_sent: emailSent },
    })

    return new Response(
      JSON.stringify({
        success: true,
        user_id: newUserId,
        email_sent: emailSent,
        action_link: actionLink,
        message: emailSent
          ? `Undangan berhasil dikirim ke email ${cleanEmail}!`
          : `Akun ${full_name} berhasil dibuat & ditambahkan ke grup!`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})
