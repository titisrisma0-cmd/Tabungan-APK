-- ============================================================================
-- Tabungan-APK: Seed & Admin Bootstrap Script
-- Jalankan di Supabase SQL Editor SETELAH admin mendaftar akun pertamanya.
-- ============================================================================

-- 1. Tetapkan Admin Utama (ganti email sesuai email admin yang sudah terdaftar)
-- SELECT public.bootstrap_admin('admin@tabungan-apk.id');

-- 2. Contoh membuat grup tabungan awal (opsional, bisa juga dibuat langsung dari UI Admin)
/*
INSERT INTO public.savings_groups (name, description, target_amount, start_date, end_date, status, created_by)
SELECT
  'Liburan Bareng Bali 2026',
  'Tabungan bersama untuk liburan akhir tahun ke Bali',
  3000000,
  CURRENT_DATE,
  CURRENT_DATE + INTERVAL '180 days',
  'active',
  ur.user_id
FROM public.user_roles ur
WHERE ur.role = 'admin'
LIMIT 1
ON CONFLICT DO NOTHING;
*/
