# Konfigurasi OAuth (Google, Facebook, Apple) — Supabase Auth

Aplikasi Tabungan-APK menggunakan Supabase Auth (`signInWithOAuth`) untuk login dengan Google, Facebook, dan Apple.

## Callback URL Supabase

Di setiap provider console, gunakan Callback URL resmi Supabase proyek Anda:
```
https://<PROJECT_REF>.supabase.co/auth/v1/callback
```

## 1. Google Login
1. Buka **Google Cloud Console** > **APIs & Services** > **Credentials**.
2. Buat **OAuth 2.0 Client ID** (Web application).
3. Tambahkan Authorized Redirect URI: `https://<PROJECT_REF>.supabase.co/auth/v1/callback`.
4. Di **Supabase Dashboard** > **Authentication** > **Providers** > **Google**, aktifkan provider dan masukkan **Client ID** & **Client Secret**.

## 2. Facebook Login
1. Buka **Meta for Developers** > Buat App (Consumer/Authenticate).
2. Tambahkan produk **Facebook Login** > **Settings**.
3. Masukkan Valid OAuth Redirect URI: `https://<PROJECT_REF>.supabase.co/auth/v1/callback`.
4. Di **Supabase Dashboard** > **Authentication** > **Providers** > **Facebook**, masukkan **App ID** dan **App Secret**.

## 3. Apple Login
1. Buka **Apple Developer Portal** > **Certificates, Identifiers & Profiles**.
2. Buat **Services ID** dengan Sign In with Apple aktif, dan daftarkan domain `<PROJECT_REF>.supabase.co` serta Return URL `https://<PROJECT_REF>.supabase.co/auth/v1/callback`.
3. Buat Private Key (`.p8`) untuk Sign In with Apple.
4. Di **Supabase Dashboard** > **Authentication** > **Providers** > **Apple**, masukkan **Services ID**, **Team ID**, **Key ID**, dan isi private key.

## 4. Redirect URL Aplikasi
Di **Supabase Dashboard** > **Authentication** > **URL Configuration**, tambahkan URL aplikasi Anda ke **Redirect URLs**:
- `http://localhost:5173/**` (pengembangan lokal)
- `https://domain-produksi-anda.com/**` (produksi)
