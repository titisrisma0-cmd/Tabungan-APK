# Konfigurasi WhatsApp Business Platform

Pengiriman pesan WhatsApp dilakukan melalui Supabase Edge Function (`supabase/functions/send-whatsapp/index.ts`) agar token API tidak pernah terekspos ke browser.

## Mode Simulasi (Default)

Jika `WHATSAPP_ACCESS_TOKEN` atau `WHATSAPP_PHONE_NUMBER_ID` belum dikonfigurasi pada Edge Function Secrets, sistem otomatis berjalan dalam **Mode Simulasi**:
- Notifikasi in-app tetap dikirim ke tabel `notifications`.
- Pengiriman WhatsApp dicatat ke `notification_logs` dengan status `simulated` beserta preview isi pesan.

## Mengaktifkan WhatsApp Business Cloud API (Produksi)

1. Daftar di **Meta for Developers** dan aktifkan produk **WhatsApp**.
2. Catat **Phone Number ID** dan buat **Permanent Access Token** (System User Token).
3. Buat **Message Template** di WhatsApp Manager (misal nama: `pengingat_tabungan_apk`, bahasa: `id`) dengan 5 parameter body (`{{1}}`..`{{5}}`):
   - `{{1}}`: Nama Anggota
   - `{{2}}`: Total Tabungan
   - `{{3}}`: Target
   - `{{4}}`: Kekurangan
   - `{{5}}`: Pesan Pengingat
4. Simpan secrets ke Supabase Edge Functions:
   ```bash
   supabase secrets set WHATSAPP_ACCESS_TOKEN="EAAG..."
   supabase secrets set WHATSAPP_PHONE_NUMBER_ID="1234567890"
   supabase secrets set WHATSAPP_TEMPLATE_NAME="pengingat_tabungan_apk"
   ```
5. Deploy Edge Function:
   ```bash
   supabase functions deploy send-whatsapp
   ```
