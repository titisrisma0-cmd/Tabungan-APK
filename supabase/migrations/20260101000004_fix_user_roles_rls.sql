-- ============================================================================
-- Tabungan-APK: Hotfix RLS user_roles & RPC get_my_role
-- Menghilangkan recursive RLS pada user_roles dan memastikan get_my_role
-- dapat dieksekusi dengan aman oleh authenticated users.
-- ============================================================================

-- 1. Drop policy yang bermasalah (recursive is_admin)
DROP POLICY IF EXISTS "user_roles_select_own_or_admin" ON public.user_roles;
DROP POLICY IF EXISTS "user_roles_select_own" ON public.user_roles;

-- 2. Buat policy SELECT yang bersih tanpa rekursi:
-- Setiap user yang login hanya membaca baris rolenya sendiri.
CREATE POLICY "user_roles_select_own"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- 3. Update get_my_role() function sebagai SECURITY DEFINER yang aman
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
BEGIN
  SELECT role INTO v_role
  FROM public.user_roles
  WHERE user_id = auth.uid()
  LIMIT 1;

  RETURN COALESCE(v_role, 'member');
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, anon;

-- 4. Pastikan is_admin() berjalan aman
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

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon;
