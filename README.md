# SPK-PSB SD Luqman Al-Hakim Surabaya

**Versi:** `1.2.0`  
**Status Penyimpanan Saat Ini:** Browser `localStorage` *(template konfigurasi Vercel & skema Aiven MySQL 8 sudah tersedia)*  
**Tahun Ajaran Default:** `TA 2026/2027` (Kuota: `120 Siswa`)

Sistem Pendukung Keputusan (SPK) Penerimaan Siswa Baru berbasis metode **SMART (*Simple Multi-Attribute Rating Technique*)** untuk membantu panitia **SD Luqman Al-Hakim Surabaya** dalam mengelola verifikasi berkas digital, jadwal observasi, kalibrasi bobot kriteria, perhitungan nilai *utility*, hingga perankingan dan penempatan kelas (`Kelas A–D`) secara transparan dan terukur.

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
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`) dengan token tema gelap (*dark obsidian* `#0D100E` & aksen *electric lime* `#9FE823`)
- **Animasi:** Motion (`motion/react`) dengan dukungan otomatis `prefers-reduced-motion`
- **State & Navigasi:** React Context API, *hash routing*, dan persistensi `localStorage`
- **Tipografi & Ikon:** Plus Jakarta Sans, Inter, Spline Sans Mono, dan Material Symbols Outlined
- **Kesiapan Database & Hosting:** Skema MySQL 8 (kompatibel Aiven `sql_require_primary_key = ON`) dan konfigurasi `vercel.json`

---

## Panduan Pengguna (User Manual)

### 1. Halaman Masuk (*Multi-Role Login*)
- Pilih peran melalui *role switcher* di bagian atas formulir:
  - **Admin (`AD`)** — email default: `admin@luqmanalhakim.sch.id`
  - **Staff Panitia PSB (`SP`)** — email default: `panitia.psb@luqmanalhakim.sch.id`
- Kredensial demo sudah terisi otomatis pada mode pratinjau; klik ikon mata di kolom password untuk menampilkan/menyembunyikan kata sandi.
- Centang **Ingat Saya** untuk menyimpan sesi di browser, lalu klik **Masuk ke Sistem**.
- Klik **Lupa Password?** jika ingin membuka dialog permintaan reset kata sandi.
- Untuk wali murid, klik **Cek Jadwal & Hasil Seleksi (Portal Orang Tua)** agar langsung menuju halaman hasil seleksi dalam mode baca saja (*read-only*).

> **Tips:** Setelah masuk, klik lencana profil di pojok kanan atas (`Administrator` / `Staff Panitia PSB` / `Portal Orang Tua`) untuk mengganti peran dengan cepat, mereset data kembali ke kondisi awal (**Reset Data Awal**), atau keluar dari sistem (**Keluar Sistem**).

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
- `VITE_API_BASE_URL=` *(biarkan kosong jika frontend dan `/api` berjalan di origin yang sama)*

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
   - `DATABASE_URL` — *Service URI* penuh dari Aiven Console *(atau gunakan variabel terpisah `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`)*
   - `MYSQL_SSL_MODE` — `REQUIRED`
   - `MYSQL_SSL_CA_BASE64` — hasil encode `ca.pem` satu baris
   - `MYSQL_CONNECTION_LIMIT` — disarankan `5` untuk fungsi *serverless*
   - `VITE_API_BASE_URL` — biarkan kosong untuk *same-origin* `/api`

4. **Catatan Keamanan**
   - Jangan pernah mem-push file `.env` asli ke Git (`.env*` sudah diabaikan di `.gitignore`).
   - Jangan menambahkan awalan `VITE_` pada kredensial database agar tidak ikut ter-bundle ke browser.
   - Simpan password pengguna di tabel `users` hanya dalam bentuk *hash* (`scrypt`/`bcrypt`), bukan teks polos.

> **Catatan Integrasi:** Versi `1.2.0` menjalankan frontend dengan penyimpanan `localStorage` agar dapat langsung dioperasikan. Untuk membaca dan menulis langsung ke Aiven MySQL di produksi, tambahkan endpoint backend `/api/*` berbasis `mysql2` dengan query berparameter dan autentikasi sisi server.

---

## Struktur Proyek

```text
├── .env.example                 # Template environment Vercel & Aiven MySQL (tanpa rahasia)
├── vercel.json                  # Konfigurasi build Vite & SPA rewrite (mengecualikan /api/*)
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
- Membangun aplikasi web **SPK-PSB SD Luqman Al-Hakim Surabaya** berbasis React 19, TypeScript, Vite 8, dan Tailwind CSS v4 dengan tema *dark obsidian* dan aksen *electric lime*.
- Mengimplementasikan 6 halaman utama lengkap: *Multi-Role Login*, *Main Dashboard*, *Master Kriteria & Pembobotan SMART*, *Input Data Calon Siswa (Berkas & Observasi)*, *Detail Perhitungan Metode SMART*, dan *Hasil Perankingan & Penempatan Kelas*.
- Membangun engine perhitungan SMART interaktif (`u(ai) = Σ (wj × ui(ai))`), rincian substitusi rumus per siswa, validasi total bobot `100%`, serta persistensi data otomatis di `localStorage` dengan opsi *Reset Data Awal*.
- Menambahkan fitur pencarian cepat & popover notifikasi di Dashboard, grafik batang & donat interaktif, mode baca khusus **Portal Orang Tua**, ekspor **Excel (`.csv` UTF-8 BOM)**, dan cetak/ekspor **PDF (`@media print`)**.
