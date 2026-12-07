import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  INITIAL_CRITERIA,
  INITIAL_NOTIFICATIONS,
  INITIAL_STUDENTS,
} from '../data/initialData';
import type {
  AppNotification,
  CohortStats,
  ComputedStudent,
  Criterion,
  CriterionKey,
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
  session: 'spk_psb_session_v1',
};

const VALID_ROUTES: RouteId[] = [
  'login',
  'dashboard',
  'students',
  'schedule',
  'criteria',
  'smart',
  'ranking',
];

function getRouteIndex(r: RouteId): number {
  const idx = VALID_ROUTES.indexOf(r);
  return idx === -1 ? 0 : idx;
}

function readHashRoute(): RouteId | null {
  const hash = window.location.hash.replace(/^#\/?/, '').trim() as RouteId;
  return VALID_ROUTES.includes(hash) ? hash : null;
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

interface SpkContextValue {
  route: RouteId;
  navDirection: 1 | -1;
  navigate: (to: RouteId) => void;
  session: UserSession | null;
  login: (role: UserRole, email: string, remember: boolean) => void;
  enterParentPortal: () => void;
  switchRole: (role: UserRole) => void;
  logout: () => void;

  criteria: Criterion[];
  totalWeight: number;
  normalizedWeights: Record<CriterionKey, number>;
  updateCriterionWeight: (key: CriterionKey, weight: number) => void;
  addSubCriterion: (key: CriterionKey, label: string, score: number) => void;
  updateSubCriterion: (key: CriterionKey, subId: string, label: string, score: number) => void;
  deleteSubCriterion: (key: CriterionKey, subId: string) => void;

  students: StudentRecord[];
  computedStudents: ComputedStudent[];
  rankedStudents: ComputedStudent[];
  cohortStats: CohortStats;
  selectedStudentId: string | null;
  setSelectedStudentId: (id: string | null) => void;
  saveStudent: (record: Omit<StudentRecord, 'id' | 'observed' | 'presetUtilities'> & { id?: string }) => StudentRecord;
  deleteStudent: (id: string) => void;
  recalculateAll: () => void;
  lastRecalculatedAt: string | null;

  notifications: AppNotification[];
  unreadCount: number;
  markAllNotificationsRead: () => void;

  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  resetDemoData: () => void;
}

const SpkContext = createContext<SpkContextValue | null>(null);

export function SpkProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<UserSession | null>(() =>
    loadFromStorage<UserSession | null>(STORAGE_KEYS.session, null)
  );

  const [route, setRoute] = useState<RouteId>(() => {
    const hash = readHashRoute();
    if (hash) return hash;
    const saved = loadFromStorage<UserSession | null>(STORAGE_KEYS.session, null);
    if (saved) return saved.role === 'parent' ? 'ranking' : 'dashboard';
    return 'login';
  });

  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const routeRef = useRef<RouteId>(route);
  routeRef.current = route;

  const [criteria, setCriteria] = useState<Criterion[]>(() =>
    loadFromStorage<Criterion[]>(STORAGE_KEYS.criteria, INITIAL_CRITERIA)
  );

  const [students, setStudents] = useState<StudentRecord[]>(() =>
    loadFromStorage<StudentRecord[]>(STORAGE_KEYS.students, INITIAL_STUDENTS)
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>('siswa-2');
  const [lastRecalculatedAt, setLastRecalculatedAt] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Persist criteria & students
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.criteria, JSON.stringify(criteria));
    } catch {
      // ignore storage quota errors
    }
  }, [criteria]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(students));
    } catch {
      // ignore storage quota errors
    }
  }, [students]);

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
      students: 'Data Calon Siswa — SPK-PSB SD Luqman Al-Hakim Surabaya',
      schedule: 'Jadwal Observasi — SPK-PSB SD Luqman Al-Hakim Surabaya',
      criteria: 'Master Kriteria & Pembobotan SMART — SPK-PSB SD Luqman Al-Hakim Surabaya',
      smart: 'Perhitungan Metode SMART — SPK-PSB SD Luqman Al-Hakim Surabaya',
      ranking: 'Hasil Perankingan & Penempatan Kelas — SPK-PSB SD Luqman Al-Hakim Surabaya',
    };
    document.title = titles[route];
  }, [route]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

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

  const login = useCallback(
    (role: UserRole, email: string, remember: boolean) => {
      const nextSession = buildSessionForRole(role, email);
      setSession(nextSession);
      try {
        if (remember) {
          window.localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(nextSession));
        } else {
          window.localStorage.removeItem(STORAGE_KEYS.session);
        }
      } catch {
        // ignore
      }
      navigate('dashboard');
      pushToast({
        tone: 'success',
        message: `Selamat datang, ${nextSession.displayName}.`,
      });
    },
    [navigate, pushToast]
  );

  const enterParentPortal = useCallback(() => {
    const parentSession = buildSessionForRole('parent');
    setSession(parentSession);
    navigate('ranking');
  }, [navigate]);

  const switchRole = useCallback(
    (role: UserRole) => {
      const nextSession = buildSessionForRole(role);
      setSession(nextSession);
      try {
        window.localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(nextSession));
      } catch {
        // ignore
      }
      if (role === 'parent') {
        navigate('ranking');
      }
      pushToast({
        tone: 'info',
        message: `Peran aktif diubah ke ${nextSession.displayName}.`,
      });
    },
    [navigate, pushToast]
  );

  const logout = useCallback(() => {
    setSession(null);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.session);
    } catch {
      // ignore
    }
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
    (key: CriterionKey, weight: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(weight * 10) / 10));
      setCriteria((prev) => prev.map((c) => (c.key === key ? { ...c, weight: clamped } : c)));
      clearAllPresets();
      pushToast({
        tone: 'success',
        message: `Bobot kriteria berhasil diperbarui menjadi ${clamped}%. Skor SMART disesuaikan otomatis.`,
      });
    },
    [clearAllPresets, pushToast]
  );

  const addSubCriterion = useCallback(
    (key: CriterionKey, label: string, score: number) => {
      const clampedScore = Math.max(1, Math.min(100, Math.round(score)));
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
    [pushToast]
  );

  const updateSubCriterion = useCallback(
    (key: CriterionKey, subId: string, label: string, score: number) => {
      const clampedScore = Math.max(1, Math.min(100, Math.round(score)));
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
    [clearAllPresets, pushToast]
  );

  const deleteSubCriterion = useCallback(
    (key: CriterionKey, subId: string) => {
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
    [clearAllPresets, pushToast]
  );

  const saveStudent = useCallback(
    (
      payload: Omit<StudentRecord, 'id' | 'observed' | 'presetUtilities'> & { id?: string }
    ): StudentRecord => {
      const completeDocs = isDocumentsComplete(payload.documents);
      const isEdit = Boolean(payload.id);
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
      return saved;
    },
    [pushToast]
  );

  const deleteStudent = useCallback(
    (id: string) => {
      const found = students.find((s) => s.id === id);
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
    [students, selectedStudentId, pushToast]
  );

  const recalculateAll = useCallback(() => {
    clearAllPresets();
    const now = new Date();
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLastRecalculatedAt(timeStr);
    const totalW = getTotalWeight(criteria);
    pushToast({
      tone: totalW === 100 ? 'success' : 'warning',
      message:
        totalW === 100
          ? `Semua data berhasil dihitung ulang dengan rumus u(ai) = Σ (wj × ui(ai)) pada ${timeStr}.`
          : `Dihitung ulang dengan normalisasi proporsional (total bobot saat ini ${totalW}%).`,
    });
  }, [clearAllPresets, criteria, pushToast]);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const resetDemoData = useCallback(() => {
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
  }, [pushToast]);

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
  const cohortStats = useMemo(() => computeCohortStats(computedStudents), [computedStudents]);
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value: SpkContextValue = {
    route,
    navDirection,
    navigate,
    session,
    login,
    enterParentPortal,
    switchRole,
    logout,
    criteria,
    totalWeight,
    normalizedWeights,
    updateCriterionWeight,
    addSubCriterion,
    updateSubCriterion,
    deleteSubCriterion,
    students,
    computedStudents,
    rankedStudents,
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
  };

  return <SpkContext.Provider value={value}>{children}</SpkContext.Provider>;
}

export function useSpk(): SpkContextValue {
  const ctx = useContext(SpkContext);
  if (!ctx) throw new Error('useSpk must be used inside SpkProvider');
  return ctx;
}
