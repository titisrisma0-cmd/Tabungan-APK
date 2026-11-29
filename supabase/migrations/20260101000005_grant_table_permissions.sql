-- ============================================================================
-- Tabungan-APK: Grant Schema, Table, Sequence & Function Permissions
-- Mengatasi error "permission denied for table savings_groups" (42501)
-- Keamanan tetap dijaga penuh oleh Row Level Security (RLS) di setiap tabel.
-- ============================================================================

-- 1. Schema usage
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 2. Table privileges for authenticated users (RLS still enforces row-level access)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

-- 3. Sequence privileges
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- 4. Function execution privileges
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- 5. Keep bootstrap_admin strictly restricted to SQL Editor / service_role only
REVOKE ALL ON FUNCTION public.bootstrap_admin(TEXT) FROM PUBLIC, anon, authenticated;
