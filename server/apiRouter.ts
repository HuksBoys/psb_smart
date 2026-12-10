import express from 'express';
import type { CriterionKey, DocumentChecklist } from '../src/types/spk';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
  verifyTimingSafeString,
} from './auth';
import { getVerifiedPool, isDatabaseConfigured } from './db';
import {
  AiConfigurationError,
  type ChatHistoryTurn,
  runDashboardReadOnlyChat,
} from './aiChat';
import {
  addCriterionInDb,
  addSubCriterionInDb,
  claimFirstAdminInDb,
  deleteCriterionInDb,
  deleteStudentInDb,
  deleteSubCriterionInDb,
  fetchFullState,
  fetchPublicLookupState,
  findUserByEmail,
  getAuthStatusInDb,
  markAllNotificationsReadInDb,
  recalculateAllInDb,
  updateCriterionWeightInDb,
  updateSubCriterionInDb,
  upsertStaffUserInDb,
  upsertStudentInDb,
} from './smartRepo';

function isValidCriterionKey(val: string): val is CriterionKey {
  return /^[a-z0-9_-]{1,16}$/i.test(val);
}

function sanitizeDocuments(raw: unknown): DocumentChecklist {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    biodata: Boolean(obj.biodata),
    aktaKelahiran: Boolean(obj.aktaKelahiran),
    kartuKeluarga: Boolean(obj.kartuKeluarga),
    suratLulusTk: Boolean(obj.suratLulusTk),
  };
}

function sanitizeScores(raw: unknown): Record<CriterionKey, string> {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const out: Record<CriterionKey, string> = {};
  for (const [k, v] of Object.entries(obj).slice(0, 24)) {
    if (isValidCriterionKey(k) && typeof v === 'string') {
      out[k] = v.slice(0, 64);
    }
  }
  return out;
}

export function createApiRouter(): express.Router {
  const router = express.Router();
  router.use(express.json({ limit: '1mb' }));

  // Health & connectivity check
  router.get('/health', async (_req, res) => {
    if (!isDatabaseConfigured()) {
      res.json({ ok: true, dbConnected: false, mode: 'local' });
      return;
    }
    try {
      const pool = await getVerifiedPool();
      if (!pool) {
        res.json({ ok: true, dbConnected: false, mode: 'local' });
        return;
      }
      res.json({ ok: true, dbConnected: true, mode: 'mysql' });
    } catch (err) {
      console.error('Database health check failed:', err);
      res.status(503).json({
        ok: false,
        dbConnected: false,
        mode: 'error',
        error: 'Gagal terhubung ke database MySQL Aiven.',
      });
    }
  });

  // Auth status (checks whether MySQL is connected and whether first-run admin setup is needed)
  router.get('/auth/status', async (_req, res) => {
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());

    if (!isDatabaseConfigured()) {
      res.json({
        dbConnected: false,
        mode: 'local',
        requiresSetup: false,
        hasEnvPasscode,
        adminClaimed: false,
        staffCount: 0,
      });
      return;
    }

    try {
      const pool = await getVerifiedPool();
      if (!pool) {
        res.json({
          dbConnected: false,
          mode: 'local',
          requiresSetup: false,
          hasEnvPasscode,
          adminClaimed: false,
          staffCount: 0,
        });
        return;
      }
      const status = await getAuthStatusInDb(pool);
      res.json({
        dbConnected: true,
        mode: 'mysql',
        requiresSetup: !hasEnvPasscode && !status.adminClaimed,
        hasEnvPasscode,
        adminClaimed: status.adminClaimed,
        staffCount: status.staffCount,
      });
    } catch (err) {
      console.error('Auth status query error:', err);
      res.status(503).json({
        dbConnected: false,
        mode: 'error',
        requiresSetup: false,
        hasEnvPasscode,
        error: 'Koneksi ke MySQL gagal. Periksa konfigurasi .env atau sertifikat SSL.',
      });
    }
  });

  // One-time first-run admin claim/setup route (locks itself once claimed or when ADMIN_PASSCODE is set)
  router.post('/auth/setup', async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(400).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }

    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(409).json({
        error: 'ADMIN_PASSCODE sudah dikonfigurasi di server. Gunakan halaman masuk standar.',
      });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !email.includes('@') || email.length > 191) {
      res.status(400).json({ error: 'Masukkan alamat email admin yang valid.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password minimal harus 8 karakter.' });
      return;
    }

    try {
      const passwordHash = hashPassword(password);
      const user = await claimFirstAdminInDb(pool, email, passwordHash);
      const sessionUser = {
        sub: user.id,
        email: user.email,
        role: user.role,
        displayName: user.display_name,
        initials: user.initials,
      };
      const token = signSessionToken(sessionUser);
      res.status(201).json({ token, user: sessionUser });
    } catch (err) {
      if (err instanceof Error && err.message === 'ADMIN_ALREADY_CLAIMED') {
        res.status(409).json({ error: 'Akun admin sudah diaktivasi sebelumnya.' });
        return;
      }
      console.error('Admin setup failed:', err);
      res.status(500).json({ error: 'Gagal menyimpan akun admin ke database.' });
    }
  });

  // Server-verified login (MySQL users table + optional ADMIN_PASSCODE override)
  router.post('/auth/login', async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(400).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }

    const role = req.body?.role === 'staff' ? 'staff' : 'admin';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email dan password wajib diisi.' });
      return;
    }

    try {
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (role === 'admin' && envPasscode) {
        if (!verifyTimingSafeString(password, envPasscode)) {
          res.status(401).json({ error: 'Email atau password administrator salah.' });
          return;
        }
        const sessionUser = {
          sub: 'admin-env',
          email: email.toLowerCase(),
          role: 'admin' as const,
          displayName: 'Administrator',
          initials: 'AD',
        };
        const token = signSessionToken(sessionUser);
        res.json({ token, user: sessionUser });
        return;
      }

      const dbUser = await findUserByEmail(pool, email);
      if (!dbUser || dbUser.role !== role || !verifyPassword(password, dbUser.password_hash)) {
        res.status(401).json({
          error:
            role === 'staff'
              ? 'Email atau password Staff Panitia PSB tidak sesuai. Pastikan akun staff sudah dibuat oleh Admin.'
              : 'Email atau password administrator tidak sesuai.',
        });
        return;
      }

      const sessionUser = {
        sub: dbUser.id,
        email: dbUser.email,
        role: dbUser.role,
        displayName: dbUser.display_name,
        initials: dbUser.initials,
      };
      const token = signSessionToken(sessionUser);
      res.json({ token, user: sessionUser });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan saat memverifikasi akun.' });
    }
  });

  // Verify current Bearer session
  router.get('/auth/me', requireAuth(), (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // Public read-only endpoint for Portal Orang Tua (sanitized: no income, IQ, SMART scores, or criteria rubrics)
  router.get('/public/ranking', async (_req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.json({ dbConnected: false, mode: 'local' });
      return;
    }
    try {
      const lookup = await fetchPublicLookupState(pool);
      res.json({
        dbConnected: true,
        mode: 'mysql',
        publicEntries: lookup.publicEntries,
        settings: lookup.settings,
        syncedAt: lookup.syncedAt,
      });
    } catch (err) {
      console.error('Public ranking fetch failed:', err);
      res.status(500).json({ error: 'Gagal memuat jadwal dan hasil seleksi dari database.' });
    }
  });

  // Full authenticated workspace state
  router.get('/state', requireAuth(['admin', 'staff']), async (_req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }
    try {
      const snapshot = await fetchFullState(pool);
      res.json({ dbConnected: true, ...snapshot });
    } catch (err) {
      console.error('Fetch state error:', err);
      res.status(500).json({ error: 'Gagal menyinkronkan data dari database MySQL.' });
    }
  });

  // Add a new SMART criterion & recalculate scores in MySQL
  router.post('/criteria', requireAuth(['admin', 'staff']), async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const shortName =
      typeof req.body?.shortName === 'string' ? req.body.shortName.trim().slice(0, 80) : '';
    const inputLabel =
      typeof req.body?.inputLabel === 'string' ? req.body.inputLabel.trim().slice(0, 120) : '';
    const defaultSubLabel =
      typeof req.body?.defaultSubLabel === 'string'
        ? req.body.defaultSubLabel.trim().slice(0, 120)
        : '';
    const weightRaw = Number(req.body?.weight);
    const subScoreRaw =
      req.body?.defaultSubScore !== undefined ? Number(req.body.defaultSubScore) : 100;

    if (!name || name.length > 120) {
      res.status(400).json({ error: 'Nama kriteria wajib diisi (maks 120 karakter).' });
      return;
    }
    if (Number.isNaN(weightRaw) || weightRaw < 0 || weightRaw > 100) {
      res.status(400).json({ error: 'Bobot harus bernilai antara 0 sampai 100.' });
      return;
    }
    if (Number.isNaN(subScoreRaw) || subScoreRaw < 1 || subScoreRaw > 100) {
      res.status(400).json({ error: 'Nilai konversi sub-kriteria awal harus antara 1 hingga 100.' });
      return;
    }

    const weight = Math.round(weightRaw * 10) / 10;
    const defaultSubScore = Math.round(subScoreRaw);

    try {
      const result = await addCriterionInDb(pool, {
        name,
        shortName: shortName || undefined,
        weight,
        inputLabel: inputLabel || undefined,
        defaultSubLabel: defaultSubLabel || undefined,
        defaultSubScore,
      });
      res.status(201).json(result);
    } catch (err) {
      console.error('Add criterion error:', err);
      res.status(500).json({ error: 'Gagal menambahkan kriteria baru ke database.' });
    }
  });

  // Delete a SMART criterion & recalculate scores in MySQL
  router.delete('/criteria/:key', requireAuth(['admin', 'staff']), async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }
    const { key } = req.params;
    if (!isValidCriterionKey(key)) {
      res.status(400).json({ error: 'Kode kriteria tidak valid.' });
      return;
    }

    try {
      const result = await deleteCriterionInDb(pool, key);
      if (!result.ok) {
        res.status(400).json({ error: result.reason });
        return;
      }
      res.json(result.snapshot);
    } catch (err) {
      console.error('Delete criterion error:', err);
      res.status(500).json({ error: 'Gagal menghapus kriteria dari database.' });
    }
  });

  // Update criterion weight & recalculate SMART scores in MySQL
  router.put('/criteria/:key/weight', requireAuth(['admin', 'staff']), async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }
    const { key } = req.params;
    if (!isValidCriterionKey(key)) {
      res.status(400).json({ error: 'Kode kriteria tidak valid.' });
      return;
    }
    const weight = Number(req.body?.weight);
    if (Number.isNaN(weight) || weight < 0 || weight > 100) {
      res.status(400).json({ error: 'Bobot harus bernilai antara 0 sampai 100.' });
      return;
    }
    const clamped = Math.round(weight * 10) / 10;

    try {
      const snapshot = await updateCriterionWeightInDb(pool, key, clamped);
      res.json(snapshot);
    } catch (err) {
      console.error('Update criterion weight error:', err);
      res.status(500).json({ error: 'Gagal menyimpan bobot kriteria ke database.' });
    }
  });

  // Add sub-criterion
  router.post('/criteria/:key/sub-criteria', requireAuth(['admin', 'staff']), async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }
    const { key } = req.params;
    if (!isValidCriterionKey(key)) {
      res.status(400).json({ error: 'Kode kriteria tidak valid.' });
      return;
    }
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const score = Math.round(Number(req.body?.score));
    if (!label || label.length > 120) {
      res.status(400).json({ error: 'Nama/rentang sub-kriteria wajib diisi (maks 120 karakter).' });
      return;
    }
    if (Number.isNaN(score) || score < 1 || score > 100) {
      res.status(400).json({ error: 'Nilai konversi harus antara 1 hingga 100.' });
      return;
    }

    try {
      const snapshot = await addSubCriterionInDb(pool, key, label, score);
      res.status(201).json(snapshot);
    } catch (err) {
      console.error('Add sub-criterion error:', err);
      res.status(500).json({ error: 'Gagal menambah sub-kriteria ke database.' });
    }
  });

  // Update sub-criterion & recalculate affected students
  router.put(
    '/criteria/:key/sub-criteria/:subId',
    requireAuth(['admin', 'staff']),
    async (req, res) => {
      const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
      if (!pool) {
        res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
        return;
      }
      const { key, subId } = req.params;
      if (!isValidCriterionKey(key) || !subId) {
        res.status(400).json({ error: 'Parameter kriteria tidak valid.' });
        return;
      }
      const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
      const score = Math.round(Number(req.body?.score));
      if (!label || label.length > 120) {
        res.status(400).json({ error: 'Nama/rentang sub-kriteria wajib diisi.' });
        return;
      }
      if (Number.isNaN(score) || score < 1 || score > 100) {
        res.status(400).json({ error: 'Nilai konversi harus antara 1 hingga 100.' });
        return;
      }

      try {
        const snapshot = await updateSubCriterionInDb(pool, key, subId, label, score);
        res.json(snapshot);
      } catch (err) {
        console.error('Update sub-criterion error:', err);
        res.status(500).json({ error: 'Gagal memperbarui sub-kriteria di database.' });
      }
    }
  );

  // Delete sub-criterion
  router.delete(
    '/criteria/:key/sub-criteria/:subId',
    requireAuth(['admin', 'staff']),
    async (req, res) => {
      const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
      if (!pool) {
        res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
        return;
      }
      const { key, subId } = req.params;
      if (!isValidCriterionKey(key) || !subId) {
        res.status(400).json({ error: 'Parameter kriteria tidak valid.' });
        return;
      }

      try {
        const result = await deleteSubCriterionInDb(pool, key, subId);
        if (!result.ok) {
          res.status(400).json({ error: result.reason });
          return;
        }
        res.json(result.snapshot);
      } catch (err) {
        console.error('Delete sub-criterion error:', err);
        res.status(500).json({ error: 'Gagal menghapus sub-kriteria dari database.' });
      }
    }
  );

  // Create student
  router.post('/students', requireAuth(['admin', 'staff']), async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const schedule = typeof req.body?.schedule === 'string' ? req.body.schedule : '';
    if (!name || name.length > 160) {
      res.status(400).json({ error: 'Nama lengkap calon siswa wajib diisi (maks 160 karakter).' });
      return;
    }

    try {
      const result = await upsertStudentInDb(pool, {
        name,
        schedule,
        documents: sanitizeDocuments(req.body?.documents),
        scores: sanitizeScores(req.body?.scores),
      });
      res.status(201).json(result);
    } catch (err) {
      console.error('Create student error:', err);
      res.status(500).json({ error: 'Gagal menyimpan data calon siswa ke database.' });
    }
  });

  // Update student
  router.put('/students/:id', requireAuth(['admin', 'staff']), async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }
    const { id } = req.params;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const schedule = typeof req.body?.schedule === 'string' ? req.body.schedule : '';
    if (!id || !name || name.length > 160) {
      res.status(400).json({ error: 'ID dan nama lengkap calon siswa wajib diisi.' });
      return;
    }

    try {
      const result = await upsertStudentInDb(pool, {
        id,
        name,
        schedule,
        documents: sanitizeDocuments(req.body?.documents),
        scores: sanitizeScores(req.body?.scores),
      });
      res.json(result);
    } catch (err) {
      console.error('Update student error:', err);
      res.status(500).json({ error: 'Gagal memperbarui data calon siswa di database.' });
    }
  });

  // Delete student
  router.delete('/students/:id', requireAuth(['admin', 'staff']), async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ error: 'ID siswa tidak valid.' });
      return;
    }

    try {
      const snapshot = await deleteStudentInDb(pool, id);
      res.json(snapshot);
    } catch (err) {
      console.error('Delete student error:', err);
      res.status(500).json({ error: 'Gagal menghapus calon siswa dari database.' });
    }
  });

  // Recalculate all students in MySQL
  router.post('/smart/recalculate', requireAuth(['admin', 'staff']), async (_req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }

    try {
      const snapshot = await recalculateAllInDb(pool);
      res.json(snapshot);
    } catch (err) {
      console.error('Recalculate error:', err);
      res.status(500).json({ error: 'Gagal menghitung ulang skor SMART di database.' });
    }
  });

  // Mark notifications as read in MySQL
  router.post('/notifications/read-all', requireAuth(['admin', 'staff']), async (_req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }

    try {
      await markAllNotificationsReadInDb(pool);
      res.json({ ok: true });
    } catch (err) {
      console.error('Notifications read error:', err);
      res.status(500).json({ error: 'Gagal memperbarui status notifikasi.' });
    }
  });

  // Admin-only endpoint to create/update Staff Panitia PSB credentials in MySQL
  router.post('/admin/staff', requireAuth(['admin']), async (req, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum dikonfigurasi.' });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : 'Staff Panitia PSB';

    if (!email || !email.includes('@') || email.length > 191) {
      res.status(400).json({ error: 'Masukkan email staff yang valid.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password staff minimal 8 karakter.' });
      return;
    }

    try {
      await upsertStaffUserInDb(pool, email, hashPassword(password), displayName);
      res.status(201).json({ ok: true, email: email.toLowerCase(), displayName });
    } catch (err) {
      console.error('Upsert staff error:', err);
      res.status(500).json({ error: 'Gagal menyimpan akun staff ke database.' });
    }
  });

  // Read-only Dashboard AI Chatbot endpoint (admin & staff only)
  router.post('/chat', requireAuth(['admin', 'staff']), async (req: AuthenticatedRequest, res) => {
    const pool = await getVerifiedPool().catch((err) => {
      console.error('Database verification error:', err);
      return null;
    });
    if (!pool) {
      res.status(503).json({ error: 'Database MySQL belum terhubung.' });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Pertanyaan wajib diisi (maks 2000 karakter).' });
      return;
    }

    const rawHistory: unknown[] = Array.isArray(req.body?.history) ? req.body.history : [];
    const history: ChatHistoryTurn[] = rawHistory
      .slice(-12)
      .filter(
        (item: unknown): item is ChatHistoryTurn =>
          typeof item === 'object' &&
          item !== null &&
          ((item as { role?: unknown }).role === 'user' ||
            (item as { role?: unknown }).role === 'model') &&
          typeof (item as { text?: unknown }).text === 'string' &&
          (item as { text: string }).text.trim().length > 0
      )
      .map((item: ChatHistoryTurn) => ({
        role: item.role,
        text: item.text.trim().slice(0, 2000),
      }));

    try {
      const result = await runDashboardReadOnlyChat(pool, {
        message,
        history,
        userRole: req.user?.role ?? 'staff',
        userName: req.user?.displayName ?? 'Panitia PSB',
      });
      res.json(result);
    } catch (err) {
      if (err instanceof AiConfigurationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      console.error('AI chat error:', err);

      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || status === 403) {
        res.status(403).json({
          error:
            'GEMINI_API_KEY tidak valid atau ditolak. Periksa API key Anda di Settings > Secrets atau .env.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || status === 429) {
        res.status(429).json({
          error: 'Batas permintaan API Gemini tercapai (429). Silakan tunggu sebentar dan coba lagi.',
        });
        return;
      }
      if (msg.includes('NOT_FOUND') || status === 404) {
        res.status(404).json({
          error: 'Model Gemini yang diminta tidak ditemukan atau belum didukung.',
        });
        return;
      }

      res.status(502).json({
        error: 'Gagal memproses pertanyaan ke layanan AI. Periksa koneksi dan GEMINI_API_KEY.',
      });
    }
  });

  return router;
}
