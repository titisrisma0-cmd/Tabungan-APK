import { supabase } from '../lib/supabase'
import type {
  ActivityLog,
  AdminDashboardStats,
  AdminMemberSummary,
  AppNotification,
  CashExpense,
  CustomSchedule,
  DepositFrequency,
  MemberSavingsSummary,
  NotificationLog,
  Profile,
  ReminderSetting,
  SavingsGroup,
  SavingsSetting,
  SavingsSettingHistory,
  SavingsTransaction,
} from '../types/database'
import { todayJakartaISO } from '../utils/format'

export const savingsService = {
  // === GROUPS ===
  async getGroups(): Promise<SavingsGroup[]> {
    const { data, error } = await supabase
      .from('savings_groups')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as SavingsGroup[]
  },

  async createGroup(payload: {
    name: string
    description?: string
    target_amount: number
    start_date: string
    end_date?: string | null
    created_by: string
  }): Promise<SavingsGroup> {
    const { data, error } = await supabase
      .from('savings_groups')
      .insert({
        name: payload.name,
        description: payload.description || null,
        target_amount: payload.target_amount,
        start_date: payload.start_date,
        end_date: payload.end_date || null,
        status: 'active',
        created_by: payload.created_by,
      })
      .select()
      .single()
    if (error) throw error
    return data as SavingsGroup
  },

  async updateGroup(
    groupId: string,
    payload: Partial<Pick<SavingsGroup, 'name' | 'description' | 'target_amount' | 'start_date' | 'end_date' | 'status'>>
  ): Promise<SavingsGroup> {
    const { data, error } = await supabase
      .from('savings_groups')
      .update(payload)
      .eq('id', groupId)
      .select()
      .single()
    if (error) throw error
    return data as SavingsGroup
  },

  // === SETTINGS & HISTORIES ===
  async getSettings(groupId: string): Promise<SavingsSetting[]> {
    const { data, error } = await supabase
      .from('savings_settings')
      .select('*')
      .eq('group_id', groupId)
      .order('effective_from', { ascending: false })
    if (error) throw error
    return (data ?? []) as SavingsSetting[]
  },

  async getSettingHistories(groupId: string): Promise<SavingsSettingHistory[]> {
    const { data, error } = await supabase
      .from('savings_setting_histories')
      .select('*')
      .eq('group_id', groupId)
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as SavingsSettingHistory[]
  },

  async updateSavingsSettings(params: {
    group_id: string
    deposit_amount: number
    frequency: DepositFrequency
    custom_schedule: CustomSchedule
    effective_from: string
  }): Promise<string> {
    const { data, error } = await supabase.rpc('update_savings_settings', {
      p_group_id: params.group_id,
      p_deposit_amount: params.deposit_amount,
      p_frequency: params.frequency,
      p_custom_schedule: params.custom_schedule,
      p_effective_from: params.effective_from,
    })
    if (error) throw error
    return data as string
  },

  async updateSavingsSettingById(
    settingId: string,
    payload: {
      deposit_amount: number
      frequency: DepositFrequency
      effective_from: string
      effective_until?: string | null
      custom_schedule?: CustomSchedule
    }
  ): Promise<SavingsSetting> {
    const { data, error } = await supabase
      .from('savings_settings')
      .update({
        deposit_amount: payload.deposit_amount,
        frequency: payload.frequency,
        effective_from: payload.effective_from,
        effective_until: payload.effective_until || null,
        custom_schedule: payload.custom_schedule ?? {},
      })
      .eq('id', settingId)
      .select()
      .single()
    if (error) throw error
    return data as SavingsSetting
  },

  async deleteSavingsSettingById(settingId: string): Promise<void> {
    const { error } = await supabase.from('savings_settings').delete().eq('id', settingId)
    if (error) throw error
  },

  // === CALCULATIONS & SUMMARIES ===
  async getMemberSummary(groupId: string, memberId: string): Promise<MemberSavingsSummary | null> {
    const { data, error } = await supabase.rpc('get_member_savings_summary', {
      p_group_id: groupId,
      p_member_id: memberId,
      p_as_of_date: todayJakartaISO(),
    })
    if (error) throw error
    const rows = (data ?? []) as MemberSavingsSummary[]
    return rows[0] ?? null
  },

  async getAllMembersSummary(groupId: string): Promise<AdminMemberSummary[]> {
    const { data, error } = await supabase.rpc('get_all_members_savings_summary', {
      p_group_id: groupId,
      p_as_of_date: todayJakartaISO(),
    })
    if (error) throw error
    return (data ?? []) as AdminMemberSummary[]
  },

  async getAdminDashboardStats(groupId: string): Promise<AdminDashboardStats | null> {
    const { data, error } = await supabase.rpc('get_admin_dashboard_stats', {
      p_group_id: groupId,
      p_as_of_date: todayJakartaISO(),
    })
    if (error) throw error
    const rows = (data ?? []) as AdminDashboardStats[]
    return rows[0] ?? null
  },

  // === MEMBERS ===
  async inviteMember(payload: {
    email: string
    full_name: string
    username?: string
    phone: string
    group_id: string
  }): Promise<{ user_id: string; message: string; email_sent?: boolean; action_link?: string | null }> {
    const { data, error } = await supabase.functions.invoke('invite-member', {
      body: {
        ...payload,
        redirect_to: `${window.location.origin}/reset-password`,
      },
    })
    if (error) {
      let detail = error.message
      try {
        const ctx = (error as { context?: Response }).context
        if (ctx && typeof ctx.json === 'function') {
          const body = await ctx.json()
          if (body?.error) detail = body.error
        }
      } catch {
        // ignore JSON parse error
      }
      throw new Error(detail)
    }
    if (data?.error) throw new Error(data.error)
    return data as { user_id: string; message: string; email_sent?: boolean; action_link?: string | null }
  },

  async addExistingUserToGroup(groupId: string, email: string): Promise<void> {
    const { data: prof, error: profErr } = await supabase
      .from('profiles')
      .select('id')
      .ilike('email', email.trim())
      .maybeSingle()
    if (profErr) throw profErr
    if (!prof) throw new Error('Pengguna dengan email tersebut belum terdaftar.')

    const { error } = await supabase.from('group_members').upsert(
      { group_id: groupId, user_id: prof.id, status: 'active' },
      { onConflict: 'group_id,user_id' }
    )
    if (error) throw error
  },

  async updateMemberProfile(
    userId: string,
    payload: Partial<Pick<Profile, 'full_name' | 'username' | 'phone' | 'avatar_url'>>
  ): Promise<void> {
    const { error } = await supabase.from('profiles').update(payload).eq('id', userId)
    if (error) throw error
  },

  async updateGroupMemberStatus(
    groupId: string,
    userId: string,
    status: 'active' | 'inactive'
  ): Promise<void> {
    const { error } = await supabase
      .from('group_members')
      .update({ status })
      .eq('group_id', groupId)
      .eq('user_id', userId)
    if (error) throw error
  },

  async uploadAvatar(userId: string, file: File): Promise<string> {
    const ext = file.name.split('.').pop() || 'png'
    const path = `${userId}/avatar-${Date.now()}.${ext}`
    const { error: uploadErr } = await supabase.storage.from('avatars').upload(path, file, {
      upsert: true,
    })
    if (uploadErr) throw uploadErr
    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    return data.publicUrl
  },

  async uploadReceipt(folder: string, file: File): Promise<string> {
    const ext = file.name.split('.').pop() || 'jpg'
    const path = `${folder}/${Date.now()}.${ext}`
    const { error: uploadErr } = await supabase.storage.from('receipts').upload(path, file, {
      upsert: true,
    })
    if (uploadErr) throw uploadErr
    return path
  },

  async getSignedReceiptUrl(path: string): Promise<string | null> {
    if (!path) return null
    if (path.startsWith('http')) return path
    const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 3600)
    if (error) return null
    return data.signedUrl
  },

  // === TRANSACTIONS ===
  async getTransactions(groupId: string, memberId?: string): Promise<SavingsTransaction[]> {
    let query = supabase
      .from('savings_transactions')
      .select('*, member:profiles!savings_transactions_member_id_fkey(id, full_name, username, avatar_url, phone)')
      .eq('group_id', groupId)
      .order('payment_date', { ascending: false })
      .order('created_at', { ascending: false })

    if (memberId) {
      query = query.eq('member_id', memberId)
    }

    const { data, error } = await query
    if (error) throw error
    return (data ?? []) as SavingsTransaction[]
  },

  async recordPayment(params: {
    group_id: string
    member_id: string
    amount: number
    payment_date: string
    payment_method: string
    description?: string
    proof_url?: string
  }): Promise<string> {
    const { data, error } = await supabase.rpc('record_savings_payment', {
      p_group_id: params.group_id,
      p_member_id: params.member_id,
      p_amount: params.amount,
      p_payment_date: params.payment_date,
      p_payment_method: params.payment_method,
      p_description: params.description || null,
      p_proof_url: params.proof_url || null,
    })
    if (error) throw error
    return data as string
  },

  async updateTransaction(params: {
    tx_id: string
    amount: number
    payment_date: string
    payment_method: string
    description?: string
  }): Promise<void> {
    const { error } = await supabase.rpc('update_savings_transaction', {
      p_tx_id: params.tx_id,
      p_amount: params.amount,
      p_payment_date: params.payment_date,
      p_payment_method: params.payment_method,
      p_description: params.description || null,
    })
    if (error) throw error
  },

  async cancelTransaction(txId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('cancel_savings_transaction', {
      p_tx_id: txId,
      p_reason: reason,
    })
    if (error) throw error
  },

  // === CASHBOOK (EXPENSES) ===
  async getCashExpenses(groupId: string): Promise<CashExpense[]> {
    const { data, error } = await supabase
      .from('cash_expenses')
      .select('*')
      .eq('group_id', groupId)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as CashExpense[]
  },

  async createCashExpense(payload: {
    group_id: string
    amount: number
    expense_date: string
    category: string
    description?: string
    receipt_url?: string
    recorded_by: string
  }): Promise<void> {
    const { error } = await supabase.from('cash_expenses').insert({
      group_id: payload.group_id,
      amount: payload.amount,
      expense_date: payload.expense_date,
      category: payload.category,
      description: payload.description || null,
      receipt_url: payload.receipt_url || null,
      recorded_by: payload.recorded_by,
      status: 'active',
    })
    if (error) throw error
  },

  async updateCashExpense(
    expenseId: string,
    payload: Partial<Pick<CashExpense, 'amount' | 'expense_date' | 'category' | 'description' | 'status' | 'receipt_url'>>
  ): Promise<void> {
    const { error } = await supabase.from('cash_expenses').update(payload).eq('id', expenseId)
    if (error) throw error
  },

  // === NOTIFICATIONS & WHATSAPP ===
  async getNotifications(userId: string): Promise<AppNotification[]> {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100)
    if (error) throw error
    return (data ?? []) as AppNotification[]
  },

  async markNotificationRead(notificationId: string): Promise<void> {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
    if (error) throw error
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false)
    if (error) throw error
  },

  async sendWhatsAppNotifications(payload: {
    recipients: Array<{
      user_id: string
      full_name: string
      phone: string | null
      total_paid: number
      target_amount: number
      shortage: number
    }>
    title: string
    reminder_note: string
    notif_type?: string
  }): Promise<{ simulation_mode: boolean; processed: number }> {
    const { data, error } = await supabase.functions.invoke('send-whatsapp', {
      body: payload,
    })
    if (error) throw error
    if (data?.error) throw new Error(data.error)
    return data as { simulation_mode: boolean; processed: number }
  },

  async getNotificationLogs(): Promise<NotificationLog[]> {
    const { data, error } = await supabase
      .from('notification_logs')
      .select('*')
      .order('sent_at', { ascending: false })
      .limit(100)
    if (error) throw error
    return (data ?? []) as NotificationLog[]
  },

  // === PUSH & SCHEDULED REMINDERS ===
  async getReminderSettings(groupId: string): Promise<ReminderSetting | null> {
    const { data, error } = await supabase
      .from('reminder_settings')
      .select('*')
      .eq('group_id', groupId)
      .maybeSingle()
    if (error) throw error
    return (data as ReminderSetting | null) ?? null
  },

  async upsertReminderSettings(payload: {
    group_id: string
    is_enabled: boolean
    frequency: 'daily' | 'weekly' | 'monthly'
    reminder_time: string
    day_of_week?: number | null
    day_of_month?: number | null
    updated_by: string
  }): Promise<ReminderSetting> {
    const { data, error } = await supabase
      .from('reminder_settings')
      .upsert(payload, { onConflict: 'group_id' })
      .select()
      .single()
    if (error) throw error
    return data as ReminderSetting
  },

  async sendPushNotification(payload: {
    user_ids: string[]
    title: string
    body: string
    url?: string
    type?: string
  }): Promise<{ mode: string; sent: number; failed: number }> {
    const { data, error } = await supabase.functions.invoke('send-push', {
      body: payload,
    })
    if (error) throw error
    if (data?.error) throw new Error(data.error)
    return data as { mode: string; sent: number; failed: number }
  },

  async triggerScheduledReminders(groupId: string): Promise<{
    notified: number
    push_sent: number
    skipped_duplicates: number
  }> {
    const { data, error } = await supabase.functions.invoke('scheduled-reminders', {
      body: { group_id: groupId, force: true },
    })
    if (error) throw error
    if (data?.error) throw new Error(data.error)
    return data as { notified: number; push_sent: number; skipped_duplicates: number }
  },

  // === ACTIVITY LOGS ===
  async getActivityLogs(): Promise<ActivityLog[]> {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30)
    if (error) throw error
    return (data ?? []) as ActivityLog[]
  },
}
