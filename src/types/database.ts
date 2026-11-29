export type UserRole = 'admin' | 'member'

export interface Profile {
  id: string
  full_name: string
  username: string | null
  email: string | null
  phone: string | null
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface SavingsGroup {
  id: string
  name: string
  description: string | null
  target_amount: number
  start_date: string
  end_date: string | null
  status: 'active' | 'completed' | 'archived'
  created_by: string | null
  created_at: string
  updated_at: string
}

export type DepositFrequency = 'daily' | 'weekly' | 'monthly' | 'custom'

export interface CustomSchedule {
  due_day?: number
  interval_days?: number
  weekdays?: number[]
  dates?: number[]
  note?: string
}

export interface SavingsSetting {
  id: string
  group_id: string
  deposit_amount: number
  frequency: DepositFrequency
  custom_schedule: CustomSchedule
  effective_from: string
  effective_until: string | null
  created_by: string | null
  created_at: string
}

export interface SavingsSettingHistory {
  id: string
  group_id: string
  old_values: {
    deposit_amount?: number
    frequency?: DepositFrequency
    custom_schedule?: CustomSchedule
  } | null
  new_values: {
    deposit_amount: number
    frequency: DepositFrequency
    custom_schedule?: CustomSchedule
  }
  effective_date: string
  changed_by: string | null
  created_at: string
}

export interface SavingsTransaction {
  id: string
  group_id: string
  member_id: string
  recorded_by: string
  amount: number
  payment_date: string
  payment_method: string
  description: string | null
  proof_url: string | null
  status: 'completed' | 'cancelled'
  created_at: string
  updated_at: string
  member?: Pick<Profile, 'id' | 'full_name' | 'username' | 'avatar_url' | 'phone'>
}

export type NotificationType =
  | 'reminder'
  | 'shortage'
  | 'payment_recorded'
  | 'amount_changed'
  | 'target_changed'
  | 'schedule_changed'
  | 'target_reached'
  | 'announcement'
  | 'expense_info'
  | 'departure_reminder'
  | 'general'

export interface AppNotification {
  id: string
  user_id: string
  title: string
  message: string
  type: NotificationType
  is_read: boolean
  created_at: string
}

export interface NotificationLog {
  id: string
  user_id: string | null
  channel: 'whatsapp' | 'in_app' | 'push'
  status: 'sent' | 'simulated' | 'failed'
  idempotency_key?: string | null
  response: Record<string, unknown> | null
  sent_at: string
}

export interface PushSubscriptionRecord {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
  user_agent: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ReminderSetting {
  id: string
  group_id: string
  is_enabled: boolean
  frequency: 'daily' | 'weekly' | 'monthly'
  reminder_time: string
  day_of_week: number | null
  day_of_month: number | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface ActivityLog {
  id: string
  actor_id: string | null
  action: string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown> | null
  created_at: string
}

export interface CashExpense {
  id: string
  group_id: string
  amount: number
  expense_date: string
  category: string
  description: string | null
  receipt_url: string | null
  status: 'active' | 'cancelled'
  recorded_by: string
  created_at: string
  updated_at: string
}

export interface MemberSavingsSummary {
  group_id: string
  member_id: string
  target_amount: number
  total_obligation: number
  total_paid: number
  shortage: number
  overpayment: number
  remaining_target: number
  progress_pct: number
  status: 'Belum membayar' | 'Kurang setoran' | 'Sesuai jadwal' | 'Target tercapai'
  member_start_date: string
}

export interface AdminMemberSummary {
  member_id: string
  full_name: string
  username: string | null
  email: string | null
  phone: string | null
  avatar_url: string | null
  member_status: 'active' | 'inactive'
  joined_at: string
  target_amount: number
  total_obligation: number
  total_paid: number
  shortage: number
  overpayment: number
  remaining_target: number
  progress_pct: number
  savings_status: 'Belum membayar' | 'Kurang setoran' | 'Sesuai jadwal' | 'Target tercapai'
}

export interface AdminDashboardStats {
  total_collected: number
  total_expenses: number
  cash_balance: number
  active_member_count: number
  total_member_count: number
  target_per_member: number
  total_group_target: number
  shortage_member_count: number
}
