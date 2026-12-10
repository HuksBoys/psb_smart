import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACADEMIC_YEAR,
  INITIAL_CRITERIA,
  INITIAL_NOTIFICATIONS,
  INITIAL_STUDENTS,
  SCHOOL_NAME,
  TOTAL_QUOTA,
} from '../data/initialData';
import type {
  AppNotification,
  AppSettings,
  CohortStats,
  ComputedStudent,
  Criterion,
  CriterionKey,
  DbSyncStatus,
  PublicLookupEntry,
  RouteId,
  StudentRecord,
  SubCriterion,
  ToastMessage,
  UserRole,
  UserSession,
} from '../types/spk';
import {
  computeAllStudents,
  computeCohortStats,
  getCategoryForScore,
  getNormalizedWeights,
  getTotalWeight,
  isDocumentsComplete,
} from '../utils/smart';

const STORAGE_KEYS = {
  criteria: 'spk_psb_criteria_v1',
  students: 'spk_psb_students_v1',
  legacySession: 'spk_psb_session_v1',
};

const VALID_ROUTES: RouteId[] = [
  'login',
  'dashboard',
  'students',
  'criteria',
  'smart',
  'ranking',
];

function getRouteIndex(r: RouteId): number {
  const idx = VALID_ROUTES.indexOf(r);
  return idx === -1 ? 0 : idx;
}

function readHashRoute(): RouteId | null {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (hash === 'schedule') return 'students';
  return VALID_ROUTES.includes(hash as RouteId) ? (hash as RouteId) : null;
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function buildApiUrl(endpoint: string): string {
  const raw = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const cleanPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  if (!raw || raw === '/') return `/api${cleanPath}`;
  if (raw.endsWith('/api')) return `${raw}${cleanPath}`;
  return `${raw}/api${cleanPath}`;
}

export function buildSessionForRole(role: UserRole, email?: string): UserSession {
  if (role === 'staff') {
    return {
      role: 'staff',
      displayName: 'Staff Panitia PSB',
      initials: 'SP',
      email: email || 'panitia.psb@luqmanalhakim.sch.id',
    };
  }
  if (role === 'parent') {
    return {
      role: 'parent',
      displayName: 'Portal Orang Tua',
      initials: 'OT',
      email: 'orangtua@luqmanalhakim.sch.id',
    };
  }
  return {
    role: 'admin',
    displayName: 'Administrator',
    initials: 'AD',
    email: email || 'admin@luqmanalhakim.sch.id',
  };
}

interface SyncedSnapshot {
  criteria: Criterion[];
  students: StudentRecord[];
  notifications?: AppNotification[];
  settings?: AppSettings;
  syncedAt?: string;
}

interface SpkContextValue {
  route: RouteId;
  navDirection: 1 | -1;
  navigate: (to: RouteId) => void;
  session: UserSession | null;
  dbStatus: DbSyncStatus;
  saving: boolean;
  login: (
    role: 'admin' | 'staff',
    email: string,
    password: string,
    remember: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  claimAdminSetup: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  createStaffAccount: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<{ ok: boolean; error?: string }>;
  syncWithDatabase: (silent?: boolean) => Promise<void>;
  enterParentPortal: () => void;
  switchRole: (role: UserRole) => void;
  logout: () => void;

  settings: AppSettings;
  criteria: Criterion[];
  totalWeight: number;
  normalizedWeights: Record<CriterionKey, number>;
  addCriterion: (payload: {
    name: string;
    shortName?: string;
    weight: number;
    inputLabel?: string;
    defaultSubLabel?: string;
    defaultSubScore?: number;
  }) => Promise<CriterionKey | null>;
  deleteCriterion: (key: CriterionKey) => Promise<void>;
  updateCriterionWeight: (key: CriterionKey, weight: number) => Promise<void>;
  addSubCriterion: (key: CriterionKey, label: string, score: number) => Promise<void>;
  updateSubCriterion: (key: CriterionKey, subId: string, label: string, score: number) => Promise<void>;
  deleteSubCriterion: (key: CriterionKey, subId: string) => Promise<void>;

  students: StudentRecord[];
  computedStudents: ComputedStudent[];
  rankedStudents: ComputedStudent[];
  publicEntries: PublicLookupEntry[];
  cohortStats: CohortStats;
  selectedStudentId: string | null;
  setSelectedStudentId: (id: string | null) => void;
  saveStudent: (
    record: Omit<StudentRecord, 'id' | 'observed' | 'presetUtilities'> & { id?: string }
  ) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  recalculateAll: () => Promise<void>;
  lastRecalculatedAt: string | null;

  notifications: AppNotification[];
  unreadCount: number;
  markAllNotificationsRead: () => Promise<void>;

  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  resetDemoData: () => void;
  askDashboardAi: (
    message: string,
    history: Array<{ role: 'user' | 'model'; text: string }>
  ) => Promise<{ reply: string; toolsUsed: string[]; readOnly: boolean }>;
}

const SpkContext = createContext<SpkContextValue | null>(null);

export function SpkProvider({ children }: { children: React.ReactNode }) {
  // Keep auth session & bearer token strictly in JS memory (never in localStorage/sessionStorage)
  const [session, setSession] = useState<UserSession | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const authTokenRef = useRef<string | null>(null);
  authTokenRef.current = authToken;

  const [dbStatus, setDbStatus] = useState<DbSyncStatus>({
    checked: false,
    dbConnected: false,
    mode: 'local',
    requiresSetup: false,
    hasEnvPasscode: false,
    adminClaimed: false,
    staffCount: 0,
    syncing: false,
    lastSyncedAt: null,
    error: null,
  });

  const [saving, setSaving] = useState(false);

  const [route, setRoute] = useState<RouteId>(() => {
    const hash = readHashRoute();
    if (hash === 'ranking') return 'ranking';
    return 'login';
  });

  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const routeRef = useRef<RouteId>(route);
  routeRef.current = route;

  const [settings, setSettings] = useState<AppSettings>({
    schoolName: SCHOOL_NAME,
    academicYear: ACADEMIC_YEAR,
    totalQuota: TOTAL_QUOTA,
  });

  const [criteria, setCriteria] = useState<Criterion[]>(() =>
    loadFromStorage<Criterion[]>(STORAGE_KEYS.criteria, INITIAL_CRITERIA)
  );

  const [students, setStudents] = useState<StudentRecord[]>(() =>
    loadFromStorage<StudentRecord[]>(STORAGE_KEYS.students, INITIAL_STUDENTS)
  );
  const [serverPublicEntries, setServerPublicEntries] = useState<PublicLookupEntry[] | null>(null);

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>('siswa-2');
  const [lastRecalculatedAt, setLastRecalculatedAt] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Remove any legacy localStorage session blob from earlier versions
  useEffect(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.legacySession);
    } catch {
      // ignore
    }
  }, []);

  // Persist criteria & students in localStorage ONLY when operating in local preview mode
  useEffect(() => {
    if (dbStatus.dbConnected) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.criteria, JSON.stringify(criteria));
    } catch {
      // ignore storage quota errors
    }
  }, [criteria, dbStatus.dbConnected]);

  useEffect(() => {
    if (dbStatus.dbConnected) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(students));
    } catch {
      // ignore storage quota errors
    }
  }, [students, dbStatus.dbConnected]);

  // Listen to browser hash back/forward navigation
  useEffect(() => {
    const onHashChange = () => {
      const next = readHashRoute();
      if (next && next !== routeRef.current) {
        setNavDirection(getRouteIndex(next) >= getRouteIndex(routeRef.current) ? 1 : -1);
        routeRef.current = next;
        setRoute(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Ensure document title updates per active view
  useEffect(() => {
    const titles: Record<RouteId, string> = {
      login: 'Masuk — SPK-PSB SD Luqman Al-Hakim Surabaya',
      dashboard: 'Dashboard — SPK-PSB SD Luqman Al-Hakim Surabaya',
      students: 'Data Calon Siswa & Jadwal Observasi — SPK-PSB SD Luqman Al-Hakim Surabaya',
      criteria: 'Master Kriteria & Pembobotan SMART — SPK-PSB SD Luqman Al-Hakim Surabaya',
      smart: 'Perhitungan Metode SMART — SPK-PSB SD Luqman Al-Hakim Surabaya',
      ranking: 'Hasil Perankingan & Penempatan Kelas — SPK-PSB SD Luqman Al-Hakim Surabaya',
    };
    document.title = titles[route];
  }, [route]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const navigate = useCallback((to: RouteId) => {
    if (to !== routeRef.current) {
      setNavDirection(getRouteIndex(to) >= getRouteIndex(routeRef.current) ? 1 : -1);
      routeRef.current = to;
      setRoute(to);
    }
    if (window.location.hash !== `#/${to}`) {
      window.location.hash = `#/${to}`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const applySnapshot = useCallback(
    (snapshot: SyncedSnapshot, preferredStudentId?: string) => {
      if (Array.isArray(snapshot.criteria) && snapshot.criteria.length > 0) {
        setCriteria(snapshot.criteria);
      }
      if (Array.isArray(snapshot.students)) {
        setStudents(snapshot.students);
        setSelectedStudentId((prev) => {
          if (preferredStudentId && snapshot.students.some((s) => s.id === preferredStudentId)) {
            return preferredStudentId;
          }
          if (prev && snapshot.students.some((s) => s.id === prev)) {
            return prev;
          }
          return snapshot.students[0]?.id ?? null;
        });
      }
      if (Array.isArray(snapshot.notifications)) {
        setNotifications(snapshot.notifications);
      }
      if (snapshot.settings) {
        setSettings(snapshot.settings);
      }
      const syncLabel = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setDbStatus((prev) => ({
        ...prev,
        lastSyncedAt: syncLabel,
      }));
    },
    []
  );

  const apiFetch = useCallback(
    async <T,>(
      endpoint: string,
      options: RequestInit = {},
      overrideToken?: string | null
    ): Promise<T> => {
      const token = overrideToken !== undefined ? overrideToken : authTokenRef.current;
      const headers = new Headers(options.headers);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      const res = await fetch(buildApiUrl(endpoint), {
        ...options,
        headers,
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(`Respons server tidak valid (${res.status}).`);
      }
      const data = (await res.json()) as T & { error?: string };
      if (!res.ok) {
        if (res.status === 401 && token) {
          setAuthToken(null);
          setSession(null);
          navigate('login');
        }
        throw new Error(data.error || `Permintaan gagal (${res.status}).`);
      }
      return data;
    },
    [navigate]
  );

  const fetchPublicRanking = useCallback(async () => {
    try {
      const data = await apiFetch<{
        dbConnected?: boolean;
        publicEntries?: PublicLookupEntry[];
        settings?: AppSettings;
      }>('/public/ranking', {}, null);
      if (data.dbConnected) {
        if (Array.isArray(data.publicEntries)) {
          setServerPublicEntries(data.publicEntries);
        }
        if (data.settings) {
          setSettings(data.settings);
        }
        const syncLabel = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setDbStatus((prev) => ({
          ...prev,
          lastSyncedAt: syncLabel,
        }));
      }
    } catch (err) {
      pushToast({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Gagal memuat jadwal dan hasil seleksi.',
      });
    }
  }, [apiFetch, pushToast]);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await fetch(buildApiUrl('/auth/status'));
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        // Static Vite preview without Express API
        setDbStatus((prev) => ({ ...prev, checked: true, dbConnected: false, mode: 'local', error: null }));
        return;
      }
      const data = (await res.json()) as {
        dbConnected?: boolean;
        mode?: 'mysql' | 'local' | 'error';
        requiresSetup?: boolean;
        hasEnvPasscode?: boolean;
        adminClaimed?: boolean;
        staffCount?: number;
        error?: string;
      };

      const connected = Boolean(data.dbConnected);
      setDbStatus((prev) => ({
        ...prev,
        checked: true,
        dbConnected: connected,
        mode: data.mode ?? (connected ? 'mysql' : 'local'),
        requiresSetup: Boolean(data.requiresSetup),
        hasEnvPasscode: Boolean(data.hasEnvPasscode),
        adminClaimed: Boolean(data.adminClaimed),
        staffCount: Number(data.staffCount ?? 0),
        error: data.error ?? null,
      }));

      if (connected && readHashRoute() === 'ranking') {
        setSession(buildSessionForRole('parent'));
        await fetchPublicRanking();
      }
    } catch {
      setDbStatus((prev) => ({
        ...prev,
        checked: true,
        dbConnected: false,
        mode: 'local',
        error: null,
      }));
    }
  }, [fetchPublicRanking]);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const syncWithDatabase = useCallback(
    async (silent = false) => {
      if (!dbStatus.dbConnected) {
        if (!silent) {
          pushToast({
            tone: 'info',
            message: 'Aplikasi berjalan pada mode lokal (belum terhubung ke MySQL).',
          });
        }
        return;
      }

      setDbStatus((prev) => ({ ...prev, syncing: true }));
      try {
        if (session?.role === 'parent' || !authTokenRef.current) {
          await fetchPublicRanking();
        } else {
          const data = await apiFetch<SyncedSnapshot & { dbConnected?: boolean }>('/state');
          applySnapshot(data);
        }
        if (!silent) {
          pushToast({
            tone: 'success',
            message: 'Data berhasil disinkronkan dengan database MySQL Aiven.',
          });
        }
      } catch (err) {
        pushToast({
          tone: 'error',
          message: err instanceof Error ? err.message : 'Gagal menyinkronkan data dengan database.',
        });
      } finally {
        setDbStatus((prev) => ({ ...prev, syncing: false }));
      }
    },
    [apiFetch, applySnapshot, dbStatus.dbConnected, fetchPublicRanking, pushToast, session?.role]
  );

  const prevRouteForSyncRef = useRef<RouteId>(route);
  useEffect(() => {
    const prev = prevRouteForSyncRef.current;
    prevRouteForSyncRef.current = route;
    if (
      route === 'dashboard' &&
      prev !== 'dashboard' &&
      prev !== 'login' &&
      dbStatus.dbConnected &&
      authTokenRef.current
    ) {
      void syncWithDatabase(true);
    }
  }, [route, dbStatus.dbConnected, syncWithDatabase]);

  const login = useCallback(
    async (
      role: 'admin' | 'staff',
      email: string,
      password: string,
      _remember: boolean
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!dbStatus.dbConnected) {
        const nextSession = buildSessionForRole(role, email);
        setSession(nextSession);
        navigate('dashboard');
        pushToast({
          tone: 'success',
          message: `Selamat datang, ${nextSession.displayName}.`,
        });
        return { ok: true };
      }

      setSaving(true);
      try {
        const res = await apiFetch<{
          token: string;
          user: {
            email: string;
            role: 'admin' | 'staff';
            displayName: string;
            initials: string;
          };
        }>(
          '/auth/login',
          {
            method: 'POST',
            body: JSON.stringify({ role, email, password }),
          },
          null
        );

        authTokenRef.current = res.token;
        setAuthToken(res.token);
        const nextSession: UserSession = {
          role: res.user.role,
          email: res.user.email,
          displayName: res.user.displayName,
          initials: res.user.initials,
        };
        setSession(nextSession);

        const snapshot = await apiFetch<SyncedSnapshot>('/state', {}, res.token);
        applySnapshot(snapshot);
        navigate('dashboard');
        pushToast({
          tone: 'success',
          message: `Selamat datang, ${nextSession.displayName}. Data tersinkron dengan MySQL.`,
        });
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal masuk ke sistem.';
        return { ok: false, error: msg };
      } finally {
        setSaving(false);
      }
    },
    [apiFetch, applySnapshot, dbStatus.dbConnected, navigate, pushToast]
  );

  const claimAdminSetup = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      setSaving(true);
      try {
        const res = await apiFetch<{
          token: string;
          user: {
            email: string;
            role: 'admin' | 'staff';
            displayName: string;
            initials: string;
          };
        }>(
          '/auth/setup',
          {
            method: 'POST',
            body: JSON.stringify({ email, password }),
          },
          null
        );

        authTokenRef.current = res.token;
        setAuthToken(res.token);
        setSession({
          role: res.user.role,
          email: res.user.email,
          displayName: res.user.displayName,
          initials: res.user.initials,
        });
        setDbStatus((prev) => ({
          ...prev,
          requiresSetup: false,
          adminClaimed: true,
        }));

        const snapshot = await apiFetch<SyncedSnapshot>('/state', {}, res.token);
        applySnapshot(snapshot);
        navigate('dashboard');
        pushToast({
          tone: 'success',
          message: 'Akun Administrator berhasil diaktivasi dan disinkronkan dengan MySQL.',
        });
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mengaktifkan akun admin.';
        return { ok: false, error: msg };
      } finally {
        setSaving(false);
      }
    },
    [apiFetch, applySnapshot, navigate, pushToast]
  );

  const createStaffAccount = useCallback(
    async (
      email: string,
      password: string,
      displayName: string
    ): Promise<{ ok: boolean; error?: string }> => {
      setSaving(true);
      try {
        await apiFetch('/admin/staff', {
          method: 'POST',
          body: JSON.stringify({ email, password, displayName }),
        });
        await refreshAuthStatus();
        pushToast({
          tone: 'success',
          message: `Akun Staff (${email.toLowerCase()}) berhasil disimpan di MySQL.`,
        });
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menyimpan akun staff.';
        return { ok: false, error: msg };
      } finally {
        setSaving(false);
      }
    },
    [apiFetch, pushToast, refreshAuthStatus]
  );

  const enterParentPortal = useCallback(() => {
    const parentSession = buildSessionForRole('parent');
    authTokenRef.current = null;
    setAuthToken(null);
    setSession(parentSession);
    navigate('ranking');
    if (dbStatus.dbConnected) {
      void fetchPublicRanking();
    }
  }, [dbStatus.dbConnected, fetchPublicRanking, navigate]);

  const switchRole = useCallback(
    (role: UserRole) => {
      // Never allow direct role escalation out of Portal Orang Tua without proper login
      if (session?.role === 'parent' && role !== 'parent') {
        authTokenRef.current = null;
        setAuthToken(null);
        setSession(null);
        navigate('login');
        pushToast({
          tone: 'info',
          message: 'Silakan masuk terlebih dahulu menggunakan akun resmi Admin atau Staff Panitia PSB.',
        });
        return;
      }

      if (dbStatus.dbConnected) {
        if (role === 'parent') {
          enterParentPortal();
          pushToast({
            tone: 'info',
            message: 'Beralih ke Portal Orang Tua (akses cek jadwal & hasil seleksi).',
          });
          return;
        }
        if (session?.role !== role) {
          authTokenRef.current = null;
          setAuthToken(null);
          setSession(null);
          navigate('login');
          pushToast({
            tone: 'info',
            message: `Silakan masuk menggunakan akun ${role === 'admin' ? 'Administrator' : 'Staff Panitia PSB'}.`,
          });
        }
        return;
      }

      const nextSession = buildSessionForRole(role);
      setSession(nextSession);
      if (role === 'parent') {
        navigate('ranking');
      }
      pushToast({
        tone: 'info',
        message: `Peran aktif diubah ke ${nextSession.displayName}.`,
      });
    },
    [dbStatus.dbConnected, enterParentPortal, navigate, pushToast, session?.role]
  );

  const logout = useCallback(() => {
    authTokenRef.current = null;
    setAuthToken(null);
    setSession(null);
    navigate('login');
  }, [navigate]);

  const clearAllPresets = useCallback(() => {
    setStudents((prev) =>
      prev.map((s) => {
        if (!s.presetUtilities) return s;
        const { presetUtilities: _removed, ...rest } = s;
        return rest;
      })
    );
  }, []);

  const updateCriterionWeight = useCallback(
    async (key: CriterionKey, weight: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(weight * 10) / 10));
      if (dbStatus.dbConnected && authTokenRef.current) {
        setSaving(true);
        try {
          const snapshot = await apiFetch<SyncedSnapshot>(`/criteria/${key}/weight`, {
            method: 'PUT',
            body: JSON.stringify({ weight: clamped }),
          });
          applySnapshot(snapshot);
          pushToast({
            tone: 'success',
            message: `Bobot kriteria tersimpan ke MySQL (${clamped}%). Skor SMART disesuaikan otomatis.`,
          });
        } catch (err) {
          pushToast({
            tone: 'error',
            message: err instanceof Error ? err.message : 'Gagal memperbarui bobot kriteria.',
          });
        } finally {
          setSaving(false);
        }
        return;
      }

      setCriteria((prev) => prev.map((c) => (c.key === key ? { ...c, weight: clamped } : c)));
      clearAllPresets();
      pushToast({
        tone: 'success',
        message: `Bobot kriteria berhasil diperbarui menjadi ${clamped}%. Skor SMART disesuaikan otomatis.`,
      });
    },
    [apiFetch, applySnapshot, clearAllPresets, dbStatus.dbConnected, pushToast]
  );

  const addCriterion = useCallback(
    async (payload: {
      name: string;
      shortName?: string;
      weight: number;
      inputLabel?: string;
      defaultSubLabel?: string;
      defaultSubScore?: number;
    }): Promise<CriterionKey | null> => {
      const cleanName = payload.name.trim();
      const clampedWeight = Math.max(0, Math.min(100, Math.round(payload.weight * 10) / 10));
      const cleanSubLabel = payload.defaultSubLabel?.trim() || 'Sangat Baik';
      const clampedSubScore = Math.max(1, Math.min(100, Math.round(payload.defaultSubScore ?? 100)));

      if (!cleanName) {
        pushToast({ tone: 'error', message: 'Nama kriteria wajib diisi.' });
        return null;
      }

      if (dbStatus.dbConnected && authTokenRef.current) {
        setSaving(true);
        try {
          const res = await apiFetch<{ criterion: Criterion; snapshot: SyncedSnapshot }>('/criteria', {
            method: 'POST',
            body: JSON.stringify({
              name: cleanName,
              shortName: payload.shortName?.trim() || undefined,
              weight: clampedWeight,
              inputLabel: payload.inputLabel?.trim() || undefined,
              defaultSubLabel: cleanSubLabel,
              defaultSubScore: clampedSubScore,
            }),
          });
          applySnapshot(res.snapshot);
          const nextTotal = getTotalWeight(res.snapshot.criteria);
          pushToast({
            tone: nextTotal === 100 ? 'success' : 'warning',
            message:
              nextTotal === 100
                ? `Kriteria "${cleanName}" ditambahkan ke MySQL. Total bobot pas 100%.`
                : `Kriteria "${cleanName}" ditambahkan ke MySQL. Total bobot saat ini ${nextTotal}% (${nextTotal > 100 ? 'berlebih' : 'kurang'}).`,
          });
          return res.criterion.key;
        } catch (err) {
          pushToast({
            tone: 'error',
            message: err instanceof Error ? err.message : 'Gagal menambah kriteria baru.',
          });
          return null;
        } finally {
          setSaving(false);
        }
      }

      // Local fallback mode
      const usedNumbers = criteria.map((c) => {
        const m = c.key.match(/^c(\d+)$/i);
        return m ? Number(m[1]) : c.order;
      });
      const nextNum = Math.max(criteria.length, ...usedNumbers, 0) + 1;
      const newKey = `c${nextNum}`;
      const newCode = `C${nextNum}`;
      const nextOrder = Math.max(0, ...criteria.map((c) => c.order)) + 1;
      const tones: Criterion['accentTone'][] = ['primary', 'secondary', 'tertiary', 'success'];
      const accentTone = tones[criteria.length % tones.length];
      const { category, tone } = getCategoryForScore(clampedSubScore);
      const subId = `${newKey}-1`;

      const newCriterion: Criterion = {
        key: newKey,
        order: nextOrder,
        code: newCode,
        name: cleanName,
        shortName: (payload.shortName?.trim() || cleanName).slice(0, 80),
        rangeColumnLabel: `Rentang / Kategori ${cleanName}`,
        inputLabel: payload.inputLabel?.trim() || `Kategori / Nilai ${cleanName}`,
        inputPlaceholder: 'Contoh: Sangat Baik',
        weight: clampedWeight,
        accentTone,
        subCriteria: [
          {
            id: subId,
            label: cleanSubLabel,
            shortLabel: cleanSubLabel.slice(0, 80),
            score: clampedSubScore,
            category,
            tone,
          },
        ],
      };

      const nextCriteria = [...criteria, newCriterion];
      const nextTotal = getTotalWeight(nextCriteria);
      setCriteria(nextCriteria);
      setStudents((prev) =>
        prev.map((s) => {
          const { presetUtilities: _removed, ...rest } = s;
          return {
            ...rest,
            scores: { ...rest.scores, [newKey]: subId },
          };
        })
      );
      pushToast({
        tone: nextTotal === 100 ? 'success' : 'warning',
        message:
          nextTotal === 100
            ? `Kriteria "${cleanName}" ditambahkan. Total bobot pas 100%.`
            : `Kriteria "${cleanName}" ditambahkan. Total bobot saat ini ${nextTotal}% (${nextTotal > 100 ? 'berlebih' : 'kurang'}).`,
      });
      return newKey;
    },
    [apiFetch, applySnapshot, criteria, dbStatus.dbConnected, pushToast]
  );

  const deleteCriterion = useCallback(
    async (key: CriterionKey) => {
      if (criteria.length <= 1) {
        pushToast({
          tone: 'warning',
          message: 'Minimal harus terdapat 1 kriteria pada metode SMART.',
        });
        return;
      }

      if (dbStatus.dbConnected && authTokenRef.current) {
        setSaving(true);
        try {
          const snapshot = await apiFetch<SyncedSnapshot>(`/criteria/${encodeURIComponent(key)}`, {
            method: 'DELETE',
          });
          applySnapshot(snapshot);
          pushToast({
            tone: 'warning',
            message: 'Kriteria dihapus dari database MySQL. Sesuaikan kembali total bobot menjadi 100%.',
          });
        } catch (err) {
          pushToast({
            tone: 'error',
            message: err instanceof Error ? err.message : 'Gagal menghapus kriteria.',
          });
        } finally {
          setSaving(false);
        }
        return;
      }

      const target = criteria.find((c) => c.key === key);
      setCriteria((prev) => prev.filter((c) => c.key !== key));
      setStudents((prev) =>
        prev.map((s) => {
          const { presetUtilities: _removed, ...rest } = s;
          const nextScores = { ...rest.scores };
          delete nextScores[key];
          return { ...rest, scores: nextScores };
        })
      );
      pushToast({
        tone: 'warning',
        message: target
          ? `Kriteria "${target.name}" dihapus. Total bobot perlu disesuaikan kembali menjadi 100%.`
          : 'Kriteria dihapus.',
      });
    },
    [apiFetch, applySnapshot, criteria, dbStatus.dbConnected, pushToast]
  );

  const addSubCriterion = useCallback(
    async (key: CriterionKey, label: string, score: number) => {
      const clampedScore = Math.max(1, Math.min(100, Math.round(score)));
      if (dbStatus.dbConnected && authTokenRef.current) {
        setSaving(true);
        try {
          const snapshot = await apiFetch<SyncedSnapshot>(`/criteria/${key}/sub-criteria`, {
            method: 'POST',
            body: JSON.stringify({ label: label.trim(), score: clampedScore }),
          });
          applySnapshot(snapshot);
          pushToast({
            tone: 'success',
            message: `Sub-kriteria "${label.trim()}" (${clampedScore}) tersimpan ke MySQL.`,
          });
        } catch (err) {
          pushToast({
            tone: 'error',
            message: err instanceof Error ? err.message : 'Gagal menambah sub-kriteria.',
          });
        } finally {
          setSaving(false);
        }
        return;
      }

      const { category, tone } = getCategoryForScore(clampedScore);
      const newItem: SubCriterion = {
        id: `${key}-${Date.now()}`,
        label: label.trim(),
        shortLabel: label.trim(),
        score: clampedScore,
        category,
        tone,
      };
      setCriteria((prev) =>
        prev.map((c) => {
          if (c.key !== key) return c;
          const nextSubs = [...c.subCriteria, newItem].sort((a, b) => b.score - a.score);
          return { ...c, subCriteria: nextSubs };
        })
      );
      pushToast({
        tone: 'success',
        message: `Sub-kriteria "${newItem.label}" (${clampedScore}) berhasil ditambahkan.`,
      });
    },
    [apiFetch, applySnapshot, dbStatus.dbConnected, pushToast]
  );

  const updateSubCriterion = useCallback(
    async (key: CriterionKey, subId: string, label: string, score: number) => {
      const clampedScore = Math.max(1, Math.min(100, Math.round(score)));
      if (dbStatus.dbConnected && authTokenRef.current) {
        setSaving(true);
        try {
          const snapshot = await apiFetch<SyncedSnapshot>(
            `/criteria/${key}/sub-criteria/${encodeURIComponent(subId)}`,
            {
              method: 'PUT',
              body: JSON.stringify({ label: label.trim(), score: clampedScore }),
            }
          );
          applySnapshot(snapshot);
          pushToast({
            tone: 'success',
            message: `Sub-kriteria "${label.trim()}" diperbarui di MySQL (${clampedScore}).`,
          });
        } catch (err) {
          pushToast({
            tone: 'error',
            message: err instanceof Error ? err.message : 'Gagal memperbarui sub-kriteria.',
          });
        } finally {
          setSaving(false);
        }
        return;
      }

      const { category, tone } = getCategoryForScore(clampedScore);
      setCriteria((prev) =>
        prev.map((c) => {
          if (c.key !== key) return c;
          const nextSubs = c.subCriteria
            .map((s) =>
              s.id === subId
                ? { ...s, label: label.trim(), shortLabel: label.trim(), score: clampedScore, category, tone }
                : s
            )
            .sort((a, b) => b.score - a.score);
          return { ...c, subCriteria: nextSubs };
        })
      );
      clearAllPresets();
      pushToast({
        tone: 'success',
        message: `Sub-kriteria "${label.trim()}" diperbarui (${clampedScore}).`,
      });
    },
    [apiFetch, applySnapshot, clearAllPresets, dbStatus.dbConnected, pushToast]
  );

  const deleteSubCriterion = useCallback(
    async (key: CriterionKey, subId: string) => {
      if (dbStatus.dbConnected && authTokenRef.current) {
        setSaving(true);
        try {
          const snapshot = await apiFetch<SyncedSnapshot>(
            `/criteria/${key}/sub-criteria/${encodeURIComponent(subId)}`,
            { method: 'DELETE' }
          );
          applySnapshot(snapshot);
          pushToast({
            tone: 'warning',
            message: 'Sub-kriteria dihapus dari database MySQL.',
          });
        } catch (err) {
          pushToast({
            tone: 'error',
            message: err instanceof Error ? err.message : 'Gagal menghapus sub-kriteria.',
          });
        } finally {
          setSaving(false);
        }
        return;
      }

      let deletedLabel = '';
      setCriteria((prev) =>
        prev.map((c) => {
          if (c.key !== key) return c;
          if (c.subCriteria.length <= 1) return c;
          const target = c.subCriteria.find((s) => s.id === subId);
          if (target) deletedLabel = target.label;
          return { ...c, subCriteria: c.subCriteria.filter((s) => s.id !== subId) };
        })
      );
      if (deletedLabel) {
        clearAllPresets();
        pushToast({
          tone: 'warning',
          message: `Sub-kriteria "${deletedLabel}" dihapus.`,
        });
      }
    },
    [apiFetch, applySnapshot, clearAllPresets, dbStatus.dbConnected, pushToast]
  );

  const saveStudent = useCallback(
    async (
      payload: Omit<StudentRecord, 'id' | 'observed' | 'presetUtilities'> & { id?: string }
    ): Promise<void> => {
      const completeDocs = isDocumentsComplete(payload.documents);
      const isEdit = Boolean(payload.id);

      if (dbStatus.dbConnected && authTokenRef.current) {
        setSaving(true);
        try {
          const endpoint = isEdit ? `/students/${encodeURIComponent(payload.id!)}` : '/students';
          const method = isEdit ? 'PUT' : 'POST';
          const res = await apiFetch<{ studentId: string; snapshot: SyncedSnapshot }>(endpoint, {
            method,
            body: JSON.stringify({
              name: payload.name.trim(),
              schedule: payload.schedule,
              documents: payload.documents,
              scores: payload.scores,
            }),
          });
          applySnapshot(res.snapshot, res.studentId);
          pushToast({
            tone: 'success',
            message: completeDocs
              ? `${payload.name.trim()} tersimpan ke MySQL & skor SMART telah dihitung.`
              : `${payload.name.trim()} tersimpan ke MySQL (Menunggu kelengkapan berkas).`,
            actionLabel: completeDocs ? 'Lihat Matriks SMART' : undefined,
            actionRoute: completeDocs ? 'smart' : undefined,
          });
        } catch (err) {
          pushToast({
            tone: 'error',
            message: err instanceof Error ? err.message : 'Gagal menyimpan calon siswa ke database.',
          });
        } finally {
          setSaving(false);
        }
        return;
      }

      const saved: StudentRecord = {
        id: payload.id ?? `siswa-${Date.now()}`,
        name: payload.name.trim(),
        schedule: payload.schedule,
        documents: payload.documents,
        scores: payload.scores,
        observed: completeDocs,
      };

      setStudents((prev) => {
        if (isEdit) {
          return prev.map((s) => (s.id === saved.id ? saved : s));
        }
        return [...prev, saved];
      });
      setSelectedStudentId(saved.id);
      pushToast({
        tone: 'success',
        message: completeDocs
          ? `${saved.name} tersimpan & skor SMART telah dihitung.`
          : `${saved.name} tersimpan (Menunggu kelengkapan berkas).`,
        actionLabel: completeDocs ? 'Lihat Matriks SMART' : undefined,
        actionRoute: completeDocs ? 'smart' : undefined,
      });
    },
    [apiFetch, applySnapshot, dbStatus.dbConnected, pushToast]
  );

  const deleteStudent = useCallback(
    async (id: string) => {
      const found = students.find((s) => s.id === id);

      if (dbStatus.dbConnected && authTokenRef.current) {
        setSaving(true);
        try {
          const snapshot = await apiFetch<SyncedSnapshot>(
            `/students/${encodeURIComponent(id)}`,
            { method: 'DELETE' }
          );
          applySnapshot(snapshot);
          pushToast({
            tone: 'warning',
            message: found
              ? `Data ${found.name} telah dihapus dari database MySQL.`
              : 'Data calon siswa telah dihapus dari database MySQL.',
          });
        } catch (err) {
          pushToast({
            tone: 'error',
            message: err instanceof Error ? err.message : 'Gagal menghapus calon siswa dari database.',
          });
        } finally {
          setSaving(false);
        }
        return;
      }

      setStudents((prev) => prev.filter((s) => s.id !== id));
      if (selectedStudentId === id) {
        setSelectedStudentId(null);
      }
      if (found) {
        pushToast({
          tone: 'warning',
          message: `Data ${found.name} telah dihapus.`,
        });
      }
    },
    [apiFetch, applySnapshot, dbStatus.dbConnected, pushToast, selectedStudentId, students]
  );

  const recalculateAll = useCallback(async () => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    if (dbStatus.dbConnected && authTokenRef.current) {
      setSaving(true);
      try {
        const snapshot = await apiFetch<SyncedSnapshot>('/smart/recalculate', {
          method: 'POST',
        });
        applySnapshot(snapshot);
        setLastRecalculatedAt(timeStr);
        const totalW = getTotalWeight(snapshot.criteria);
        pushToast({
          tone: totalW === 100 ? 'success' : 'warning',
          message:
            totalW === 100
              ? `Semua data dihitung ulang & disimpan ke MySQL pada ${timeStr}.`
              : `Dihitung ulang di MySQL dengan normalisasi proporsional (total bobot ${totalW}%).`,
        });
      } catch (err) {
        pushToast({
          tone: 'error',
          message: err instanceof Error ? err.message : 'Gagal menghitung ulang data SMART.',
        });
      } finally {
        setSaving(false);
      }
      return;
    }

    clearAllPresets();
    setLastRecalculatedAt(timeStr);
    const totalW = getTotalWeight(criteria);
    pushToast({
      tone: totalW === 100 ? 'success' : 'warning',
      message:
        totalW === 100
          ? `Semua data berhasil dihitung ulang dengan rumus u(ai) = Σ (wj × ui(ai)) pada ${timeStr}.`
          : `Dihitung ulang dengan normalisasi proporsional (total bobot saat ini ${totalW}%).`,
    });
  }, [apiFetch, applySnapshot, clearAllPresets, criteria, dbStatus.dbConnected, pushToast]);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (dbStatus.dbConnected && authTokenRef.current) {
      try {
        await apiFetch('/notifications/read-all', { method: 'POST' });
      } catch {
        // non-blocking
      }
    }
  }, [apiFetch, dbStatus.dbConnected]);

  const resetDemoData = useCallback(() => {
    if (dbStatus.dbConnected) {
      void syncWithDatabase(false);
      return;
    }
    setCriteria(INITIAL_CRITERIA);
    setStudents(INITIAL_STUDENTS);
    setSelectedStudentId('siswa-2');
    setLastRecalculatedAt(null);
    setNotifications(INITIAL_NOTIFICATIONS);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.criteria);
      window.localStorage.removeItem(STORAGE_KEYS.students);
    } catch {
      // ignore
    }
    pushToast({
      tone: 'info',
      message: 'Data kembali ke kondisi awal TA 2026/2027.',
    });
  }, [dbStatus.dbConnected, pushToast, syncWithDatabase]);

  const askDashboardAi = useCallback(
    async (
      message: string,
      history: Array<{ role: 'user' | 'model'; text: string }>
    ): Promise<{ reply: string; toolsUsed: string[]; readOnly: boolean }> => {
      if (!dbStatus.dbConnected) {
        throw new Error(
          'Chatbot AI membutuhkan koneksi database MySQL aktif agar dapat membaca data secara langsung.'
        );
      }
      return apiFetch<{ reply: string; toolsUsed: string[]; readOnly: boolean }>('/chat', {
        method: 'POST',
        body: JSON.stringify({ message, history }),
      });
    },
    [apiFetch, dbStatus.dbConnected]
  );

  const totalWeight = useMemo(() => getTotalWeight(criteria), [criteria]);
  const normalizedWeights = useMemo(() => getNormalizedWeights(criteria), [criteria]);
  const computedStudents = useMemo(
    () => computeAllStudents(students, criteria),
    [students, criteria]
  );
  const rankedStudents = useMemo(
    () =>
      computedStudents
        .filter((s) => s.totalScore !== null)
        .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)),
    [computedStudents]
  );
  const publicEntries = useMemo<PublicLookupEntry[]>(() => {
    if (dbStatus.dbConnected && serverPublicEntries !== null && session?.role === 'parent') {
      return serverPublicEntries;
    }
    return computedStudents.map((row) => ({
      id: row.student.id,
      name: row.student.name,
      classGroup: row.classGroup,
    }));
  }, [computedStudents, dbStatus.dbConnected, serverPublicEntries, session?.role]);
  const cohortStats = useMemo(
    () => computeCohortStats(computedStudents, settings.totalQuota),
    [computedStudents, settings.totalQuota]
  );
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value: SpkContextValue = {
    route,
    navDirection,
    navigate,
    session,
    dbStatus,
    saving,
    login,
    claimAdminSetup,
    createStaffAccount,
    syncWithDatabase,
    enterParentPortal,
    switchRole,
    logout,
    settings,
    criteria,
    totalWeight,
    normalizedWeights,
    addCriterion,
    deleteCriterion,
    updateCriterionWeight,
    addSubCriterion,
    updateSubCriterion,
    deleteSubCriterion,
    students,
    computedStudents,
    rankedStudents,
    publicEntries,
    cohortStats,
    selectedStudentId,
    setSelectedStudentId,
    saveStudent,
    deleteStudent,
    recalculateAll,
    lastRecalculatedAt,
    notifications,
    unreadCount,
    markAllNotificationsRead,
    toasts,
    pushToast,
    dismissToast,
    resetDemoData,
    askDashboardAi,
  };

  return <SpkContext.Provider value={value}>{children}</SpkContext.Provider>;
}

export function useSpk(): SpkContextValue {
  const ctx = useContext(SpkContext);
  if (!ctx) throw new Error('useSpk must be used inside SpkProvider');
  return ctx;
}
