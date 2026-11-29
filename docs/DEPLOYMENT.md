# Panduan Deployment — Tabungan-APK

## 1. Persiapan Backend Supabase

1. Buat project baru di [Supabase](https://supabase.com).
2. Jalankan ketiga file migration di `supabase/migrations/` melalui **SQL Editor** atau CLI:
   ```bash
   supabase link --project-ref <PROJECT_REF>
   supabase db push
   ```
3. Deploy Edge Functions:
   ```bash
   supabase functions deploy invite-member
   supabase functions deploy send-whatsapp
   ```
4. Atur Secrets WhatsApp (opsional jika menggunakan mode live, lihat `docs/WHATSAPP_SETUP.md`).

## 2. Deployment Frontend (Vercel / Netlify)

1. Hubungkan repository ke **Vercel** atau **Netlify**.
2. Konfigurasi Build:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Tambahkan Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. Deploy dan pastikan URL produksi sudah ditambahkan ke **Supabase Auth > URL Configuration > Redirect URLs**.

## 3. Bootstrap Admin Pertama

Setelah aplikasi aktif:
1. Buka `/register` dan daftarkan akun admin utama Anda.
2. Jalankan di **Supabase SQL Editor**:
   ```sql
   SELECT public.bootstrap_admin('email-admin@anda.com');
   ```
3. Logout lalu login kembali untuk masuk ke Panel Admin Utama.
