# Dokumentasi Database & Keamanan RLS — Tabungan-APK

## Daftar Tabel (`supabase/migrations/20260101000001_initial_schema.sql`)

1. `profiles` — Profil pengguna (`id`, `full_name`, `username`, `email`, `phone`, `avatar_url`).
2. `user_roles` — Role pengguna (`admin` atau `member`). Dilengkapi `UNIQUE(user_id)` dan partial unique index `idx_single_admin_role` sehingga **maksimal hanya ada 1 admin utama**.
3. `savings_groups` — Grup tabungan liburan (`name`, `target_amount`, `start_date`, `end_date`, `status`).
4. `group_members` — Keanggotaan grup (`group_id`, `user_id`, `status`, `joined_at`) dengan `UNIQUE(group_id, user_id)`.
5. `savings_settings` — Aturan nominal & jadwal setoran (`deposit_amount`, `frequency`, `custom_schedule`, `effective_from`, `effective_until`).
6. `savings_setting_histories` — Histori perubahan aturan tabungan.
7. `savings_transactions` — Transaksi pembayaran anggota (`completed` / `cancelled`). Transaksi `cancelled` tetap disimpan dan tidak dihitung dalam saldo.
8. `notifications` — Notifikasi dalam aplikasi (Realtime enabled).
9. `notification_logs` — Log pengiriman notifikasi WhatsApp (`sent`, `simulated`, `failed`).
10. `activity_logs` — Audit trail setiap aksi penting admin.
11. `cash_expenses` — Buku kas pengeluaran grup (`active` / `cancelled`).

## Keamanan Row Level Security (`20260101000002_rls_and_security.sql`)

- RLS aktif di **seluruh 11 tabel** dan **storage.objects** (`avatars`, `receipts`).
- Fungsi `SECURITY DEFINER` (`is_admin()`, `get_my_role()`, `is_group_member()`) menggunakan `SET search_path = public` untuk mencegah *recursive RLS*.
- Anggota hanya dapat membaca profil sendiri, transaksi miliknya sendiri, notifikasi miliknya sendiri, dan pengaturan grup yang diikutinya.
- Anggota **tidak dapat** membuat/mengubah transaksi, mengubah role, atau mengakses data anggota lain.

## Bootstrap Admin Pertama

Trigger `on_auth_user_created` selalu memberikan role `member` pada pendaftaran baru. Untuk menetapkan admin utama pertama kali, jalankan di **Supabase SQL Editor**:

```sql
SELECT public.bootstrap_admin('email-admin@contoh.com');
```
