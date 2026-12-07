import type { AppNotification, Criterion, StudentRecord } from '../types/spk';

export const SCHOOL_NAME = 'SD Luqman Al-Hakim Surabaya';
export const ACADEMIC_YEAR = 'TA 2026/2027';
export const ACADEMIC_YEAR_SHORT = 'TA 26/27';
export const TOTAL_QUOTA = 120;

/**
 * Hero image exported directly from design/1._Multi-Role_Login_Page.html
 */
export const LOGIN_HERO_IMAGE =
  'https://lh3.googleusercontent.com/aida/ALJJyrAAtiZRT7k-BcfSMAhf_86VN6sH6dUGWSdpbPPM6R1xjjngDUodXR5yf3FJLNBdchEV48YO8ssnyPRkMQBDhDO1SD9hKc6vxKIpfWny756ipNluTa-xlbdfrFhPZfjI5Eex56mRKsCffQK1ZCdtigVHBgMtHFW1k-5qKAxHymMcWsWjMfK66s8RwIwk6xxe2miIpYE0BFhurvSpP_S9pTUTogHn8lpLVB3GF-Qfgb5nwl_tRdgN9Zz9xIuG4uY';

/**
 * Historical batch offset representing the remaining archived cohort records outside
 * the 5 featured sample rows so Dashboard KPIs faithfully match the Stitch export
 * (108/120 total, 96 observed, 12 pending; distribution 19 A / 43 B / 24 C / 10 D)
 * while reacting live as the user edits, verifies, adds, or deletes students.
 */
export const BASELINE_COHORT_OFFSET = {
  // 5 initial records (4 observed: 0 A, 2 B, 1 C, 1 D; 1 pending)
  kelasA: 19,
  kelasB: 41,
  kelasC: 23,
  kelasD: 9,
  pending: 11,
};

export const INITIAL_CRITERIA: Criterion[] = [
  {
    key: 'c1',
    code: 'C1',
    order: 1,
    name: 'Rata-rata Tes IQ',
    shortName: 'Tes IQ',
    rangeColumnLabel: 'Rentang Nilai Tes IQ',
    inputLabel: 'Rentang Tes IQ',
    inputPlaceholder: 'Contoh: 90 - 99',
    weight: 40,
    accentTone: 'primary',
    subCriteria: [
      { id: 'c1-100', label: '>= 140', shortLabel: '>= 140', score: 100, category: 'Sangat Tinggi', tone: 'success' },
      { id: 'c1-80', label: '130 - 139', shortLabel: '130-139', score: 80, category: 'Tinggi', tone: 'secondary' },
      { id: 'c1-60', label: '120 - 129', shortLabel: '120-129', score: 60, category: 'Cukup Tinggi', tone: 'secondary' },
      { id: 'c1-40', label: '110 - 119', shortLabel: '110-119', score: 40, category: 'Sedang', tone: 'tertiary' },
      { id: 'c1-20', label: '100 - 109', shortLabel: '100-109', score: 20, category: 'Standar', tone: 'neutral' },
    ],
  },
  {
    key: 'c2',
    code: 'C2',
    order: 2,
    name: 'Penghasilan Orang Tua',
    shortName: 'Penghasilan',
    rangeColumnLabel: 'Rentang Penghasilan Orang Tua',
    inputLabel: 'Rentang Penghasilan',
    inputPlaceholder: 'Contoh: < Rp 1.000.000',
    weight: 30,
    accentTone: 'secondary',
    subCriteria: [
      {
        id: 'c2-100',
        label: '>= Rp 4.000.000',
        shortLabel: '>= Rp 4.000.000',
        score: 100,
        category: 'Sangat Tinggi',
        tone: 'success',
      },
      {
        id: 'c2-80',
        label: 'Rp 3.000.000 - 3.999.999',
        shortLabel: 'Rp 3.0-3.9 Jt',
        score: 80,
        category: 'Tinggi',
        tone: 'secondary',
      },
      {
        id: 'c2-60',
        label: 'Rp 2.000.000 - 2.999.999',
        shortLabel: 'Rp 2.0-2.9 Jt',
        score: 60,
        category: 'Cukup Tinggi',
        tone: 'secondary',
      },
      {
        id: 'c2-40',
        label: 'Rp 1.000.000 - 1.999.999',
        shortLabel: 'Rp 1.0-1.9 Jt',
        score: 40,
        category: 'Sedang',
        tone: 'tertiary',
      },
    ],
  },
  {
    key: 'c3',
    code: 'C3',
    order: 3,
    name: 'Relasi Keluarga',
    shortName: 'Relasi',
    rangeColumnLabel: 'Kategori Relasi Keluarga',
    inputLabel: 'Kategori Relasi',
    inputPlaceholder: 'Contoh: Keluarga Guru / Yayasan',
    weight: 20,
    accentTone: 'tertiary',
    subCriteria: [
      {
        id: 'c3-100',
        label: 'Saudara Kandung / Alumni',
        shortLabel: 'Saudara / Alumni',
        score: 100,
        category: 'Sangat Tinggi',
        tone: 'success',
      },
      {
        id: 'c3-50',
        label: 'Tidak Ada',
        shortLabel: 'Tidak Ada',
        score: 50,
        category: 'Sedang',
        tone: 'tertiary',
      },
    ],
  },
  {
    key: 'c4',
    code: 'C4',
    order: 4,
    name: 'Prestasi Anak',
    shortName: 'Prestasi',
    rangeColumnLabel: 'Tingkat Prestasi Anak',
    inputLabel: 'Tingkat Prestasi',
    inputPlaceholder: 'Contoh: Internasional',
    weight: 10,
    accentTone: 'success',
    subCriteria: [
      { id: 'c4-100', label: 'Nasional', shortLabel: 'Nasional', score: 100, category: 'Sangat Tinggi', tone: 'success' },
      { id: 'c4-60', label: 'Provinsi / Kota', shortLabel: 'Provinsi / Kota', score: 60, category: 'Cukup Tinggi', tone: 'secondary' },
      {
        id: 'c4-40',
        label: 'Tingkat TK / Partisipasi',
        shortLabel: 'Tingkat TK',
        score: 40,
        category: 'Sedang',
        tone: 'tertiary',
      },
      { id: 'c4-20', label: 'Belum Ada', shortLabel: 'Belum Ada', score: 20, category: 'Standar', tone: 'neutral' },
    ],
  },
];

export const INITIAL_STUDENTS: StudentRecord[] = [
  {
    id: 'siswa-1',
    name: 'Calon Siswa 1',
    schedule: '2026-03-13T08:30',
    documents: {
      biodata: true,
      aktaKelahiran: true,
      kartuKeluarga: true,
      suratLulusTk: true,
    },
    scores: {
      c1: 'c1-40',
      c2: 'c2-80',
      c3: 'c3-100',
      c4: 'c4-40',
    },
    observed: true,
    presetUtilities: { c1: 16.0, c2: 24.0, c3: 20.0, c4: 4.0, total: 64.0 },
  },
  {
    id: 'siswa-2',
    name: 'Calon Siswa 2',
    schedule: '2026-03-14T09:00',
    documents: {
      biodata: true,
      aktaKelahiran: true,
      kartuKeluarga: true,
      suratLulusTk: true,
    },
    scores: {
      c1: 'c1-100',
      c2: 'c2-100',
      c3: 'c3-50',
      c4: 'c4-100',
    },
    observed: true,
    presetUtilities: { c1: 40.0, c2: 30.0, c3: 5.0, c4: 10.0, total: 85.0 },
  },
  {
    id: 'siswa-3',
    name: 'Calon Siswa 3',
    schedule: '2026-03-14T10:00',
    documents: {
      biodata: true,
      aktaKelahiran: true,
      kartuKeluarga: true,
      suratLulusTk: true,
    },
    scores: {
      c1: 'c1-100',
      c2: 'c2-100',
      c3: 'c3-50',
      c4: 'c4-60',
    },
    observed: true,
    presetUtilities: { c1: 32.0, c2: 30.0, c3: 5.0, c4: 3.6, total: 70.6 },
  },
  {
    id: 'siswa-4',
    name: 'Calon Siswa 4',
    schedule: '2026-03-15T09:30',
    documents: {
      biodata: true,
      aktaKelahiran: true,
      kartuKeluarga: true,
      suratLulusTk: true,
    },
    scores: {
      c1: 'c1-20',
      c2: 'c2-100',
      c3: 'c3-50',
      c4: 'c4-100',
    },
    observed: true,
    presetUtilities: { c1: 1.6, c2: 30.0, c3: 5.0, c4: 4.0, total: 58.0 },
  },
  {
    id: 'siswa-5',
    name: 'Calon Siswa 5',
    schedule: '2026-03-16T10:30',
    documents: {
      biodata: true,
      aktaKelahiran: true,
      kartuKeluarga: false,
      suratLulusTk: false,
    },
    scores: {
      c1: 'c1-60',
      c2: 'c2-80',
      c3: 'c3-50',
      c4: 'c4-40',
    },
    observed: false,
  },
];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    title: '12 berkas calon siswa menunggu verifikasi',
    detail: 'Calon Siswa 5 belum melengkapi Kartu Keluarga & Surat Lulus TK.',
    time: '10 menit lalu',
    read: false,
    route: 'students',
  },
  {
    id: 'notif-2',
    title: 'Kalibrasi bobot SMART valid (100%)',
    detail: 'C1 40%, C2 30%, C3 20%, dan C4 10% siap digunakan untuk ranking.',
    time: '1 jam lalu',
    read: false,
    route: 'criteria',
  },
  {
    id: 'notif-3',
    title: 'Jadwal observasi gelombang berikutnya',
    detail: 'Sesi observasi 14–16 Maret 2026 di Gedung SD Luqman Al-Hakim.',
    time: 'Hari ini, 07:30',
    read: true,
    route: 'schedule',
  },
];
