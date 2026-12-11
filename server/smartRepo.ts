import type mysql from 'mysql2/promise';
import type { RowDataPacket } from 'mysql2/promise';
import {
  ACADEMIC_YEAR,
  INITIAL_NOTIFICATIONS,
  SCHOOL_NAME,
  TOTAL_QUOTA,
} from '../src/data/initialData';
import type {
  AppNotification,
  CohortStats,
  ComputedStudent,
  Criterion,
  CriterionKey,
  DocumentChecklist,
  PresetUtilities,
  PublicLookupEntry,
  RouteId,
  StudentRecord,
  SubCriterion,
} from '../src/types/spk';
import {
  computeAllStudents,
  computeCohortStats,
  getCategoryForScore,
  getClassGroupForScore,
  getNormalizedWeights,
  isDocumentsComplete,
  round1,
} from '../src/utils/smart';

declare global {
  var __spkStudentScoresEnsured: boolean | undefined;
}

interface CriterionRow extends RowDataPacket {
  id: CriterionKey;
  code: string;
  sort_order: number;
  name: string;
  short_name: string;
  range_column_label: string;
  input_label: string;
  input_placeholder: string;
  weight: string | number;
  accent_tone: 'primary' | 'secondary' | 'tertiary' | 'success';
}

interface SubCriterionRow extends RowDataPacket {
  id: string;
  criterion_id: CriterionKey;
  label: string;
  short_label: string;
  score: number;
  category: string;
  tone: SubCriterion['tone'];
}

interface StudentRow extends RowDataPacket {
  id: string;
  full_name: string;
  observation_schedule: Date | string;
  doc_biodata: number;
  doc_akta_kelahiran: number;
  doc_kartu_keluarga: number;
  doc_surat_lulus_tk: number;
  observed: number;
  c1_sub_id: string | null;
  c2_sub_id: string | null;
  c3_sub_id: string | null;
  c4_sub_id: string | null;
  smart_score: string | number | null;
  class_group: string;
  admission_status: string;
  academic_year: string;
}

interface StudentScoreRow extends RowDataPacket {
  student_id: string;
  criterion_id: string;
  sub_criterion_id: string;
}

interface SettingRow extends RowDataPacket {
  setting_key: string;
  setting_value: string;
}

interface NotificationRow extends RowDataPacket {
  id: string;
  title: string;
  detail: string;
  target_route: string;
  is_read: number;
  created_at: Date | string;
}

export interface UserRow extends RowDataPacket {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  initials: string;
  role: 'admin' | 'staff';
}

export interface SyncedSnapshot {
  criteria: Criterion[];
  students: StudentRecord[];
  notifications: AppNotification[];
  settings: {
    schoolName: string;
    academicYear: string;
    totalQuota: number;
  };
  syncedAt: string;
}

const SEEDED_PRESETS: Record<string, PresetUtilities> = {
  'siswa-1': { c1: 16.0, c2: 24.0, c3: 20.0, c4: 4.0, total: 64.0 },
  'siswa-2': { c1: 40.0, c2: 30.0, c3: 5.0, c4: 10.0, total: 85.0 },
  'siswa-3': { c1: 32.0, c2: 30.0, c3: 5.0, c4: 3.6, total: 70.6 },
  'siswa-4': { c1: 1.6, c2: 30.0, c3: 5.0, c4: 4.0, total: 58.0 },
};

const ACCENT_TONES: Array<Criterion['accentTone']> = ['primary', 'secondary', 'tertiary', 'success'];

async function ensureStudentScoresTable(pool: mysql.Pool): Promise<void> {
  if (globalThis.__spkStudentScoresEnsured) return;

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS student_scores (
      student_id VARCHAR(64) NOT NULL,
      criterion_id VARCHAR(16) NOT NULL,
      sub_criterion_id VARCHAR(64) NOT NULL,
      PRIMARY KEY (student_id, criterion_id),
      KEY idx_student_scores_sub (sub_criterion_id),
      CONSTRAINT fk_student_scores_student
        FOREIGN KEY (student_id) REFERENCES students (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT fk_student_scores_criterion
        FOREIGN KEY (criterion_id) REFERENCES criteria (id)
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT fk_student_scores_sub
        FOREIGN KEY (sub_criterion_id) REFERENCES sub_criteria (id)
        ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Backfill legacy c1_sub_id..c4_sub_id into student_scores safely if not yet present
  const [studentRows] = await pool.execute<StudentRow[]>(
    'SELECT id, c1_sub_id, c2_sub_id, c3_sub_id, c4_sub_id FROM students'
  );
  for (const row of studentRows) {
    const legacyPairs: Array<[string, string | null]> = [
      ['c1', row.c1_sub_id],
      ['c2', row.c2_sub_id],
      ['c3', row.c3_sub_id],
      ['c4', row.c4_sub_id],
    ];
    for (const [critId, subId] of legacyPairs) {
      if (subId) {
        await pool.execute(
          'INSERT IGNORE INTO student_scores (student_id, criterion_id, sub_criterion_id) VALUES (?, ?, ?)',
          [row.id, critId, subId]
        );
      }
    }
  }

  await pool.execute(
    "UPDATE app_settings SET setting_value = ? WHERE setting_key = 'school_name' AND setting_value LIKE '%Luqman%'",
    [SCHOOL_NAME]
  );
  await pool.execute(
    "UPDATE notifications SET detail = ? WHERE id = 'notif-3' AND detail LIKE '%Luqman%'",
    [`Sesi observasi 14–16 Maret 2026 di Gedung ${SCHOOL_NAME}.`]
  );

  globalThis.__spkStudentScoresEnsured = true;
}

function formatDbDatetimeToLocalInput(value: Date | string): string {
  if (value instanceof Date) {
    const yyyy = value.getFullYear();
    const mm = String(value.getMonth() + 1).padStart(2, '0');
    const dd = String(value.getDate()).padStart(2, '0');
    const hh = String(value.getHours()).padStart(2, '0');
    const min = String(value.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  }
  const str = String(value).trim();
  if (str.includes('T')) {
    return str.slice(0, 16);
  }
  return str.replace(' ', 'T').slice(0, 16);
}

export function formatLocalInputToDbDatetime(value: string): string {
  const cleaned = value.trim().replace('T', ' ');
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(cleaned)) {
    return `${cleaned}:00`;
  }
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(cleaned)) {
    return cleaned;
  }
  return '2026-03-17 09:00:00';
}

function formatRelativeOrDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Baru saja';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function queryCriteria(conn: mysql.Pool | mysql.PoolConnection): Promise<Criterion[]> {
  const [critRows] = await conn.execute<CriterionRow[]>(
    'SELECT id, code, sort_order, name, short_name, range_column_label, input_label, input_placeholder, weight, accent_tone FROM criteria ORDER BY sort_order ASC, id ASC'
  );
  const [subRows] = await conn.execute<SubCriterionRow[]>(
    'SELECT id, criterion_id, label, short_label, score, category, tone FROM sub_criteria ORDER BY score DESC, id ASC'
  );

  const subByCrit = new Map<CriterionKey, SubCriterion[]>();
  for (const row of subRows) {
    const list = subByCrit.get(row.criterion_id) ?? [];
    list.push({
      id: row.id,
      label: row.label,
      shortLabel: row.short_label,
      score: Number(row.score),
      category: row.category,
      tone: row.tone,
    });
    subByCrit.set(row.criterion_id, list);
  }

  return critRows.map((c) => ({
    key: c.id,
    code: c.code,
    order: Number(c.sort_order),
    name: c.name,
    shortName: c.short_name,
    rangeColumnLabel: c.range_column_label,
    inputLabel: c.input_label,
    inputPlaceholder: c.input_placeholder,
    weight: Number(c.weight),
    accentTone: c.accent_tone,
    subCriteria: subByCrit.get(c.id) ?? [],
  }));
}

function buildStudentScoreMap(
  criteria: Criterion[],
  studentRows: StudentRow[],
  scoreRows: StudentScoreRow[]
): Map<string, Record<string, string>> {
  const byStudent = new Map<string, Record<string, string>>();
  for (const s of scoreRows) {
    const map = byStudent.get(s.student_id) ?? {};
    map[s.criterion_id] = s.sub_criterion_id;
    byStudent.set(s.student_id, map);
  }

  const result = new Map<string, Record<string, string>>();
  for (const row of studentRows) {
    const stored = byStudent.get(row.id) ?? {};
    const legacy: Record<string, string | null> = {
      c1: row.c1_sub_id,
      c2: row.c2_sub_id,
      c3: row.c3_sub_id,
      c4: row.c4_sub_id,
    };

    const resolved: Record<string, string> = {};
    for (const c of criteria) {
      const candidate = stored[c.key] ?? legacy[c.key];
      const valid = candidate && c.subCriteria.some((sub) => sub.id === candidate);
      resolved[c.key] = valid ? candidate : c.subCriteria[0]?.id ?? '';
    }
    result.set(row.id, resolved);
  }
  return result;
}

export async function fetchFullState(pool: mysql.Pool): Promise<SyncedSnapshot> {
  await ensureStudentScoresTable(pool);

  const criteria = await queryCriteria(pool);

  const [studentRows] = await pool.execute<StudentRow[]>(
    'SELECT id, full_name, observation_schedule, doc_biodata, doc_akta_kelahiran, doc_kartu_keluarga, doc_surat_lulus_tk, observed, c1_sub_id, c2_sub_id, c3_sub_id, c4_sub_id, smart_score, class_group, admission_status, academic_year FROM students ORDER BY id ASC'
  );

  const [scoreRows] = await pool.execute<StudentScoreRow[]>(
    'SELECT student_id, criterion_id, sub_criterion_id FROM student_scores'
  );

  const [settingRows] = await pool.execute<SettingRow[]>(
    'SELECT setting_key, setting_value FROM app_settings'
  );

  const settingsMap = new Map(settingRows.map((s) => [s.setting_key, s.setting_value]));
  const rawSchoolName = settingsMap.get('school_name');
  const schoolName =
    rawSchoolName && !rawSchoolName.toLowerCase().includes('luqman')
      ? rawSchoolName
      : SCHOOL_NAME;
  const academicYear = settingsMap.get('academic_year') ?? ACADEMIC_YEAR;
  const totalQuota = Number(settingsMap.get('total_quota')) || TOTAL_QUOTA;

  let [notifRows] = await pool.execute<NotificationRow[]>(
    'SELECT id, title, detail, target_route, is_read, created_at FROM notifications ORDER BY created_at DESC LIMIT 20'
  );

  if (notifRows.length === 0) {
    for (const n of INITIAL_NOTIFICATIONS) {
      await pool.execute(
        'INSERT IGNORE INTO notifications (id, title, detail, target_route, is_read) VALUES (?, ?, ?, ?, ?)',
        [n.id, n.title, n.detail, n.route, n.read ? 1 : 0]
      );
    }
    const [seeded] = await pool.execute<NotificationRow[]>(
      'SELECT id, title, detail, target_route, is_read, created_at FROM notifications ORDER BY created_at DESC LIMIT 20'
    );
    notifRows = seeded;
  }

  const criteriaWeightsMatchDefault =
    criteria.length === 4 &&
    criteria[0].key === 'c1' &&
    criteria[1].key === 'c2' &&
    criteria[2].key === 'c3' &&
    criteria[3].key === 'c4' &&
    criteria[0].weight === 40 &&
    criteria[1].weight === 30 &&
    criteria[2].weight === 20 &&
    criteria[3].weight === 10;

  const studentScoresMap = buildStudentScoreMap(criteria, studentRows, scoreRows);

  const students: StudentRecord[] = studentRows.map((row) => {
    const documents: DocumentChecklist = {
      biodata: Boolean(row.doc_biodata),
      aktaKelahiran: Boolean(row.doc_akta_kelahiran),
      kartuKeluarga: Boolean(row.doc_kartu_keluarga),
      suratLulusTk: Boolean(row.doc_surat_lulus_tk),
    };

    const dbScore = row.smart_score !== null ? Number(row.smart_score) : null;
    const preset = SEEDED_PRESETS[row.id];
    const shouldAttachPreset =
      criteriaWeightsMatchDefault &&
      Boolean(preset) &&
      dbScore !== null &&
      Math.abs(dbScore - preset.total) < 0.05;

    return {
      id: row.id,
      name: row.full_name,
      schedule: formatDbDatetimeToLocalInput(row.observation_schedule),
      documents,
      scores: studentScoresMap.get(row.id) ?? {},
      observed: Boolean(row.observed) && isDocumentsComplete(documents),
      ...(shouldAttachPreset ? { presetUtilities: preset } : {}),
    };
  });

  const validNotifRoutes: RouteId[] = [
    'dashboard',
    'students',
    'criteria',
    'smart',
    'ranking',
  ];

  const pendingStudents = students.filter((s) => !s.observed);
  const totalCriteriaWeight =
    Math.round(criteria.reduce((sum, c) => sum + c.weight, 0) * 10) / 10;

  const notifications: AppNotification[] = notifRows.map((n) => {
    const matchedInitial = INITIAL_NOTIFICATIONS.find((item) => item.id === n.id);
    const normalizedRoute = n.target_route === 'schedule' ? 'students' : n.target_route;
    const route = validNotifRoutes.includes(normalizedRoute as RouteId)
      ? (normalizedRoute as RouteId)
      : 'dashboard';

    let title = n.title;
    let detail = n.detail;

    if (n.id === 'notif-1') {
      title =
        pendingStudents.length > 0
          ? `${pendingStudents.length} berkas calon siswa menunggu verifikasi`
          : 'Semua berkas calon siswa sudah lengkap';
      detail =
        pendingStudents.length > 0
          ? `${pendingStudents
              .slice(0, 3)
              .map((s) => s.name)
              .join(', ')}${pendingStudents.length > 3 ? ` (+${pendingStudents.length - 3} lainnya)` : ''} belum melengkapi seluruh berkas wajib.`
          : `${students.length} calon siswa siap dihitung dan diranking menggunakan metode SMART.`;
    } else if (n.id === 'notif-2') {
      title =
        totalCriteriaWeight === 100
          ? 'Kalibrasi bobot SMART valid (100%)'
          : `Kalibrasi bobot SMART saat ini ${totalCriteriaWeight}%`;
      detail =
        criteria.map((c) => `${c.code} ${c.weight}%`).join(', ') +
        ' aktif untuk perhitungan ranking.';
    }

    return {
      id: n.id,
      title,
      detail,
      time: matchedInitial?.time ?? formatRelativeOrDate(n.created_at),
      read: Boolean(n.is_read),
      route,
    };
  });

  return {
    criteria,
    students,
    notifications,
    settings: {
      schoolName,
      academicYear,
      totalQuota,
    },
    syncedAt: new Date().toISOString(),
  };
}

export interface PublicLookupSnapshot {
  publicEntries: PublicLookupEntry[];
  settings: SyncedSnapshot['settings'];
  syncedAt: string;
}

export async function fetchPublicLookupState(pool: mysql.Pool): Promise<PublicLookupSnapshot> {
  const snapshot = await fetchFullState(pool);
  const computed = computeAllStudents(snapshot.students, snapshot.criteria);
  const publicEntries: PublicLookupEntry[] = computed.map((row) => ({
    id: row.student.id,
    name: row.student.name,
    classGroup: row.classGroup,
  }));

  return {
    publicEntries,
    settings: snapshot.settings,
    syncedAt: snapshot.syncedAt,
  };
}

export interface ReadOnlyPsbSnapshot {
  criteria: Criterion[];
  computed: ComputedStudent[];
  cohortStats: CohortStats;
  settings: SyncedSnapshot['settings'];
}

/**
 * Strictly read-only MySQL snapshot used by the Dashboard AI assistant.
 * Runs inside an explicit MySQL READ ONLY transaction and never queries `users` or performs writes.
 */
export async function fetchReadOnlyPsbState(pool: mysql.Pool): Promise<ReadOnlyPsbSnapshot> {
  const conn = await pool.getConnection();
  try {
    await conn.query('SET TRANSACTION READ ONLY');
    await conn.beginTransaction();

    const criteria = await queryCriteria(conn);
    const [studentRows] = await conn.execute<StudentRow[]>(
      'SELECT id, full_name, observation_schedule, doc_biodata, doc_akta_kelahiran, doc_kartu_keluarga, doc_surat_lulus_tk, observed, c1_sub_id, c2_sub_id, c3_sub_id, c4_sub_id, smart_score, class_group, admission_status, academic_year FROM students ORDER BY id ASC'
    );

    let scoreRows: StudentScoreRow[] = [];
    try {
      const [rows] = await conn.execute<StudentScoreRow[]>(
        'SELECT student_id, criterion_id, sub_criterion_id FROM student_scores'
      );
      scoreRows = rows;
    } catch {
      scoreRows = [];
    }

    const [settingRows] = await conn.execute<SettingRow[]>(
      'SELECT setting_key, setting_value FROM app_settings'
    );
    await conn.commit();

    const settingsMap = new Map(settingRows.map((s) => [s.setting_key, s.setting_value]));
    const rawSchoolName = settingsMap.get('school_name');
    const schoolName =
      rawSchoolName && !rawSchoolName.toLowerCase().includes('luqman')
        ? rawSchoolName
        : SCHOOL_NAME;
    const academicYear = settingsMap.get('academic_year') ?? ACADEMIC_YEAR;
    const totalQuota = Number(settingsMap.get('total_quota')) || TOTAL_QUOTA;

    const criteriaWeightsMatchDefault =
      criteria.length === 4 &&
      criteria[0].key === 'c1' &&
      criteria[1].key === 'c2' &&
      criteria[2].key === 'c3' &&
      criteria[3].key === 'c4' &&
      criteria[0].weight === 40 &&
      criteria[1].weight === 30 &&
      criteria[2].weight === 20 &&
      criteria[3].weight === 10;

    const studentScoresMap = buildStudentScoreMap(criteria, studentRows, scoreRows);

    const students: StudentRecord[] = studentRows.map((row) => {
      const documents: DocumentChecklist = {
        biodata: Boolean(row.doc_biodata),
        aktaKelahiran: Boolean(row.doc_akta_kelahiran),
        kartuKeluarga: Boolean(row.doc_kartu_keluarga),
        suratLulusTk: Boolean(row.doc_surat_lulus_tk),
      };

      const dbScore = row.smart_score !== null ? Number(row.smart_score) : null;
      const preset = SEEDED_PRESETS[row.id];
      const shouldAttachPreset =
        criteriaWeightsMatchDefault &&
        Boolean(preset) &&
        dbScore !== null &&
        Math.abs(dbScore - preset.total) < 0.05;

      return {
        id: row.id,
        name: row.full_name,
        schedule: formatDbDatetimeToLocalInput(row.observation_schedule),
        documents,
        scores: studentScoresMap.get(row.id) ?? {},
        observed: Boolean(row.observed) && isDocumentsComplete(documents),
        ...(shouldAttachPreset ? { presetUtilities: preset } : {}),
      };
    });

    const computed = computeAllStudents(students, criteria);
    const cohortStats = computeCohortStats(computed, totalQuota);

    return {
      criteria,
      computed,
      cohortStats,
      settings: {
        schoolName,
        academicYear,
        totalQuota,
      },
    };
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback failure
    }
    throw err;
  } finally {
    conn.release();
  }
}

function computeSmartOutcome(
  criteria: Criterion[],
  observed: boolean,
  scores: Record<CriterionKey, string>
): {
  smartScore: number | null;
  classGroup: string;
  admissionStatus: 'Diterima' | 'Cadangan' | 'Proses';
} {
  if (!observed) {
    return {
      smartScore: null,
      classGroup: 'Proses',
      admissionStatus: 'Proses',
    };
  }

  const weights = getNormalizedWeights(criteria);
  let total = 0;

  for (const c of criteria) {
    const matched = c.subCriteria.find((s) => s.id === scores[c.key]) ?? c.subCriteria[0];
    const rawScore = matched ? matched.score : 0;
    total += (weights[c.key] ?? 0) * rawScore;
  }

  const rounded = round1(total);
  const classGroup = getClassGroupForScore(rounded);
  const admissionStatus = rounded >= 50 ? 'Diterima' : 'Cadangan';

  return {
    smartScore: rounded,
    classGroup,
    admissionStatus,
  };
}

export async function recalculateStudentsInTx(
  conn: mysql.PoolConnection
): Promise<void> {
  const criteria = await queryCriteria(conn);
  const [rows] = await conn.execute<StudentRow[]>(
    'SELECT id, doc_biodata, doc_akta_kelahiran, doc_kartu_keluarga, doc_surat_lulus_tk, observed, c1_sub_id, c2_sub_id, c3_sub_id, c4_sub_id FROM students'
  );
  const [scoreRows] = await conn.execute<StudentScoreRow[]>(
    'SELECT student_id, criterion_id, sub_criterion_id FROM student_scores'
  );
  const scoreMap = buildStudentScoreMap(criteria, rows, scoreRows);

  for (const row of rows) {
    const completeDocs =
      Boolean(row.doc_biodata) &&
      Boolean(row.doc_akta_kelahiran) &&
      Boolean(row.doc_kartu_keluarga) &&
      Boolean(row.doc_surat_lulus_tk);
    const observed = Boolean(row.observed) && completeDocs;
    const studentScores = scoreMap.get(row.id) ?? {};

    const { smartScore, classGroup, admissionStatus } = computeSmartOutcome(
      criteria,
      observed,
      studentScores
    );

    await conn.execute(
      'UPDATE students SET observed = ?, smart_score = ?, class_group = ?, admission_status = ? WHERE id = ?',
      [observed ? 1 : 0, smartScore, classGroup, admissionStatus, row.id]
    );
  }
}

export async function addCriterionInDb(
  pool: mysql.Pool,
  payload: {
    name: string;
    shortName?: string;
    weight: number;
    inputLabel?: string;
    defaultSubLabel?: string;
    defaultSubScore?: number;
  }
): Promise<{ criterion: Criterion; snapshot: SyncedSnapshot }> {
  await ensureStudentScoresTable(pool);
  const conn = await pool.getConnection();
  let createdKey = '';
  let createdCriterion!: Criterion;

  try {
    await conn.beginTransaction();
    const existing = await queryCriteria(conn);

    // Find next unused numeric index (e.g. 5 for C5 / c5)
    let nextNum = existing.length + 1;
    const existingIds = new Set(existing.map((c) => c.key.toLowerCase()));
    const existingCodes = new Set(existing.map((c) => c.code.toUpperCase()));
    while (existingIds.has(`c${nextNum}`) || existingCodes.has(`C${nextNum}`)) {
      nextNum += 1;
    }

    const id = `c${nextNum}`;
    const code = `C${nextNum}`;
    createdKey = id;
    const maxOrder = existing.reduce((max, c) => Math.max(max, c.order), 0);
    const sortOrder = maxOrder + 1;
    const cleanName = payload.name.trim();
    const cleanShort = (payload.shortName?.trim() || cleanName).slice(0, 60);
    const cleanInputLabel = (payload.inputLabel?.trim() || `Nilai ${cleanShort}`).slice(0, 120);
    const rangeColumnLabel = `Rentang / Kategori ${cleanShort}`.slice(0, 120);
    const inputPlaceholder = `Contoh: Kategori ${cleanShort}`.slice(0, 120);
    const accentTone = ACCENT_TONES[(sortOrder - 1) % ACCENT_TONES.length];
    const weight = Math.max(0, Math.min(100, Math.round(payload.weight * 10) / 10));

    await conn.execute(
      `INSERT INTO criteria (
        id, code, sort_order, name, short_name, range_column_label, input_label, input_placeholder, weight, accent_tone
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        code,
        sortOrder,
        cleanName,
        cleanShort,
        rangeColumnLabel,
        cleanInputLabel,
        inputPlaceholder,
        weight,
        accentTone,
      ]
    );

    const subLabel = (payload.defaultSubLabel?.trim() || 'Sangat Baik').slice(0, 120);
    const subScore = Math.max(1, Math.min(100, Math.round(payload.defaultSubScore ?? 100)));
    const { category, tone } = getCategoryForScore(subScore);
    const subId = `${id}-${subScore}-${Date.now()}`;

    await conn.execute(
      'INSERT INTO sub_criteria (id, criterion_id, label, short_label, score, category, tone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [subId, id, subLabel, subLabel.slice(0, 80), subScore, category, tone]
    );

    // Assign default sub-criterion for existing students in student_scores
    const [studentRows] = await conn.execute<RowDataPacket[]>('SELECT id FROM students');
    for (const s of studentRows) {
      await conn.execute(
        'INSERT IGNORE INTO student_scores (student_id, criterion_id, sub_criterion_id) VALUES (?, ?, ?)',
        [s.id, id, subId]
      );
    }

    await recalculateStudentsInTx(conn);
    await conn.commit();

    createdCriterion = {
      key: id,
      code,
      order: sortOrder,
      name: cleanName,
      shortName: cleanShort,
      rangeColumnLabel,
      inputLabel: cleanInputLabel,
      inputPlaceholder,
      weight,
      accentTone,
      subCriteria: [
        {
          id: subId,
          label: subLabel,
          shortLabel: subLabel.slice(0, 80),
          score: subScore,
          category,
          tone,
        },
      ],
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  const snapshot = await fetchFullState(pool);
  return {
    criterion: snapshot.criteria.find((c) => c.key === createdKey) ?? createdCriterion,
    snapshot,
  };
}

export async function deleteCriterionInDb(
  pool: mysql.Pool,
  key: CriterionKey
): Promise<{ ok: boolean; snapshot?: SyncedSnapshot; reason?: string }> {
  await ensureStudentScoresTable(pool);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();
    const [countRows] = await conn.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM criteria'
    );
    if (Number(countRows[0]?.cnt ?? 0) <= 1) {
      await conn.rollback();
      return { ok: false, reason: 'Minimal harus terdapat 1 kriteria pada metode SMART.' };
    }

    // Clear legacy column references if c1..c4 is deleted before deleting sub_criteria/criteria
    if (key === 'c1' || key === 'c2' || key === 'c3' || key === 'c4') {
      const col = `${key}_sub_id`;
      await conn.execute(`UPDATE students SET ${col} = NULL`);
    }

    await conn.execute('DELETE FROM criteria WHERE id = ?', [key]);
    await recalculateStudentsInTx(conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return { ok: true, snapshot: await fetchFullState(pool) };
}

export async function updateCriterionWeightInDb(
  pool: mysql.Pool,
  key: CriterionKey,
  weight: number
): Promise<SyncedSnapshot> {
  await ensureStudentScoresTable(pool);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute('UPDATE criteria SET weight = ? WHERE id = ?', [weight, key]);
    await recalculateStudentsInTx(conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return fetchFullState(pool);
}

export async function addSubCriterionInDb(
  pool: mysql.Pool,
  key: CriterionKey,
  label: string,
  score: number
): Promise<SyncedSnapshot> {
  await ensureStudentScoresTable(pool);
  const { category, tone } = getCategoryForScore(score);
  const id = `${key}-${Date.now()}`;
  const trimmed = label.trim();
  await pool.execute(
    'INSERT INTO sub_criteria (id, criterion_id, label, short_label, score, category, tone) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, key, trimmed, trimmed.slice(0, 80), score, category, tone]
  );
  return fetchFullState(pool);
}

export async function updateSubCriterionInDb(
  pool: mysql.Pool,
  key: CriterionKey,
  subId: string,
  label: string,
  score: number
): Promise<SyncedSnapshot> {
  await ensureStudentScoresTable(pool);
  const { category, tone } = getCategoryForScore(score);
  const trimmed = label.trim();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute(
      'UPDATE sub_criteria SET label = ?, short_label = ?, score = ?, category = ?, tone = ? WHERE id = ? AND criterion_id = ?',
      [trimmed, trimmed.slice(0, 80), score, category, tone, subId, key]
    );
    await recalculateStudentsInTx(conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return fetchFullState(pool);
}

export async function deleteSubCriterionInDb(
  pool: mysql.Pool,
  key: CriterionKey,
  subId: string
): Promise<{ ok: boolean; snapshot?: SyncedSnapshot; reason?: string }> {
  await ensureStudentScoresTable(pool);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [countRows] = await conn.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM sub_criteria WHERE criterion_id = ?',
      [key]
    );
    const cnt = Number(countRows[0]?.cnt ?? 0);
    if (cnt <= 1) {
      await conn.rollback();
      return { ok: false, reason: 'Minimal harus terdapat 1 sub-kriteria pada setiap kriteria.' };
    }

    await conn.execute('DELETE FROM sub_criteria WHERE id = ? AND criterion_id = ?', [subId, key]);
    await recalculateStudentsInTx(conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return { ok: true, snapshot: await fetchFullState(pool) };
}

export async function upsertStudentInDb(
  pool: mysql.Pool,
  payload: {
    id?: string;
    name: string;
    schedule: string;
    documents: DocumentChecklist;
    scores: Record<CriterionKey, string>;
  }
): Promise<{ studentId: string; snapshot: SyncedSnapshot }> {
  await ensureStudentScoresTable(pool);
  const conn = await pool.getConnection();
  const studentId = payload.id?.trim() || `siswa-${Date.now()}`;
  const isComplete = isDocumentsComplete(payload.documents);
  const dbDatetime = formatLocalInputToDbDatetime(payload.schedule);

  try {
    await conn.beginTransaction();
    const criteria = await queryCriteria(conn);
    const resolveSubId = (key: CriterionKey, candidateId?: string): string | null => {
      const crit = criteria.find((c) => c.key === key);
      if (!crit || crit.subCriteria.length === 0) return null;
      const found = candidateId ? crit.subCriteria.find((s) => s.id === candidateId) : undefined;
      return found ? found.id : crit.subCriteria[0].id;
    };

    const resolvedScores: Record<CriterionKey, string> = {};
    for (const crit of criteria) {
      resolvedScores[crit.key] = resolveSubId(crit.key, payload.scores[crit.key]) ?? '';
    }

    const { smartScore, classGroup, admissionStatus } = computeSmartOutcome(
      criteria,
      isComplete,
      resolvedScores
    );

    if (payload.id) {
      await conn.execute(
        `UPDATE students
         SET full_name = ?, observation_schedule = ?,
             doc_biodata = ?, doc_akta_kelahiran = ?, doc_kartu_keluarga = ?, doc_surat_lulus_tk = ?,
             observed = ?, c1_sub_id = ?, c2_sub_id = ?, c3_sub_id = ?, c4_sub_id = ?,
             smart_score = ?, class_group = ?, admission_status = ?
         WHERE id = ?`,
        [
          payload.name.trim(),
          dbDatetime,
          payload.documents.biodata ? 1 : 0,
          payload.documents.aktaKelahiran ? 1 : 0,
          payload.documents.kartuKeluarga ? 1 : 0,
          payload.documents.suratLulusTk ? 1 : 0,
          isComplete ? 1 : 0,
          resolvedScores.c1 || null,
          resolvedScores.c2 || null,
          resolvedScores.c3 || null,
          resolvedScores.c4 || null,
          smartScore,
          classGroup,
          admissionStatus,
          studentId,
        ]
      );
    } else {
      await conn.execute(
        `INSERT INTO students (
          id, full_name, observation_schedule,
          doc_biodata, doc_akta_kelahiran, doc_kartu_keluarga, doc_surat_lulus_tk, observed,
          c1_sub_id, c2_sub_id, c3_sub_id, c4_sub_id,
          smart_score, class_group, admission_status, academic_year
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          studentId,
          payload.name.trim(),
          dbDatetime,
          payload.documents.biodata ? 1 : 0,
          payload.documents.aktaKelahiran ? 1 : 0,
          payload.documents.kartuKeluarga ? 1 : 0,
          payload.documents.suratLulusTk ? 1 : 0,
          isComplete ? 1 : 0,
          resolvedScores.c1 || null,
          resolvedScores.c2 || null,
          resolvedScores.c3 || null,
          resolvedScores.c4 || null,
          smartScore,
          classGroup,
          admissionStatus,
          '2026/2027',
        ]
      );
    }

    // Sync all criterion scores (including C5+) into student_scores
    for (const crit of criteria) {
      const subId = resolvedScores[crit.key];
      if (!subId) continue;
      await conn.execute(
        `INSERT INTO student_scores (student_id, criterion_id, sub_criterion_id)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE sub_criterion_id = VALUES(sub_criterion_id)`,
        [studentId, crit.key, subId]
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return {
    studentId,
    snapshot: await fetchFullState(pool),
  };
}

export async function deleteStudentInDb(
  pool: mysql.Pool,
  id: string
): Promise<SyncedSnapshot> {
  await ensureStudentScoresTable(pool);
  await pool.execute('DELETE FROM students WHERE id = ?', [id]);
  return fetchFullState(pool);
}

export async function recalculateAllInDb(pool: mysql.Pool): Promise<SyncedSnapshot> {
  await ensureStudentScoresTable(pool);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await recalculateStudentsInTx(conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return fetchFullState(pool);
}

export async function markAllNotificationsReadInDb(pool: mysql.Pool): Promise<void> {
  await pool.execute('UPDATE notifications SET is_read = 1 WHERE is_read = 0');
}

export async function getAuthStatusInDb(pool: mysql.Pool): Promise<{
  adminClaimed: boolean;
  staffCount: number;
}> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT role, COUNT(*) AS cnt FROM users GROUP BY role"
  );
  let adminCount = 0;
  let staffCount = 0;
  for (const r of rows) {
    if (r.role === 'admin') adminCount = Number(r.cnt);
    if (r.role === 'staff') staffCount = Number(r.cnt);
  }
  return {
    adminClaimed: adminCount > 0,
    staffCount,
  };
}

export async function findUserByEmail(
  pool: mysql.Pool,
  email: string
): Promise<UserRow | null> {
  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, email, password_hash, display_name, initials, role FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
    [email.trim()]
  );
  return rows[0] ?? null;
}

export async function claimFirstAdminInDb(
  pool: mysql.Pool,
  email: string,
  passwordHash: string
): Promise<UserRow> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [existing] = await conn.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' FOR UPDATE"
    );
    if (Number(existing[0]?.cnt ?? 0) > 0) {
      await conn.rollback();
      throw new Error('ADMIN_ALREADY_CLAIMED');
    }

    const cleanEmail = email.trim().toLowerCase();
    await conn.execute(
      'INSERT INTO users (id, email, password_hash, display_name, initials, role) VALUES (?, ?, ?, ?, ?, ?)',
      ['admin-1', cleanEmail, passwordHash, 'Administrator', 'AD', 'admin']
    );
    await conn.commit();
    return {
      id: 'admin-1',
      email: cleanEmail,
      password_hash: passwordHash,
      display_name: 'Administrator',
      initials: 'AD',
      role: 'admin',
    } as UserRow;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function upsertStaffUserInDb(
  pool: mysql.Pool,
  email: string,
  passwordHash: string,
  displayName: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim() || 'Staff Panitia PSB';
  const words = cleanName.split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : cleanName.slice(0, 2).toUpperCase();

  const existing = await findUserByEmail(pool, cleanEmail);
  if (existing) {
    await pool.execute(
      'UPDATE users SET password_hash = ?, display_name = ?, initials = ?, role = ? WHERE id = ?',
      [passwordHash, cleanName, initials, 'staff', existing.id]
    );
  } else {
    await pool.execute(
      'INSERT INTO users (id, email, password_hash, display_name, initials, role) VALUES (?, ?, ?, ?, ?, ?)',
      [`staff-${Date.now()}`, cleanEmail, passwordHash, cleanName, initials, 'staff']
    );
  }
}
