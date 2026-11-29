-- ============================================================================
-- Tabungan-APK: Auto-Assign Registered Users as Active Group Members
-- ============================================================================

-- 1. Update handle_new_user() trigger so new signups (Email / OAuth)
--    automatically join the active savings group as 'active' member.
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
  v_active_group_id UUID;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
    split_part(COALESCE(NEW.email, 'user'), '@', 1)
  );
  v_username := NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), '');
  v_phone    := NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '');
  v_avatar   := NULLIF(TRIM(NEW.raw_user_meta_data->>'avatar_url'), '');

  INSERT INTO public.profiles (id, full_name, username, email, phone, avatar_url)
  VALUES (NEW.id, v_full_name, v_username, NEW.email, v_phone, v_avatar)
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    full_name = CASE WHEN public.profiles.full_name = '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END,
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'member')
  ON CONFLICT (user_id) DO NOTHING;

  -- Otomatis masukkan ke grup tabungan aktif jika sudah ada
  SELECT id INTO v_active_group_id
  FROM public.savings_groups
  WHERE status = 'active'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_active_group_id IS NOT NULL THEN
    INSERT INTO public.group_members (group_id, user_id, status)
    VALUES (v_active_group_id, NEW.id, 'active')
    ON CONFLICT (group_id, user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Trigger saat Admin baru membuat grup aktif:
--    otomatis masukkan semua user ber-role 'member' yang sudah terdaftar ke grup baru tersebut.
CREATE OR REPLACE FUNCTION public.handle_new_savings_group()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'active' THEN
    INSERT INTO public.group_members (group_id, user_id, status)
    SELECT NEW.id, ur.user_id, 'active'
    FROM public.user_roles ur
    WHERE ur.role = 'member'
    ON CONFLICT (group_id, user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_savings_group_created ON public.savings_groups;
CREATE TRIGGER on_savings_group_created
  AFTER INSERT ON public.savings_groups
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_savings_group();

-- 3. Backfill member yang sudah terlanjur mendaftar (misal titisrisma0@gmail.com)
--    ke grup aktif yang sudah ada saat ini.
INSERT INTO public.group_members (group_id, user_id, status)
SELECT g.id, ur.user_id, 'active'
FROM public.savings_groups g
CROSS JOIN public.user_roles ur
WHERE g.status = 'active'
  AND ur.role = 'member'
ON CONFLICT (group_id, user_id) DO NOTHING;
