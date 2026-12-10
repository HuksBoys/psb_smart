import { TOTAL_QUOTA } from '../data/initialData';
import type {
  BadgeTone,
  ClassGroup,
  CohortStats,
  ComputedStudent,
  Criterion,
  CriterionKey,
  DocumentChecklist,
  StudentRecord,
} from '../types/spk';

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function isDocumentsComplete(docs: DocumentChecklist): boolean {
  return docs.biodata && docs.aktaKelahiran && docs.kartuKeluarga && docs.suratLulusTk;
}

export function getTotalWeight(criteria: Criterion[]): number {
  return Math.round(criteria.reduce((sum, c) => sum + c.weight, 0) * 100) / 100;
}

export function getNormalizedWeights(criteria: Criterion[]): Record<CriterionKey, number> {
  const total = getTotalWeight(criteria);
  const safeTotal = total > 0 ? total : 1;
  const result: Record<CriterionKey, number> = {};
  for (const c of criteria) {
    result[c.key] = c.weight / safeTotal;
  }
  return result;
}

export function getClassGroupForScore(score: number | null): ClassGroup {
  if (score === null) return 'Proses';
  if (score >= 90) return 'Kelas A';
  if (score >= 70) return 'Kelas B';
  if (score >= 60) return 'Kelas C';
  if (score >= 50) return 'Kelas D';
  return 'Belum Memenuhi';
}

export function getClassBadgeClasses(classGroup: ClassGroup): string {
  switch (classGroup) {
    case 'Kelas A':
      return 'bg-primary-container text-on-primary-container';
    case 'Kelas B':
      return 'bg-secondary-container text-on-secondary-container';
    case 'Kelas C':
      return 'bg-tertiary-container text-on-tertiary-container';
    case 'Kelas D':
      return 'bg-surface-container-low text-on-surface-variant';
    case 'Belum Memenuhi':
      return 'bg-error-container text-on-error-container';
    default:
      return 'bg-surface-container-low text-on-surface-variant';
  }
}

export function getToneBadgeClasses(tone: BadgeTone): string {
  switch (tone) {
    case 'primary':
      return 'bg-primary-container text-on-primary-container';
    case 'secondary':
      return 'bg-secondary-container text-on-secondary-container';
    case 'tertiary':
      return 'bg-tertiary-container text-on-tertiary-container';
    case 'success':
      return 'bg-success-container text-on-success-container';
    case 'error':
      return 'bg-error-container text-on-error-container';
    default:
      return 'bg-surface-container-low text-on-surface-variant';
  }
}

export function getCategoryForScore(score: number): { category: string; tone: BadgeTone } {
  if (score >= 90) return { category: 'Sangat Tinggi', tone: 'success' };
  if (score >= 75) return { category: 'Tinggi', tone: 'secondary' };
  if (score >= 55) return { category: 'Cukup Tinggi', tone: 'secondary' };
  if (score >= 35) return { category: 'Sedang', tone: 'tertiary' };
  return { category: 'Standar', tone: 'neutral' };
}

export function computeAllStudents(
  students: StudentRecord[],
  criteria: Criterion[]
): ComputedStudent[] {
  const weights = getNormalizedWeights(criteria);
  const isDefaultFourPresetShape =
    criteria.length === 4 && criteria.every((c, idx) => c.key === `c${idx + 1}`);

  const draft = students.map((student) => {
    const completeDocs = isDocumentsComplete(student.documents);
    const rawValues: Record<CriterionKey, number> = {};
    const labels: Record<CriterionKey, string> = {};
    const shortLabels: Record<CriterionKey, string> = {};

    criteria.forEach((criterion) => {
      const matched =
        criterion.subCriteria.find((sub) => sub.id === student.scores[criterion.key]) ??
        criterion.subCriteria[0];
      if (matched) {
        rawValues[criterion.key] = matched.score;
        labels[criterion.key] = matched.label;
        shortLabels[criterion.key] = matched.shortLabel ?? matched.label;
      } else {
        rawValues[criterion.key] = 0;
        labels[criterion.key] = '-';
        shortLabels[criterion.key] = '-';
      }
    });

    const isScored = student.observed && completeDocs;
    const utilities: Record<CriterionKey, number> = {};
    let totalScore: number | null = null;
    let isPreset = false;

    if (isScored) {
      if (student.presetUtilities && isDefaultFourPresetShape) {
        for (const criterion of criteria) {
          utilities[criterion.key] = student.presetUtilities[criterion.key] ?? 0;
        }
        totalScore = student.presetUtilities.total;
        isPreset = true;
      } else {
        let sum = 0;
        for (const criterion of criteria) {
          const w = weights[criterion.key] ?? 0;
          const raw = rawValues[criterion.key] ?? 0;
          utilities[criterion.key] = round1(w * raw);
          sum += w * raw;
        }
        totalScore = round1(sum);
      }
    } else {
      for (const criterion of criteria) {
        utilities[criterion.key] = 0;
      }
    }

    const classGroup = getClassGroupForScore(totalScore);
    const admissionStatus: ComputedStudent['admissionStatus'] =
      totalScore === null ? 'Proses' : totalScore >= 50 ? 'Diterima' : 'Cadangan';

    return {
      student,
      isCompleteDocs: completeDocs,
      statusBerkas: completeDocs ? ('Lengkap' as const) : ('Menunggu Berkas' as const),
      rawValues,
      labels,
      shortLabels,
      utilities,
      totalScore,
      classGroup,
      admissionStatus,
      rank: null as number | null,
      isPreset,
    };
  });

  // Assign dense/standard ranking for scored students sorted descending by totalScore
  const scoredSorted = draft
    .filter((d) => d.totalScore !== null)
    .sort((a, b) => (b.totalScore ?? 0) - (a.totalScore ?? 0));

  scoredSorted.forEach((item, index) => {
    item.rank = index + 1;
  });

  return draft;
}

export function computeCohortStats(
  computed: ComputedStudent[],
  quota: number = TOTAL_QUOTA
): CohortStats {
  let kelasA = 0;
  let kelasB = 0;
  let kelasC = 0;
  let kelasD = 0;
  let pending = 0;

  for (const row of computed) {
    if (row.totalScore === null) {
      pending += 1;
    } else if (row.classGroup === 'Kelas A') {
      kelasA += 1;
    } else if (row.classGroup === 'Kelas B') {
      kelasB += 1;
    } else if (row.classGroup === 'Kelas C') {
      kelasC += 1;
    } else if (row.classGroup === 'Kelas D') {
      kelasD += 1;
    }
  }

  const safeQuota = quota > 0 ? quota : TOTAL_QUOTA;
  const totalObserved = computed.filter((row) => row.totalScore !== null).length;
  const totalRegistered = computed.length;
  const quotaPercentage = Math.min(100, Math.round((totalRegistered / safeQuota) * 100));
  const observedPercentage = Math.min(100, Math.round((totalObserved / safeQuota) * 100));

  const groups = [
    { label: 'Kelas A', count: kelasA },
    { label: 'Kelas B', count: kelasB },
    { label: 'Kelas C', count: kelasC },
    { label: 'Kelas D', count: kelasD },
  ];
  const dominant = groups.reduce((best, cur) => (cur.count > best.count ? cur : best), groups[0]);
  const dominantPct = totalObserved > 0 ? Math.round((dominant.count / totalObserved) * 100) : 0;

  return {
    quota: safeQuota,
    totalRegistered,
    totalObserved,
    pendingVerification: pending,
    quotaPercentage,
    observedPercentage,
    distribution: { kelasA, kelasB, kelasC, kelasD },
    dominantClass: {
      label: totalObserved > 0 ? dominant.label : 'Belum ada',
      count: totalObserved > 0 ? dominant.count : 0,
      percentage: dominantPct,
    },
  };
}

export function formatScheduleId(datetimeLocal: string): string {
  if (!datetimeLocal) return 'Belum dijadwalkan';
  const [datePart, timePart = '00:00'] = datetimeLocal.split('T');
  const [year, monthStr, dayStr] = datePart.split('-');
  const monthIdx = Number(monthStr) - 1;
  const monthLabel = MONTHS_ID[monthIdx] ?? monthStr;
  const day = Number(dayStr);
  return `${day} ${monthLabel} ${year}, ${timePart.slice(0, 5)}`;
}

export function formatWeightShort(weight: number): string {
  const normalized = weight;
  // Format 0.4 -> "0.4", 0.35 -> "0.35", 0.333 -> "0.33"
  const fixed2 = normalized.toFixed(2);
  if (fixed2.endsWith('0')) {
    return normalized.toFixed(1);
  }
  return fixed2;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function exportRankingToCsv(
  rows: ComputedStudent[],
  filterLabel: string,
  criteria: Criterion[] = []
): void {
  const activeCriteria =
    criteria.length > 0
      ? criteria
      : [
          { key: 'c1', code: 'C1', shortName: 'Tes IQ' },
          { key: 'c2', code: 'C2', shortName: 'Penghasilan Ortu' },
          { key: 'c3', code: 'C3', shortName: 'Relasi Keluarga' },
          { key: 'c4', code: 'C4', shortName: 'Prestasi Anak' },
        ];

  const headers = [
    'Peringkat',
    'Nama Calon Siswa',
    'Jadwal Observasi',
    'Status Berkas',
    ...activeCriteria.map((c) => `${c.shortName} (${c.code})`),
    ...activeCriteria.map((c) => `Utility ${c.code}`),
    'Skor SMART',
    'Penempatan Kelas',
    'Status',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((r) =>
      [
        r.rank ? `#${r.rank}` : '-',
        r.student.name,
        formatScheduleId(r.student.schedule),
        r.statusBerkas,
        ...activeCriteria.map((c) => r.shortLabels[c.key] ?? '-'),
        ...activeCriteria.map((c) =>
          r.totalScore !== null ? (r.utilities[c.key] ?? 0).toFixed(1) : '-'
        ),
        r.totalScore !== null ? r.totalScore.toFixed(1) : '-',
        r.classGroup,
        r.admissionStatus,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  // UTF-8 BOM so Microsoft Excel renders Indonesian text properly
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSlug = filterLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.href = url;
  link.download = `Hasil-Ranking-SMART-SD-Luqman-Al-Hakim-${safeSlug}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
