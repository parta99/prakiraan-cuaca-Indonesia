# Cuaca Realtime Indonesia — Data Resmi BMKG

Aplikasi web pemantau kondisi dan prakiraan cuaca realtime untuk seluruh wilayah Indonesia (tingkat Kelurahan/Desa `adm4`) menggunakan data API publik resmi **BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)**.

## Fitur Utama

- **Data Cuaca Realtime & Prakiraan 3 Hari:** Menampilkan kondisi cuaca terkini serta prakiraan interval 3 jam untuk 3 hari ke depan dari endpoint resmi BMKG (`api.bmkg.go.id`).
- **Pemilih Wilayah Lengkap Se-Indonesia:** Navigasi bertingkat **Provinsi → Kabupaten/Kota → Kecamatan → Kelurahan/Desa** (kode `adm4` Kemendagri) atau input langsung kode `adm4` (misalnya `31.71.03.1001`).
- **Parameter Atmosfer Detail:**
  - Suhu udara (°C) dan rentang suhu harian
  - Kelembapan udara (`hu` %) dengan indikator kategori
  - Arah & kecepatan angin (`ws`, `wd`, `wd_deg`, `wd_to`) dengan kompas SVG interaktif
  - Curah hujan 3 jam (`tp` mm) & klasifikasi intensitas
  - Tutupan awan (`tcc` %) & jarak pandang (`vs_text` / `vs`)
  - Jam lokal realtime sesuai zona waktu wilayah (**WIB**, **WITA**, **WIT**)
- **Grafik Tren Interaktif:** Grafik SVG untuk memantau tren **Suhu**, **Kelembapan**, **Curah Hujan**, dan **Kecepatan Angin** hingga 36 jam ke depan.
- **Pantauan Multi-Kota & Favorit:** Perbandingan cuaca realtime antar kota besar di Indonesia, deteksi kota terdekat lewat geolokasi browser, serta simpan lokasi favorit di `localStorage`.
- **Auto-Refresh & Server Cache:** Pembaruan otomatis setiap 3 menit dengan cache server-side 3 menit agar tetap menghormati batas akses API BMKG.
- **Inspektor API:** Panel untuk memeriksa endpoint sumber, status cache server, latensi upstream, dan cuplikan JSON BMKG.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Lucide React
- **Backend Proxy:** Node.js (ESM), Express 5

## Struktur Proyek

```text
bmkg-weather-app/
├── scripts/
│   └── dev.mjs                # Menjalankan backend proxy & Vite dev server bersamaan
├── src/
│   ├── components/
│   │   ├── ApiInspectorDrawer.tsx
│   │   ├── ForecastChart.tsx
│   │   ├── RegionSelectorModal.tsx
│   │   ├── WeatherIcon.tsx
│   │   └── WindCompass.tsx
│   ├── data/
│   │   └── presets.ts         # Daftar kota preset lintas WIB, WITA, WIT
│   ├── types/
│   │   └── bmkg.ts            # Definisi tipe TypeScript untuk respon BMKG & Wilayah
│   ├── utils/
│   │   └── weather.ts         # Helper zona waktu, slot waktu aktif, atmosfer, kompas
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── index.html
├── package.json
├── server.mjs                 # Express proxy (BMKG + Wilayah.id) & static server dist/
├── tsconfig.json
└── vite.config.ts
```

## Cara Menjalankan di Lokal

Pastikan **Node.js** (disarankan v20 atau lebih baru) dan **npm** sudah terpasang.

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Jalankan mode development** (Express proxy di port `3001` + Vite di port `5173`):
   ```bash
   npm run dev
   ```
   Buka browser ke `http://127.0.0.1:5173`.

3. **Cek TypeScript & build produksi:**
   ```bash
   npm run typecheck
   npm run build
   ```

4. **Jalankan mode produksi** (menyajikan `dist/` + `/api/*` dari `server.mjs` di port `3001` atau `PORT` env):
   ```bash
   npm start
   ```

## Endpoint API Proxy Lokal

Server Express di `server.mjs` menyediakan endpoint berikut:

- `GET /api/health` — Cek status server dan ukuran cache
- `GET /api/weather?adm4=31.71.03.1001` — Ambil prakiraan cuaca BMKG berdasarkan kode `adm4` (opsional `&force=1`)
- `GET /api/weather/batch?codes=31.71.03.1001,32.73.01.1001` — Ambil data beberapa lokasi sekaligus (maksimal 10 kode)
- `GET /api/wilayah/provinces` — Daftar provinsi Indonesia
- `GET /api/wilayah/regencies/:provinceCode` — Daftar kabupaten/kota
- `GET /api/wilayah/districts/:regencyCode` — Daftar kecamatan
- `GET /api/wilayah/villages/:districtCode` — Daftar kelurahan/desa (`adm4`)

## Catatan Hosting / Deployment

- **PaaS Node.js (Railway, Render, Fly.io, Koyeb):**
  - Build command: `npm install && npm run build`
  - Start command: `npm start`
  - Sebelum deploy ke container/cloud, ubah host bind di `server.mjs` dari `'127.0.0.1'` menjadi `'0.0.0.0'` pada `app.listen(PORT, ...)` agar server dapat menerima trafik eksternal pada `process.env.PORT`.
- **VPS (Ubuntu + PM2 + Nginx):**
  - Jalankan `npm install && npm run build`, aktifkan `pm2 start server.mjs --name bmkg-weather`, lalu arahkan reverse proxy Nginx ke `http://127.0.0.1:3001`.

## Sumber Data & Atribusi

- Data prakiraan cuaca bersumber dari API Terbuka **BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)** — [data.bmkg.go.id](https://data.bmkg.go.id/).
- Referensi hierarki kode wilayah administrasi Indonesia (Kemendagri) diambil melalui [wilayah.id](https://wilayah.id/).
