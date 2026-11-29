-- ============================================================================
-- Tabungan-APK: PWA Web Push Subscriptions & Scheduled Reminder Settings
-- Timezone: Asia/Jakarta
-- ============================================================================

-- 1. push_subscriptions
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_push_user_endpoint UNIQUE (user_id, endpoint)
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
  ON public.push_subscriptions(user_id, is_active);

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_subscriptions_select_own_or_admin" ON public.push_subscriptions;
DROP POLICY IF EXISTS "push_subscriptions_insert_own" ON public.push_subscriptions;
DROP POLICY IF EXISTS "push_subscriptions_update_own" ON public.push_subscriptions;
DROP POLICY IF EXISTS "push_subscriptions_delete_own" ON public.push_subscriptions;

CREATE POLICY "push_subscriptions_select_own_or_admin"
  ON public.push_subscriptions FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "push_subscriptions_insert_own"
  ON public.push_subscriptions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "push_subscriptions_update_own"
  ON public.push_subscriptions FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "push_subscriptions_delete_own"
  ON public.push_subscriptions FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- 2. reminder_settings
CREATE TABLE IF NOT EXISTS public.reminder_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL UNIQUE REFERENCES public.savings_groups(id) ON DELETE CASCADE,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  reminder_time TEXT NOT NULL DEFAULT '19:00',
  day_of_week INTEGER CHECK (day_of_week IS NULL OR (day_of_week BETWEEN 1 AND 7)),
  day_of_month INTEGER CHECK (day_of_month IS NULL OR (day_of_month BETWEEN 1 AND 31)),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_reminder_settings_updated_at ON public.reminder_settings;
CREATE TRIGGER trg_reminder_settings_updated_at
  BEFORE UPDATE ON public.reminder_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.reminder_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reminder_settings_select_member_or_admin" ON public.reminder_settings;
DROP POLICY IF EXISTS "reminder_settings_insert_admin" ON public.reminder_settings;
DROP POLICY IF EXISTS "reminder_settings_update_admin" ON public.reminder_settings;
DROP POLICY IF EXISTS "reminder_settings_delete_admin" ON public.reminder_settings;

CREATE POLICY "reminder_settings_select_member_or_admin"
  ON public.reminder_settings FOR SELECT TO authenticated
  USING (public.is_admin() OR public.is_group_member(group_id));

CREATE POLICY "reminder_settings_insert_admin"
  ON public.reminder_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "reminder_settings_update_admin"
  ON public.reminder_settings FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "reminder_settings_delete_admin"
  ON public.reminder_settings FOR DELETE TO authenticated
  USING (public.is_admin());

-- 3. Extend notifications.type constraint to support all notification types
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN (
    'reminder',
    'shortage',
    'payment_recorded',
    'amount_changed',
    'target_changed',
    'schedule_changed',
    'target_reached',
    'announcement',
    'expense_info',
    'departure_reminder',
    'general'
  )
);

-- 4. Extend notification_logs to support 'push' channel + idempotency_key
ALTER TABLE public.notification_logs DROP CONSTRAINT IF EXISTS notification_logs_channel_check;
ALTER TABLE public.notification_logs ADD CONSTRAINT notification_logs_channel_check CHECK (
  channel IN ('whatsapp', 'in_app', 'push')
);

ALTER TABLE public.notification_logs
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE;

-- 5. Grant permissions on new tables
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reminder_settings TO authenticated;
