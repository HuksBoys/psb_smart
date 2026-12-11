# SPK-PSB SDN 78/IV Jambi

**Versi:** `1.3.0`  
**Status Penyimpanan:** Sinkronisasi **Aiven MySQL 8** (`/api/*` via `mysql2`) dengan *fallback* otomatis `localStorage` bila variabel database belum diatur  
**Tahun Ajaran Default:** `TA 2026/2027` (Kuota: `120 Siswa`)

Sistem Pendukung Keputusan (SPK) Penerimaan Siswa Baru berbasis metode **SMART (*Simple Multi-Attribute Rating Technique*)** untuk membantu panitia **SDN 78/IV Jambi** dalam mengelola verifikasi berkas digital, jadwal observasi, kalibrasi bobot kriteria, perhitungan nilai *utility*, hingga perankingan dan penempatan kelas (`Kelas A–D`) secara transparan dan terukur.

---

## Daftar Isi

- [Teknologi yang Digunakan](#teknologi-yang-digunakan)
- [Panduan Pengguna (User Manual)](#panduan-pengguna-user-manual)
- [Aturan Penilaian Metode SMART](#aturan-penilaian-metode-smart)
- [Instalasi & Menjalankan di Lokal](#instalasi--menjalankan-di-lokal)
- [Persiapan Deploy ke Vercel & Aiven MySQL](#persiapan-deploy-ke-vercel--aiven-mysql)
- [Struktur Proyek](#struktur-proyek)
- [Riwayat Perubahan (Changelog)](#riwayat-perubahan-changelog)

---

## Teknologi yang Digunakan

- **Frontend:** React 19, TypeScript, Vite 8 (SPA)
- **Backend & API:** Express + Serverless Function (`server.ts` untuk lokal & `api/index.ts` untuk Vercel)
- **Database:** Aiven MySQL 8 (`mysql2/promise` dengan query berparameter & TLS/SSL `ca.pem`)
- **Keamanan & Autentikasi:** *Hashing* kata sandi `scrypt` per-pengguna dan token sesi HMAC-SHA256 (`Authorization: Bearer`) di memori aplikasi
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`) dengan token tema gelap (*dark obsidian* `#0D100E` & aksen *electric lime* `#9FE823`)
- **Animasi:** Motion (`motion/react`) dengan dukungan otomatis `prefers-reduced-motion`
- **State & Navigasi:** React Context API, *hash routing*, dan sinkronisasi `/api/*` + *fallback* `localStorage`
- **Tipografi & Ikon:** Plus Jakarta Sans, Inter, Spline Sans Mono, dan Material Symbols Outlined

---

## Panduan Pengguna (User Manual)

### 1. Halaman Masuk (*Multi-Role Login & Aktivasi Admin Pertama*)
- **Mode Database MySQL Aktif:**
  - Saat pertama kali terhubung ke Aiven MySQL dan tabel `users` belum memiliki Admin (serta `ADMIN_PASSCODE` kosong), halaman masuk otomatis menampilkan formulir **Aktivasi Akun Administrator Pertama** untuk membuat email & kata sandi Admin (*minimal 8 karakter*).
  - Setelah masuk sebagai **Administrator**, buka menu profil di pojok kanan atas → **Kelola Akun Staff** untuk membuat/memperbarui akun **Staff Panitia PSB** di database MySQL, atau klik **Sinkronkan Database** untuk menarik perubahan terbaru dari MySQL.
- **Mode Pratinjau Lokal (tanpa `.env` MySQL):**
  - Pilih peran **Admin (`AD`)** atau **Staff Panitia PSB (`SP`)**, lalu klik **Masuk ke Sistem** (data tersimpan di `localStorage`).
- **Portal Orang Tua:** Klik **Cek Jadwal & Hasil Seleksi (Portal Orang Tua)** untuk melihat jadwal observasi, skor SMART, dan penempatan kelas dalam mode baca saja (*read-only*, tersinkron ke `/api/public/ranking` saat MySQL aktif).

### 2. Dashboard
- **4 Kartu KPI Utama:** Menampilkan *Total Pendaftar* (`108 / 120 Kuota`), *Sudah Observasi* (`96 Siswa`), *Verifikasi Berkas* (`12 Siswa`), dan *Status Bobot SMART* (`Valid 100%`). Klik tombol panah hijau (`↗`) di sudut kartu untuk langsung menuju halaman terkait.
- **Pencarian Cepat & Notifikasi:** Gunakan kolom pencarian di header untuk mencari nama calon siswa, kelas, status berkas, atau kriteria SMART. Klik ikon lonceng untuk melihat daftar notifikasi PSB dan menandainya sudah dibaca.
- **Ringkasan Bobot & Normalisasi Kriteria:** Menampilkan persentase bobot (`%`) dan nilai normalisasi (`Wj`) untuk setiap kriteria secara *real-time*.
- **Grafik Batang & Grafik Donat Interaktif:** Arahkan kursor atau klik batang/segmen kelas (`A–D`) untuk melihat jumlah siswa dan persentase masing-masing kelas.
- **Insight Seleksi:** Klik tombol panah atau indikator garis di bagian bawah kartu hijau untuk berganti ringkasan analitik.
- **Akses Cepat Proses SMART:** Pintasan langsung ke input siswa, pengaturan bobot, matriks utility, dan hasil perankingan.

### 3. Input Data Calon Siswa, Berkas & Jadwal Observasi
- **Menu Data Calon Siswa** (ikon grup): Menampilkan daftar siswa diurutkan dari skor akhir tertinggi, diikuti siswa yang masih menunggu berkas.
- **Menu Jadwal Observasi** (ikon kalender): Mengurutkan daftar siswa secara kronologis berdasarkan waktu observasi dan langsung menyorot kolom *Jadwal Observasi*.
- **Edit Data:** Klik baris siswa atau ikon pensil pada tabel sebelah kanan untuk memuat datanya ke formulir kiri.
- **Tambah Siswa Baru:** Klik tombol **Baru** di pojok kanan atas formulir kiri, lalu isi nama lengkap dan jadwal observasi.
- **Verifikasi Berkas Digital:** Klik 4 ubin berkas (*Biodata*, *Akta Kelahiran*, *Kartu Keluarga*, *Surat Lulus TK*) untuk menandai kelengkapan. Jika keempatnya tercentang, status otomatis menjadi **`Lengkap`** dan skor SMART dihitung; jika belum, status menjadi **`Menunggu Berkas`**.
- **Penilaian Kriteria (`C1–C4`):** Pilih nilai konversi dari dropdown (otomatis mengikuti daftar di *Master Kriteria*), lalu klik **Simpan & Hitung SMART**.

### 4. Master Kriteria & Pembobotan SMART
- Pilih salah satu tab kriteria di bagian atas:
  1. `C1` — Rata-rata Tes IQ (default `40%`)
  2. `C2` — Penghasilan Orang Tua (default `30%`)
  3. `C3` — Relasi Keluarga (default `20%`)
  4. `C4` — Prestasi Anak (default `10%`)
- **Validasi Total Bobot:** Lencana di sebelah kanan akan berwarna hijau (**`Total Bobot: 100%`**) bila total bobot valid, dan berubah menjadi peringatan kuning jika total ≠ `100%`.
- **Ubah Bobot (`Wj`):** Masukkan angka persentase baru pada kartu *Pengaturan Bobot Kriteria*, lalu klik **Simpan Bobot**. Skor SMART semua siswa akan menyesuaikan otomatis.
- **Kelola Sub-Kriteria:**
  - Gunakan kartu *Tambah Sub-Kriteria Baru* untuk menambah rentang/kategori dan nilai konversi (`1–100`). Label kategori (*Sangat Tinggi*, *Tinggi*, *Cukup Tinggi*, *Sedang*, *Standar*) ditetapkan otomatis berdasarkan nilai.
  - Klik ikon pensil untuk mengubah sub-kriteria melalui dialog modal, atau ikon tempat sampah untuk menghapus (minimal harus tersisa 1 sub-kriteria per kriteria).

### 5. Detail Perhitungan Metode SMART
- Menampilkan banner rumus aktif: **`u(ai) = Σ (wj × ui(ai))`**.
- **Tabel 1 (Matriks Nilai Kriteria & Normalisasi Bobot):** Menampilkan nilai konversi mentah sub-kriteria untuk setiap siswa yang berkasnya lengkap beserta bobot normalisasi (`w`) di judul kolom.
- **Tabel 2 (Nilai Utility & Skor Akhir):** Menampilkan hasil perkalian utility per kriteria dan total skor akhir (diurutkan dari yang tertinggi, peringkat `#1` disorot).
- **Rincian Rumus per Siswa:** Klik baris mana saja pada *Tabel 2* untuk membuka rincian substitusi perhitungan langkah demi langkah.
- **Hitung Ulang Semua Data:** Klik tombol di banner atas untuk menjalankan sinkronisasi kalkulasi SMART terbaru ke seluruh calon siswa.

### 6. Hasil Perankingan & Penempatan Kelas
- **Filter Peringkat:** Gunakan tab *Semua Ranking*, *10 Besar*, *Kelas A*, *Kelas B*, *Kelas C*, atau *Kelas D* — atau klik langsung salah satu dari 4 kartu ambang batas kelas.
- **Ekspor Data:**
  - **Export Excel:** Mengunduh file `.csv` (dengan UTF-8 BOM agar terbaca rapi di Microsoft Excel) sesuai filter yang sedang aktif.
  - **Export PDF:** Membuka dialog cetak browser dengan tampilan laporan resmi khusus cetak (`@media print`).
- **Mode Portal Orang Tua:** Menyediakan kolom pencarian nama anak untuk melihat jadwal observasi (termasuk siswa yang masih menunggu berkas), skor akhir, kelas, dan status kelulusan.

---

## Aturan Penilaian Metode SMART

Rumus normalisasi bobot dan skor akhir:

```text
wj    = bobot_j / Σ(bobot)
u(ai) = Σ (wj × ui(ai))
```

Ambang batas penempatan kelas berdasarkan skor akhir:

| Rentang Skor SMART | Penempatan Kelas | Keterangan | Status |
| :---: | :---: | :--- | :---: |
| `90 – 100` | **Kelas A** | Skor SMART Unggulan | Diterima |
| `70 – 89` | **Kelas B** | Skor SMART Baik | Diterima |
| `60 – 69` | **Kelas C** | Skor SMART Cukup | Diterima |
| `50 – 59` | **Kelas D** | Skor SMART Reguler | Diterima |
| `< 50` | **Belum Memenuhi** | Di bawah ambang reguler | Cadangan |

---

## Instalasi & Menjalankan di Lokal

Pastikan **Node.js** (disarankan v20+) sudah terpasang.

```bash
# 1. Install dependensi
npm install

# 2. (Opsional) Salin template environment untuk konfigurasi lokal
cp .env.example .env

# 3. Jalankan server pengembangan (port 3000)
npm run dev
```

Skrip tambahan yang tersedia:

```bash
npm run lint     # Cek tipe TypeScript (tsc --noEmit)
npm run build    # Build produksi ke folder dist/
npm run preview  # Pratinjau hasil build produksi
```

Untuk pengembangan **lokal**, selain variabel database MySQL, cukup isi:
- `APP_URL=http://localhost:3000`
- `VITE_API_BASE_URL=/api` *(same-origin dengan Express server di port `3000`)*

---

## Persiapan Deploy ke Vercel & Aiven MySQL

1. **Impor Skema Database ke Aiven MySQL 8**
   - Jalankan file [`database/schema.sql`](./database/schema.sql) ke database `defaultdb` pada layanan MySQL Aiven Anda (via MySQL CLI, DBeaver, atau TablePlus).
   - Semua tabel (`users`, `criteria`, `sub_criteria`, `students`, `app_settings`, `notifications`) sudah dilengkapi `PRIMARY KEY` eksplisit agar sesuai kebijakan `sql_require_primary_key = ON` milik Aiven.

2. **Encode Sertifikat SSL Aiven (`ca.pem`)**
   Unduh `ca.pem` dari **Aiven Console → MySQL Service → Overview**, lalu ubah ke Base64 satu baris:
   ```bash
   # Linux
   base64 -w 0 ca.pem

   # macOS
   base64 -i ca.pem | tr -d '\n'

   # Windows PowerShell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("ca.pem"))
   ```

3. **Tambahkan Environment Variables di Vercel**
   Buka **Vercel → Project Settings → Environment Variables**, lalu isi sesuai template [`.env.example`](./.env.example):
   - `APP_URL` — URL domain produksi Vercel Anda
   - `DATABASE_URL` — *Service URI* penuh dari Aiven Console, wajib diawali `mysql://` atau `mysqls://` (contoh: `mysql://user:password@host:10003/defaultdb?ssl-mode=REQUIRED`). Jika URI lama diawali `//`, aplikasi menormalkannya otomatis; tetap perbaiki nilainya di environment. Alternatif: gunakan variabel terpisah `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`.
   - `MYSQL_SSL_MODE` — `REQUIRED`
   - `MYSQL_SSL_CA_BASE64` — hasil encode `ca.pem` satu baris
   - `MYSQL_CONNECTION_LIMIT` — disarankan `5` untuk fungsi *serverless*
   - `ADMIN_PASSCODE` *(opsional)* — jika kosong, gunakan alur **Aktivasi Akun Administrator Pertama** langsung di halaman login
   - `VITE_API_BASE_URL` — isi `/api` untuk rute *same-origin* ke fungsi serverless `/api/index.ts`

4. **Catatan Keamanan**
   - Jangan pernah mem-push file `.env` asli ke Git (`.env*` sudah diabaikan di `.gitignore`).
   - Jangan menambahkan awalan `VITE_` pada kredensial database atau `ADMIN_PASSCODE` agar tidak ikut ter-bundle ke browser.
   - Password pengguna di tabel `users` disimpan menggunakan *hash* `scrypt` per-pengguna dan token sesi ditangani di memori aplikasi.

> **Sinkronisasi Aktif (`v1.3.0`):** Seluruh perubahan pada *Data Calon Siswa*, *Verifikasi Berkas*, *Jadwal Observasi*, *Master Kriteria & Bobot*, *Hitung Ulang SMART*, dan *Notifikasi* otomatis dibaca dan disimpan ke **Aiven MySQL 8** melalui rute `/api/*`.

---

## Struktur Proyek

```text
├── .env.example                 # Template environment Vercel & Aiven MySQL (tanpa rahasia)
├── vercel.json                  # Konfigurasi build Vite, rewrite /api/* ke Serverless, & SPA fallback
├── server.ts                    # Server full-stack Express + Vite (lokal & produksi)
├── api/
│   └── index.ts                 # Entry point Vercel Serverless Function untuk /api/*
├── server/
│   ├── apiRouter.ts             # Endpoint REST /api/* (auth, state, criteria, students, smart)
│   ├── auth.ts                  # Hashing scrypt, token HMAC-SHA256, & middleware otorisasi
│   ├── db.ts                    # Pool koneksi mysql2/promise + dukungan SSL ca.pem Aiven
│   └── smartRepo.ts             # Query berparameter MySQL & transaksi kalkulasi SMART
├── database/
│   └── schema.sql               # Skema MySQL 8 (Aiven-ready) + data seed SMART awal
├── index.html                   # Entry point HTML, metadata SEO & Google Fonts
├── metadata.json                # Metadata aplikasi
├── package.json                 # Dependensi dan skrip npm
└── src/
    ├── App.tsx                  # Root router, MotionConfig, & layout persisten AppShell
    ├── index.css                # Tailwind CSS v4, token desain, gaya cetak PDF (@media print)
    ├── main.tsx                 # Mount React ke DOM
    ├── components/
    │   ├── AppShell.tsx         # Sidebar icon-rail 72px, drawer mobile, header, & transisi slide
    │   ├── Icon.tsx             # Pembungkus Material Symbols Outlined
    │   └── ToastStack.tsx       # Notifikasi toast non-blocking
    ├── context/
    │   └── SpkContext.tsx       # State global, arah navigasi, CRUD, & persistensi localStorage
    ├── data/
    │   └── initialData.ts       # Data awal kriteria C1–C4, 5 calon siswa contoh, & notifikasi
    ├── pages/
    │   ├── LoginPage.tsx        # Halaman masuk multi-role & pintasan Portal Orang Tua
    │   ├── DashboardPage.tsx    # Dashboard KPI, grafik batang, grafik donat, & insight
    │   ├── DataCalonSiswaPage.tsx # Input siswa, checklist berkas digital, & jadwal observasi
    │   ├── MasterKriteriaPage.tsx # Pengaturan bobot Wj & CRUD sub-kriteria
    │   ├── PerhitunganSmartPage.tsx # Matriks nilai mentah & tabel utility SMART
    │   └── HasilRankingPage.tsx # Leaderboard, filter kelas A–D, ekspor CSV/PDF, mode orang tua
    ├── types/
    │   └── spk.ts               # Definisi tipe TypeScript
    └── utils/
        └── smart.ts             # Fungsi normalisasi bobot, kalkulasi SMART, & ekspor CSV
```

---

## Riwayat Perubahan (Changelog)

Format penomoran mengikuti *Semantic Versioning* (`MAJOR.MINOR.PATCH`).

### `[1.3.1]` — 2026-12-11
**Diperbaiki**
- Menormalkan `DATABASE_URL` Aiven yang keliru diawali `//` menjadi URI `mysql://` sebelum diparsing, sehingga koneksi MySQL dan chatbot Dashboard tidak berhenti pada `ERR_INVALID_URL`. Menambahkan regression test untuk URI Aiven dan mendokumentasikan format URI yang benar.

### `[1.3.0]` — 2026-12-10
**Ditambahkan & Disinkronkan**
- Menambahkan backend API lengkap (`/api/*`) di `server/apiRouter.ts`, `server/db.ts`, `server/auth.ts`, dan `server/smartRepo.ts` berbasis `mysql2/promise` yang tersinkron langsung dengan skema **Aiven MySQL 8** (`users`, `criteria`, `sub_criteria`, `students`, `app_settings`, `notifications`).
- Menambahkan entry point *full-stack* `server.ts` (Express + Vite di port `3000`) serta fungsi *serverless* Vercel `api/index.ts` dan pemetaan `/api/(.*)` di `vercel.json`.
- Menambahkan alur **Aktivasi Akun Administrator Pertama** (`POST /api/auth/setup`), autentikasi *hashing* `scrypt` + token Bearer HMAC-SHA256 di memori aplikasi, pengelolaan akun **Staff Panitia PSB** khusus Admin (`POST /api/admin/staff`), tombol **Sinkronkan Database**, dan aksi **Hapus** calon siswa dengan konfirmasi dua langkah.
- Menjaga *fallback* otomatis ke `localStorage` ketika aplikasi dijalankan tanpa variabel MySQL, serta mendukung nilai `VITE_API_BASE_URL=/api`.

### `[1.2.1]` — 2026-12-07
**Diperbaiki**
- Memperbarui `devDependencies.esbuild` dari `^0.25.0` menjadi `^0.27.0` di `package.json` untuk mengatasi konflik `npm ERESOLVE` (*peerOptional dependency*) dengan `vite@8.4.x` saat proses build di Vercel sekaligus selaras dengan `tsx@4.21.0`.

### `[1.2.0]` — 2026-12-07
**Ditambahkan & Diperbarui**
- Menambahkan **animasi slide terarah** (*forward/backward*) pada setiap perpindahan menu di navbar/sidebar sesuai urutan rute (`Dashboard`, `Data Calon Siswa`, `Jadwal Observasi`, `Master Kriteria`, `Perhitungan SMART`, `Hasil Ranking`) serta transisi masuk/keluar halaman `Login`.
- Mengangkat `AppShell` menjadi layout persisten di `src/App.tsx` agar sidebar tetap diam dan indikator aktif hijau lime meluncur halus antar ikon menggunakan *shared layout spring* (`layoutId`).
- Menambahkan animasi slide pada *drawer* navigasi mobile dan judul header halaman.
- Menambahkan animasi geser indikator aktif pada tab kriteria (`Master Kriteria`), tab filter ranking (`Hasil Ranking`), dan *role switcher* (`Login`), plus slide terarah antar tabel sub-kriteria.
- Menambahkan `navDirection` berbasis `useRef` di `SpkContext` agar animasi keluar (*exit*) dan masuk (*enter*) selalu sinkron saat berpindah bolak-balik.
- Membungkus aplikasi dengan `<MotionConfig reducedMotion="user">` untuk menghormati preferensi aksesibilitas perangkat.

### `[1.1.0]` — 2026-12-07
**Ditambahkan**
- Memperbarui `.env.example` dengan template variabel lingkungan untuk deployment **Vercel** dan koneksi **Aiven MySQL** (termasuk `DATABASE_URL`, variabel diskret `MYSQL_*`, `MYSQL_SSL_MODE=REQUIRED`, `MYSQL_SSL_CA_BASE64`, dan `MYSQL_CONNECTION_LIMIT`) tanpa menyimpan rahasia dan tanpa awalan `VITE_` pada kredensial database.
- Menambahkan `vercel.json` untuk build Vite SPA (`dist`) dengan *fallback rewrite* yang tetap mempertahankan rute `/api/*`.
- Menambahkan `database/schema.sql` berisi skema relasional MySQL 8 kompatibel Aiven (`PRIMARY KEY` eksplisit di setiap tabel, *foreign key*, `CHECK` constraint, `utf8mb4`) lengkap dengan data *seed* awal kriteria, sub-kriteria, pengaturan kuota, dan 5 data calon siswa contoh.

### `[1.0.0]` — 2026-12-07
**Rilis Awal**
- Membangun aplikasi web **SPK-PSB SDN 78/IV Jambi** berbasis React 19, TypeScript, Vite 8, dan Tailwind CSS v4 dengan tema *dark obsidian* dan aksen *electric lime*.
- Mengimplementasikan 6 halaman utama lengkap: *Multi-Role Login*, *Main Dashboard*, *Master Kriteria & Pembobotan SMART*, *Input Data Calon Siswa (Berkas & Observasi)*, *Detail Perhitungan Metode SMART*, dan *Hasil Perankingan & Penempatan Kelas*.
- Membangun engine perhitungan SMART interaktif (`u(ai) = Σ (wj × ui(ai))`), rincian substitusi rumus per siswa, validasi total bobot `100%`, serta persistensi data otomatis di `localStorage` dengan opsi *Reset Data Awal*.
- Menambahkan fitur pencarian cepat & popover notifikasi di Dashboard, grafik batang & donat interaktif, mode baca khusus **Portal Orang Tua**, ekspor **Excel (`.csv` UTF-8 BOM)**, dan cetak/ekspor **PDF (`@media print`)**.
