# BloxBridge Studio — Sistem Lisensi Asset Roblox & Saweria Bridge

Web dashboard full-stack (Next.js App Router) untuk:
1. **Manajemen Lisensi Asset Roblox** — generate license key (`BLX-XXXX-XXXX-XXXX`), kunci ke `UniverseId` / `PlaceId` / `CreatorId`, atur masa berlaku (Lifetime / Expired), suspend / revoke, dan log verifikasi real-time untuk mendeteksi kebocoran asset.
2. **Penghubung Donasi Saweria → Map Roblox** — menerima Webhook Saweria dan mengirim notifikasi donasi langsung ke dalam map Roblox menggunakan **Roblox Open Cloud MessagingService (Realtime)** dan/atau **Polling HttpService**, lengkap dengan UI animasi notifikasi untuk player.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` (password default lokal: `admin123`).

## Deploy ke Vercel (Gratis, Otomatis dari GitHub)

1. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repository GitHub ini.
2. Tambahkan **Environment Variables**:
   - `ADMIN_PASSWORD`: password admin dashboard kamu
   - `SESSION_SECRET`: string acak minimal 32 karakter
3. Klik **Deploy**.
4. Agar data lisensi & bridge tersimpan permanen secara **gratis**, sambungkan **Supabase** melalui **Vercel Dashboard → Storage → Supabase** (atau tambahkan `DATABASE_URL` dari proyek Supabase di [supabase.com](https://supabase.com)), lalu klik **Redeploy**. Tabel database (`bloxbridge_store`) akan otomatis dibuat pada request pertama tanpa perlu menjalankan SQL manual!

## API Endpoints

- `POST /api/license/verify` — Verifikasi lisensi dari Roblox Script (`HttpService`)
- `POST /api/saweria/webhook/:bridgeId` — URL Webhook yang dipasang di **Saweria → Integration → Webhook**
- `GET /api/saweria/poll/:bridgeId?since=<ms>&token=<pollToken>` — Endpoint polling donasi untuk Roblox Server Script

## Script Roblox Studio

Buka tab **Script Luau** di dashboard untuk menyalin script yang otomatis terisi domain, license key, dan bridge token kamu, atau lihat template di folder `roblox-scripts/`.
