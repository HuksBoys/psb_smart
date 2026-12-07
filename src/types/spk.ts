export type UserRole = 'admin' | 'staff' | 'parent';

export type RouteId =
  | 'login'
  | 'dashboard'
  | 'students'
  | 'schedule'
  | 'criteria'
  | 'smart'
  | 'ranking';

export type CriterionKey = 'c1' | 'c2' | 'c3' | 'c4';

export type BadgeTone = 'primary' | 'secondary' | 'tertiary' | 'success' | 'neutral' | 'error';

export type ClassGroup = 'Kelas A' | 'Kelas B' | 'Kelas C' | 'Kelas D' | 'Proses' | 'Belum Memenuhi';

export interface SubCriterion {
  id: string;
  label: string;
  shortLabel?: string;
  score: number; // 1-100 conversion value
  category: string;
  tone: BadgeTone;
}

export interface Criterion {
  key: CriterionKey;
  code: 'C1' | 'C2' | 'C3' | 'C4';
  order: number;
  name: string;
  shortName: string;
  rangeColumnLabel: string;
  inputLabel: string;
  inputPlaceholder: string;
  weight: number; // percentage e.g. 40, 30, 20, 10
  accentTone: 'primary' | 'secondary' | 'tertiary' | 'success';
  subCriteria: SubCriterion[];
}

export interface DocumentChecklist {
  biodata: boolean;
  aktaKelahiran: boolean;
  kartuKeluarga: boolean;
  suratLulusTk: boolean;
}

export interface PresetUtilities {
  c1: number;
  c2: number;
  c3: number;
  c4: number;
  total: number;
}

export interface StudentRecord {
  id: string;
  name: string;
  schedule: string; // ISO datetime-local e.g. "2026-03-14T09:00"
  documents: DocumentChecklist;
  scores: Record<CriterionKey, string>; // stores selected SubCriterion id
  observed: boolean;
  /**
   * Optional snapshot utility matching the exact Stitch reference values on first load.
   * Cleared automatically whenever the student, weights, or "Hitung Ulang Semua Data" is updated.
   */
  presetUtilities?: PresetUtilities;
}

export interface ComputedStudent {
  student: StudentRecord;
  isCompleteDocs: boolean;
  statusBerkas: 'Lengkap' | 'Menunggu Berkas';
  rawValues: Record<CriterionKey, number>;
  labels: Record<CriterionKey, string>;
  shortLabels: Record<CriterionKey, string>;
  utilities: Record<CriterionKey, number>;
  totalScore: number | null;
  classGroup: ClassGroup;
  admissionStatus: 'Diterima' | 'Cadangan' | 'Proses';
  rank: number | null;
  isPreset: boolean;
}

export interface CohortStats {
  quota: number;
  totalRegistered: number;
  totalObserved: number;
  pendingVerification: number;
  quotaPercentage: number;
  observedPercentage: number;
  distribution: {
    kelasA: number;
    kelasB: number;
    kelasC: number;
    kelasD: number;
  };
  dominantClass: {
    label: string;
    count: number;
    percentage: number;
  };
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  actionLabel?: string;
  actionRoute?: RouteId;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  route: RouteId;
}

export interface UserSession {
  role: UserRole;
  displayName: string;
  initials: string;
  email: string;
}
