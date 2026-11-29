# Tabungan-APK

> **Save Together, Travel Together.**

Aplikasi web full-stack tabungan liburan bersama untuk sekelompok teman, dibangun menggunakan **React + Vite + TypeScript + Tailwind CSS + Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions, RLS)**.

## Fitur Utama

- **Desain Pink Pastel Modern (LINE-inspired)** — Responsif penuh di Desktop (sidebar permanen 250px) dan Mobile (bottom navigation seperti aplikasi native + PWA).
- **Autentikasi & Keamanan Berlapis** — Login Email/Password, Google, Facebook, Apple, Lupa/Reset Password, Undangan Anggota, serta Row Level Security (RLS) ketat di PostgreSQL.
- **Satu Admin Utama** — Dibatasi secara database (`idx_single_admin_role`) dan fungsi `bootstrap_admin`. Pendaftaran umum selalu menjadi `member`.
- **Manajemen Anggota** — Tambah/undang anggota via email, edit profil, upload foto profil, dan nonaktifkan anggota (soft delete) tanpa menghapus riwayat transaksi.
- **Pengaturan Tabungan Fleksibel** — Target sama per anggota, nominal dan jadwal setoran (`daily`, `weekly`, `monthly`, `custom`) dapat diubah dengan tanggal efektif serta menyimpan histori aturan lama.
- **Sistem Perhitungan Otomatis (Server-Side PostgreSQL RPC)** — Menghitung total kewajiban jatuh tempo, total pembayaran, kekurangan, kelebihan pembayaran, sisa target, progress (%), dan status secara konsisten.
- **Pencatatan Pembayaran & Audit Log** — Catat, koreksi, dan batalkan transaksi (tidak pernah hapus permanen) secara atomik via PostgreSQL RPC.
- **Notifikasi Realtime & WhatsApp** — Pembaruan notifikasi instan via Supabase Realtime + pengiriman pengingat WhatsApp melalui Edge Function (`send-whatsapp`, mendukung Mode Simulasi jika token belum diisi).
- **Buku Kas Admin** — Pencatatan pengeluaran liburan terpisah dari setoran tabungan, menghitung saldo kas bersih otomatis.
- **Laporan & Ekspor Excel (`.xlsx`)** — Laporan lengkap dengan filter serta format Excel berwarna pink pastel dan mata uang Rupiah (IDR).

## Memulai (Quickstart)

1. **Salin konfigurasi environment:**
   ```bash
   cp .env.example .env
   ```
   Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` dari Dashboard Supabase Anda. *(Jangan pernah memasukkan `service_role` key ke frontend!)*

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Jalankan SQL Migrations di Supabase:**
   Jalankan seluruh file di `supabase/migrations/` secara berurutan pada Supabase SQL Editor atau via Supabase CLI (`supabase db push`).

4. **Tetapkan Admin Utama:**
   Daftar akun pertama Anda di halaman `/register`, lalu jalankan di Supabase SQL Editor:
   ```sql
   SELECT public.bootstrap_admin('email-admin-anda@domain.com');
   ```

5. **Jalankan aplikasi secara lokal:**
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Jalankan server pengembangan Vite
- `npm run build` — Type-check TypeScript (`tsc -b`) dan build produksi (`vite build`)
- `npm test` — Jalankan seluruh unit & component tests (`vitest run`)
- `npm run lint` — Jalankan linter (`oxlint`)

## Dokumentasi Lengkap

- [Dokumentasi Database & RLS](docs/DATABASE.md)
- [Konfigurasi OAuth (Google, Facebook, Apple)](docs/OAUTH_SETUP.md)
- [Konfigurasi WhatsApp Business Platform](docs/WHATSAPP_SETUP.md)
- [Panduan Deployment](docs/DEPLOYMENT.md)
