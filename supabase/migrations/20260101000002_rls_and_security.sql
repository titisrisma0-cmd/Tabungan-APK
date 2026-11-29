-- ============================================================================
-- Tabungan-APK: Row Level Security (RLS), Auth Triggers & Storage Policies
-- ============================================================================

-- 1. Helper Functions (SECURITY DEFINER with safe search_path to prevent recursive RLS)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = p_group_id AND user_id = auth.uid()
  );
$$;

-- 2. Auth User Creation Trigger (Always assigns 'member' role; never 'admin')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_username TEXT;
  v_phone TEXT;
  v_avatar TEXT;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
    split_part(COALESCE(NEW.email, 'user'), '@', 1)
  );
  v_username := NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), '');
  v_phone := NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '');
  v_avatar := NULLIF(TRIM(NEW.raw_user_meta_data->>'avatar_url'), '');

  INSERT INTO public.profiles (id, full_name, username, email, phone, avatar_url)
  VALUES (NEW.id, v_full_name, v_username, NEW.email, v_phone, v_avatar)
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    full_name = CASE WHEN public.profiles.full_name = '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'member')
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Secure Admin Bootstrap Function (only executable via SQL Editor / service_role)
CREATE OR REPLACE FUNCTION public.bootstrap_admin(p_email TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id UUID;
  v_existing_admin UUID;
BEGIN
  SELECT user_id INTO v_existing_admin
  FROM public.user_roles
  WHERE role = 'admin'
  LIMIT 1;

  IF v_existing_admin IS NOT NULL THEN
    RAISE EXCEPTION 'Admin utama sudah terdaftar (user_id: %). Hanya satu admin utama yang diizinkan.', v_existing_admin;
  END IF;

  SELECT id INTO v_user_id
  FROM auth.users
  WHERE LOWER(email) = LOWER(TRIM(p_email))
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Pengguna dengan email % tidak ditemukan di auth.users.', p_email;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user_id, 'admin')
  ON CONFLICT (user_id) DO UPDATE SET role = 'admin';

  RETURN 'Admin utama berhasil ditetapkan untuk ' || p_email;
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_admin(TEXT) FROM PUBLIC, anon, authenticated;

-- 4. Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_setting_histories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_expenses ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies

-- profiles:
-- Admin can read/update all profiles; Member can only read/update their own profile.
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_insert_own_or_admin"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_update_own_or_admin"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- user_roles:
-- Users can read their own role; Admin can read all roles. Nobody can mutate roles via client API.
CREATE POLICY "user_roles_select_own_or_admin"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- savings_groups:
-- Admin can CRUD; Members can only SELECT groups they are in.
CREATE POLICY "savings_groups_select_member_or_admin"
  ON public.savings_groups FOR SELECT
  TO authenticated
  USING (public.is_admin() OR public.is_group_member(id));

CREATE POLICY "savings_groups_insert_admin"
  ON public.savings_groups FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "savings_groups_update_admin"
  ON public.savings_groups FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "savings_groups_delete_admin"
  ON public.savings_groups FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- group_members:
-- Admin can CRUD; Members can only SELECT their own membership row.
CREATE POLICY "group_members_select_own_or_admin"
  ON public.group_members FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "group_members_insert_admin"
  ON public.group_members FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "group_members_update_admin"
  ON public.group_members FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "group_members_delete_admin"
  ON public.group_members FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- savings_settings:
-- Admin can CRUD; Members can SELECT settings for groups they belong to.
CREATE POLICY "savings_settings_select_member_or_admin"
  ON public.savings_settings FOR SELECT
  TO authenticated
  USING (public.is_admin() OR public.is_group_member(group_id));

CREATE POLICY "savings_settings_insert_admin"
  ON public.savings_settings FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "savings_settings_update_admin"
  ON public.savings_settings FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "savings_settings_delete_admin"
  ON public.savings_settings FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- savings_setting_histories:
-- Admin can read/insert; Members can read histories for groups they belong to.
CREATE POLICY "savings_setting_histories_select_member_or_admin"
  ON public.savings_setting_histories FOR SELECT
  TO authenticated
  USING (public.is_admin() OR public.is_group_member(group_id));

CREATE POLICY "savings_setting_histories_insert_admin"
  ON public.savings_setting_histories FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

-- savings_transactions:
-- Admin can SELECT, INSERT, UPDATE (never delete permanently); Members can ONLY SELECT their own transactions.
CREATE POLICY "savings_transactions_select_own_or_admin"
  ON public.savings_transactions FOR SELECT
  TO authenticated
  USING (member_id = auth.uid() OR public.is_admin());

CREATE POLICY "savings_transactions_insert_admin"
  ON public.savings_transactions FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "savings_transactions_update_admin"
  ON public.savings_transactions FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- notifications:
-- Users can read their own notifications & mark them read; Admin can read/insert all.
CREATE POLICY "notifications_select_own_or_admin"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "notifications_insert_admin"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "notifications_update_own_or_admin"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- notification_logs: Admin only
CREATE POLICY "notification_logs_select_admin"
  ON public.notification_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "notification_logs_insert_admin"
  ON public.notification_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

-- activity_logs: Admin only
CREATE POLICY "activity_logs_select_admin"
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "activity_logs_insert_admin"
  ON public.activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

-- cash_expenses: Admin only
CREATE POLICY "cash_expenses_select_admin"
  ON public.cash_expenses FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "cash_expenses_insert_admin"
  ON public.cash_expenses FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "cash_expenses_update_admin"
  ON public.cash_expenses FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. Storage Buckets & Policies
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('avatars', 'avatars', true),
  ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;

-- Avatars: public read, authenticated user can upload/update/delete only inside folder <uid>/... or admin can manage any
CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_user_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

CREATE POLICY "avatars_user_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

CREATE POLICY "avatars_user_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- Receipts: only admin can upload/read/update/delete
CREATE POLICY "receipts_admin_all"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'receipts' AND public.is_admin())
  WITH CHECK (bucket_id = 'receipts' AND public.is_admin());
