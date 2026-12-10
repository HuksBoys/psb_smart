import { type Content, type FunctionDeclaration, GoogleGenAI, Type } from '@google/genai';
import type mysql from 'mysql2/promise';
import { formatScheduleId, getNormalizedWeights } from '../src/utils/smart';
import { fetchReadOnlyPsbState, type ReadOnlyPsbSnapshot } from './smartRepo';

export interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

export interface DashboardAiResult {
  reply: string;
  toolsUsed: string[];
  readOnly: true;
}

export class AiConfigurationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 503) {
    super(message);
    this.name = 'AiConfigurationError';
    this.statusCode = statusCode;
  }
}

const AI_MODEL = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiConfigurationError(
      'GEMINI_API_KEY belum dikonfigurasi di environment server. Silakan tambahkan GEMINI_API_KEY di Settings > Secrets atau file .env.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const READ_ONLY_TOOLS: FunctionDeclaration[] = [
  {
    name: 'get_psb_summary',
    description:
      'Mengambil ringkasan statistik PSB terbaru dari database (read-only): total pendaftar, kuota, jumlah sudah observasi, menunggu berkas, sebaran kelas A-D, status validitas total bobot SMART, dan siswa peringkat #1.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeTopCandidates: {
          type: Type.BOOLEAN,
          description: 'Sertakan hingga 3 kandidat peringkat teratas.',
        },
      },
    },
  },
  {
    name: 'search_students',
    description:
      'Mencari daftar calon siswa secara read-only berdasarkan potongan nama, penempatan kelas, atau status kelengkapan berkas.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Kata kunci nama calon siswa (opsional, misal "Andi").',
        },
        classGroup: {
          type: Type.STRING,
          description:
            'Filter kelas penempatan (opsional: "Kelas A", "Kelas B", "Kelas C", "Kelas D", "Proses", atau "Semua").',
        },
        statusBerkas: {
          type: Type.STRING,
          description:
            'Filter status kelengkapan berkas (opsional: "Lengkap", "Menunggu Berkas", atau "Semua").',
        },
        limit: {
          type: Type.NUMBER,
          description: 'Maksimum baris hasil yang dikembalikan (default 15, maks 30).',
        },
      },
    },
  },
  {
    name: 'get_student_detail',
    description:
      'Mengambil detail lengkap satu calon siswa (read-only) meliputi jadwal observasi, rincian 4 berkas wajib, nilai tiap kriteria SMART, nilai utility, skor akhir, kelas, status seleksi, dan peringkat.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        studentName: {
          type: Type.STRING,
          description: 'Nama lengkap atau bagian nama calon siswa yang dicari.',
        },
      },
      required: ['studentName'],
    },
  },
  {
    name: 'get_criteria_weights',
    description:
      'Mengambil daftar seluruh kriteria penilaian SMART beserta bobot (%), bobot normalisasi, apakah total bobot valid 100%, serta daftar sub-kriteria dan nilai konversinya.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeSubCriteria: {
          type: Type.BOOLEAN,
          description: 'Sertakan daftar rentang sub-kriteria dan nilai konversinya.',
        },
      },
    },
  },
  {
    name: 'get_class_rankings',
    description:
      'Mengambil daftar peringkat akhir calon siswa yang sudah selesai observasi & penilaian SMART, diurutkan dari skor tertinggi.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        classGroup: {
          type: Type.STRING,
          description: 'Filter kelas opsional ("Kelas A", "Kelas B", "Kelas C", "Kelas D", atau "Semua").',
        },
        limit: {
          type: Type.NUMBER,
          description: 'Jumlah maksimal peringkat yang diambil (default 10, maks 30).',
        },
      },
    },
  },
];

function executeReadOnlyTool(
  name: string,
  args: Record<string, unknown>,
  snapshot: ReadOnlyPsbSnapshot
): Record<string, unknown> {
  const { criteria, computed, cohortStats, settings } = snapshot;
  const totalWeight = Math.round(criteria.reduce((sum, c) => sum + c.weight, 0) * 10) / 10;
  const ranked = computed
    .filter((s) => s.totalScore !== null)
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));

  switch (name) {
    case 'get_psb_summary': {
      const includeTop = Boolean(args.includeTopCandidates ?? true);
      return {
        schoolName: settings.schoolName,
        academicYear: settings.academicYear,
        quota: cohortStats.quota,
        totalRegistered: cohortStats.totalRegistered,
        quotaPercentage: cohortStats.quotaPercentage,
        totalObserved: cohortStats.totalObserved,
        observedPercentage: cohortStats.observedPercentage,
        pendingVerification: cohortStats.pendingVerification,
        classDistribution: cohortStats.distribution,
        dominantClass: cohortStats.dominantClass,
        criteriaCount: criteria.length,
        totalWeight,
        isWeightValid100: totalWeight === 100,
        topCandidates: includeTop
          ? ranked.slice(0, 3).map((r) => ({
              rank: r.rank,
              name: r.student.name,
              totalScore: r.totalScore,
              classGroup: r.classGroup,
              admissionStatus: r.admissionStatus,
            }))
          : [],
      };
    }

    case 'search_students': {
      const q = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
      const classFilter = typeof args.classGroup === 'string' ? args.classGroup.trim() : '';
      const berkasFilter = typeof args.statusBerkas === 'string' ? args.statusBerkas.trim() : '';
      const limitRaw = Number(args.limit);
      const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(30, Math.round(limitRaw))) : 15;

      let matches = computed;
      if (q) {
        matches = matches.filter((row) => row.student.name.toLowerCase().includes(q));
      }
      if (classFilter && classFilter.toLowerCase() !== 'semua') {
        matches = matches.filter(
          (row) => row.classGroup.toLowerCase() === classFilter.toLowerCase()
        );
      }
      if (berkasFilter && berkasFilter.toLowerCase() !== 'semua') {
        matches = matches.filter(
          (row) => row.statusBerkas.toLowerCase() === berkasFilter.toLowerCase()
        );
      }

      return {
        totalMatched: matches.length,
        returnedCount: Math.min(matches.length, limit),
        students: matches.slice(0, limit).map((row) => ({
          name: row.student.name,
          schedule: formatScheduleId(row.student.schedule),
          statusBerkas: row.statusBerkas,
          observed: row.student.observed,
          totalScore: row.totalScore,
          classGroup: row.classGroup,
          admissionStatus: row.admissionStatus,
          rank: row.rank,
        })),
      };
    }

    case 'get_student_detail': {
      const target = typeof args.studentName === 'string' ? args.studentName.trim().toLowerCase() : '';
      if (!target) {
        return { found: false, message: 'Nama siswa wajib diisi.' };
      }
      const matches = computed.filter((row) =>
        row.student.name.toLowerCase().includes(target)
      );
      if (matches.length === 0) {
        return { found: false, message: `Calon siswa dengan nama "${target}" tidak ditemukan.` };
      }
      return {
        found: true,
        matchCount: matches.length,
        students: matches.slice(0, 5).map((row) => ({
          name: row.student.name,
          schedule: formatScheduleId(row.student.schedule),
          statusBerkas: row.statusBerkas,
          documents: {
            biodata: row.student.documents.biodata ? 'Lengkap' : 'Belum',
            aktaKelahiran: row.student.documents.aktaKelahiran ? 'Lengkap' : 'Belum',
            kartuKeluarga: row.student.documents.kartuKeluarga ? 'Lengkap' : 'Belum',
            suratLulusTk: row.student.documents.suratLulusTk ? 'Lengkap' : 'Belum',
          },
          observed: row.student.observed,
          criteriaBreakdown: criteria.map((c) => ({
            code: c.code,
            name: c.name,
            weightPercent: c.weight,
            selectedLabel: row.labels[c.key] ?? '-',
            conversionScore: row.rawValues[c.key] ?? 0,
            weightedUtility: row.utilities[c.key] ?? 0,
          })),
          totalScore: row.totalScore,
          classGroup: row.classGroup,
          admissionStatus: row.admissionStatus,
          rank: row.rank,
        })),
      };
    }

    case 'get_criteria_weights': {
      const includeSubs = Boolean(args.includeSubCriteria ?? true);
      const norm = getNormalizedWeights(criteria);
      return {
        criteriaCount: criteria.length,
        totalWeight,
        isValid100: totalWeight === 100,
        weightStatus:
          totalWeight === 100
            ? 'Valid (100%)'
            : totalWeight > 100
            ? `Bobot Berlebih (${totalWeight}%)`
            : `Bobot Kurang (${totalWeight}%)`,
        criteria: criteria.map((c) => ({
          code: c.code,
          name: c.name,
          weightPercent: c.weight,
          normalizedWeight: Number((norm[c.key] ?? 0).toFixed(4)),
          ...(includeSubs
            ? {
                subCriteria: c.subCriteria.map((s) => ({
                  label: s.label,
                  conversionScore: s.score,
                  category: s.category,
                })),
              }
            : {}),
        })),
      };
    }

    case 'get_class_rankings': {
      const classFilter = typeof args.classGroup === 'string' ? args.classGroup.trim() : '';
      const limitRaw = Number(args.limit);
      const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(30, Math.round(limitRaw))) : 10;

      let rows = ranked;
      if (classFilter && classFilter.toLowerCase() !== 'semua') {
        rows = rows.filter((r) => r.classGroup.toLowerCase() === classFilter.toLowerCase());
      }

      return {
        totalRanked: rows.length,
        rankings: rows.slice(0, limit).map((r) => ({
          rank: r.rank,
          name: r.student.name,
          totalScore: r.totalScore,
          classGroup: r.classGroup,
          admissionStatus: r.admissionStatus,
          scoresSummary: Object.fromEntries(
            criteria.map((c) => [c.shortName || c.code, r.shortLabels[c.key] ?? '-'])
          ),
        })),
      };
    }

    default:
      return { error: `Tool "${name}" tidak tersedia. Asisten hanya mendukung operasi baca.` };
  }
}

export async function runDashboardReadOnlyChat(
  pool: mysql.Pool,
  params: {
    message: string;
    history: ChatHistoryTurn[];
    userRole: 'admin' | 'staff';
    userName: string;
  }
): Promise<DashboardAiResult> {
  const ai = createGeminiClient();
  // Read live MySQL data under SET TRANSACTION READ ONLY
  const snapshot = await fetchReadOnlyPsbState(pool);

  const systemInstruction = `Kamu adalah Asisten AI Read-Only untuk Dashboard SPK-PSB (Sistem Pendukung Keputusan Penerimaan Siswa Baru berbasis metode SMART) di ${snapshot.settings.schoolName} (${snapshot.settings.academicYear}).
Pengguna saat ini: ${params.userName} (peran: ${params.userRole === 'admin' ? 'Administrator' : 'Staff Panitia PSB'}).

ATURAN KETAT:
1. Kamu bersifat 100% READ-ONLY (hanya membaca database). Kamu TIDAK BISA dan DILARANG KERAS menambah, mengubah, memperbarui, menghapus data siswa, bobot kriteria, sub-kriteria, jadwal, nilai, atau akun pengguna.
2. Jika pengguna meminta melakukan perubahan data (tambah, edit, hapus, simpan, ubah bobot, reset), tolak permintaan tersebut dengan sopan dan jelaskan bahwa Asisten AI hanya memiliki akses baca (read-only), lalu arahkan pengguna memakai menu resmi ("Data Calon Siswa" atau "Master Kriteria").
3. Untuk setiap pertanyaan tentang pendaftar, kuota, kelengkapan berkas, jadwal observasi, peringkat, penempatan kelas, atau kriteria SMART, WAJIB panggil tool baca database yang tersedia terlebih dahulu agar jawaban 100% akurat sesuai kondisi MySQL saat ini.
4. Jangan pernah mengarang angka, nama siswa, atau skor yang tidak ada di hasil tool.
5. Jawab dalam Bahasa Indonesia yang ringkas, jelas, rapi, dan ramah.`;

  const contents: Content[] = [
    ...params.history.slice(-10).map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: params.message }],
    },
  ];

  const toolsUsed = new Set<string>();
  const config = {
    systemInstruction,
    tools: [{ functionDeclarations: READ_ONLY_TOOLS }],
  };

  let response = await ai.models.generateContent({
    model: AI_MODEL,
    contents,
    config,
  });

  // Execute up to 4 bounded read-only tool rounds
  for (let step = 0; step < 4; step += 1) {
    const calls = response.functionCalls;
    const modelContent = response.candidates?.[0]?.content;
    if (!calls || calls.length === 0 || !modelContent) {
      break;
    }

    const functionResponseParts = calls.map((call) => {
      const toolName = call.name ?? 'unknown';
      toolsUsed.add(toolName);
      const args =
        call.args && typeof call.args === 'object' ? (call.args as Record<string, unknown>) : {};
      const toolOutput = executeReadOnlyTool(toolName, args, snapshot);
      return {
        functionResponse: {
          ...(call.id ? { id: call.id } : {}),
          name: toolName,
          response: { result: toolOutput },
        },
      };
    });

    contents.push(modelContent);
    contents.push({
      role: 'user',
      parts: functionResponseParts,
    });

    response = await ai.models.generateContent({
      model: AI_MODEL,
      contents,
      config,
    });
  }

  const reply = (response.text ?? '').trim();
  if (!reply) {
    return {
      reply: 'Maaf, saya belum dapat menyusun jawaban dari data saat ini. Silakan coba tanyakan kembali dengan kalimat yang lebih spesifik.',
      toolsUsed: Array.from(toolsUsed),
      readOnly: true,
    };
  }

  return {
    reply,
    toolsUsed: Array.from(toolsUsed),
    readOnly: true,
  };
}
