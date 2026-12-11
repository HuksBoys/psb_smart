import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { buildSessionForRole, useSpk } from '../context/SpkContext';
import { ACADEMIC_YEAR, SCHOOL_NAME } from '../data/initialData';
import type { RouteId, UserRole } from '../types/spk';
import { Icon } from './Icon';

const SLIDE_EASE = [0.22, 1, 0.36, 1] as const;

const headerSlideVariants = {
  enter: (dir: 1 | -1) => ({ opacity: 0, x: dir * 16 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: 1 | -1) => ({ opacity: 0, x: dir * -14 }),
};

const pageSlideVariants = {
  enter: (dir: 1 | -1) => ({ opacity: 0, x: dir * 36 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: 1 | -1) => ({ opacity: 0, x: dir * -28 }),
};

interface NavItem {
  id: RouteId;
  label: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid_view' },
  { id: 'students', label: 'Data Siswa & Jadwal', icon: 'group' },
  { id: 'criteria', label: 'Master Kriteria & Bobot', icon: 'tune' },
  { id: 'smart', label: 'Perhitungan SMART', icon: 'calculate' },
  { id: 'ranking', label: 'Hasil Ranking & Kelas', icon: 'leaderboard' },
];

interface AppShellProps {
  title: string;
  subtitle: string;
  showDashboardTools?: boolean;
  children: React.ReactNode;
}

export function AppShell({
  title,
  subtitle,
  showDashboardTools = false,
  children,
}: AppShellProps) {
  const {
    route,
    navDirection,
    navigate,
    session,
    dbStatus,
    saving,
    settings,
    syncWithDatabase,
    createStaffAccount,
    logout,
    switchRole,
    computedStudents,
    criteria,
    setSelectedStudentId,
    notifications,
    unreadCount,
    markAllNotificationsRead,
    resetDemoData,
  } = useSpk();

  const activeSession = session ?? buildSessionForRole('admin');
  const isParent = activeSession.role === 'parent';

  const visibleNavItems = isParent
    ? NAV_ITEMS.filter((item) => item.id === 'ranking')
    : NAV_ITEMS;

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffEmail, setStaffEmail] = useState('panitia.psb@luqmanalhakim.sch.id');
  const [staffName, setStaffName] = useState('Staff Panitia PSB');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffError, setStaffError] = useState('');

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  // Close popovers on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(target)) setUserMenuOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setUserMenuOpen(false);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { students: [], criteria: [] };
    const matchedStudents = computedStudents.filter(
      (s) =>
        s.student.name.toLowerCase().includes(q) ||
        s.classGroup.toLowerCase().includes(q) ||
        s.statusBerkas.toLowerCase().includes(q)
    );
    const matchedCriteria = criteria.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.subCriteria.some((sub) => sub.label.toLowerCase().includes(q))
    );
    return { students: matchedStudents.slice(0, 5), criteria: matchedCriteria.slice(0, 4) };
  }, [searchQuery, computedStudents, criteria]);

  const handleSelectNav = (id: RouteId) => {
    setMobileNavOpen(false);
    navigate(id);
  };

  return (
    <div className="flex min-h-screen bg-surface text-on-surface font-body print:block print:bg-white print:text-black">
      {/* Compact Icon-Rail Left Sidebar (Desktop - Internal Staff/Admin Only) */}
      {!isParent && (
        <aside className="no-print hidden md:flex w-[72px] shrink-0 bg-surface-container-lowest border-r border-outline-variant flex-col items-center justify-between py-gutter-md min-h-screen sticky top-0 h-screen z-30">
          <div className="flex flex-col items-center gap-gutter-lg">
            {/* School Brand Mark */}
            <button
              type="button"
              onClick={() => handleSelectNav('dashboard')}
              title={`SPK-PSB ${settings.schoolName || SCHOOL_NAME}`}
              aria-label={`SPK-PSB ${settings.schoolName || SCHOOL_NAME}`}
              className="w-10 h-10 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-center text-primary hover:border-primary/50 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Icon name="school" filled className="text-[22px]" />
            </button>

            {/* Navigation Icon Rail */}
            <nav aria-label="Menu Utama" className="flex flex-col items-center gap-2">
              {visibleNavItems.map((item) => {
                const isActive = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={item.label}
                    title={item.label}
                    className={
                      isActive
                        ? 'relative w-10 h-10 rounded-xl text-on-primary flex items-center justify-center transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
                        : 'relative w-10 h-10 rounded-xl text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface flex items-center justify-center transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
                    }
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-xl bg-primary shadow-sm"
                        aria-hidden="true"
                      />
                    )}
                    <Icon name={item.icon} filled={isActive} className="relative z-10 text-[20px]" />
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Sign Out */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={logout}
              aria-label="Keluar Sistem"
              title="Keluar Sistem"
              className="w-10 h-10 rounded-xl text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface flex items-center justify-center transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Icon name="logout" className="text-[20px]" />
            </button>
          </div>
        </aside>
      )}

      {/* Mobile Drawer Overlay (Internal Staff/Admin Only) */}
      <AnimatePresence>
        {!isParent && mobileNavOpen && (
          <div className="no-print fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/65"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: SLIDE_EASE }}
              className="relative z-10 w-64 max-w-[82vw] bg-surface-container-lowest border-r border-outline-variant flex flex-col justify-between p-4 h-full"
            >
              <div className="flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                      <Icon name="school" filled className="text-[20px]" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-label text-label-sm text-primary uppercase tracking-wider truncate">
                        SPK-PSB SMART
                      </p>
                      <p className="font-title text-body-sm text-on-surface truncate">
                        SDN 78/IV Jambi
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    aria-label="Tutup menu"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                  >
                    <Icon name="close" className="text-[20px]" />
                  </button>
                </div>

                <nav aria-label="Menu Utama Seluler" className="flex flex-col gap-1.5">
                  {visibleNavItems.map((item) => {
                    const isActive = route === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectNav(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={
                          isActive
                            ? 'relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-on-primary font-label text-label-md text-left'
                            : 'relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-body text-body-md text-left transition-colors'
                        }
                      >
                        {isActive && (
                          <motion.span
                            layoutId="mobile-nav-indicator"
                            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                            className="absolute inset-0 rounded-xl bg-primary"
                            aria-hidden="true"
                          />
                        )}
                        <Icon name={item.icon} filled={isActive} className="relative z-10 text-[20px]" />
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-body text-body-md transition-colors"
              >
                <Icon name="logout" className="text-[20px]" />
                <span>{isParent ? 'Kembali ke Login' : 'Keluar Sistem'}</span>
              </button>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-clip print:overflow-visible">
        {/* Top Bar */}
        <header className="no-print min-h-[72px] px-4 sm:px-gutter-lg py-3 flex items-center justify-between gap-gutter-md shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {isParent ? (
              <div className="w-10 h-10 rounded-xl bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-primary shrink-0">
                <Icon name="school" filled className="text-[20px]" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Buka menu navigasi"
                className="md:hidden w-10 h-10 rounded-xl bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface shrink-0"
              >
                <Icon name="menu" className="text-[20px]" />
              </button>
            )}
            <div className="min-w-0 overflow-hidden">
              <AnimatePresence mode="wait" initial={false} custom={navDirection}>
                <motion.div
                  key={route}
                  custom={navDirection}
                  variants={headerSlideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.16, ease: SLIDE_EASE }}
                  className="flex flex-col min-w-0"
                >
                  <h1 className="font-headline text-headline-md text-on-surface truncate">
                    {title}
                  </h1>
                  <p className="font-body text-body-sm text-on-surface-variant truncate">
                    {subtitle}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Search Input (Dashboard only, faithful to Stitch HTML) */}
            {showDashboardTools && !isParent && (
              <div ref={searchRef} className="relative hidden lg:block">
                <label className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant focus-within:border-primary/70 text-on-surface-variant w-60 transition-colors">
                  <Icon name="search" className="text-[16px] shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchOpen(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    placeholder="Cari calon siswa atau kriteria..."
                    aria-label="Cari calon siswa atau kriteria"
                    className="w-full bg-transparent text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Bersihkan pencarian"
                      className="text-on-surface-variant hover:text-on-surface"
                    >
                      <Icon name="close" className="text-[14px]" />
                    </button>
                  )}
                </label>

                {searchOpen && searchQuery.trim().length > 0 && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl bg-surface-container-lowest border border-outline-variant shadow-xl p-2 z-40">
                    {searchResults.students.length === 0 && searchResults.criteria.length === 0 ? (
                      <p className="px-3 py-4 text-center font-body text-body-sm text-on-surface-variant">
                        Tidak ditemukan hasil untuk &ldquo;{searchQuery}&rdquo;.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {searchResults.students.length > 0 && (
                          <div>
                            <p className="px-2.5 py-1 font-label text-label-sm text-on-surface-variant">
                              Calon Siswa
                            </p>
                            {searchResults.students.map((item) => (
                              <button
                                key={item.student.id}
                                type="button"
                                onClick={() => {
                                  setSelectedStudentId(item.student.id);
                                  setSearchOpen(false);
                                  setSearchQuery('');
                                  navigate('students');
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-surface-container-low text-left transition-colors"
                              >
                                <span className="font-body text-body-sm text-on-surface font-medium">
                                  {item.student.name}
                                </span>
                                <span className="font-mono text-label-sm text-primary tabular-nums">
                                  {item.totalScore !== null
                                    ? `${item.totalScore.toFixed(1)} · ${item.classGroup}`
                                    : item.statusBerkas}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                        {searchResults.criteria.length > 0 && (
                          <div className={searchResults.students.length > 0 ? 'pt-1 border-t border-outline-variant' : ''}>
                            <p className="px-2.5 py-1 font-label text-label-sm text-on-surface-variant">
                              Kriteria SMART
                            </p>
                            {searchResults.criteria.map((c) => (
                              <button
                                key={c.key}
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchQuery('');
                                  navigate('criteria');
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-surface-container-low text-left transition-colors"
                              >
                                <span className="font-body text-body-sm text-on-surface">
                                  {c.code}: {c.name}
                                </span>
                                <span className="font-mono text-label-sm text-on-surface-variant tabular-nums">
                                  {c.weight}%
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Academic Year Chip */}
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface">
              <Icon name="event" className="text-[16px] text-primary" />
              <span className="font-label text-label-md whitespace-nowrap">
                {settings.academicYear || ACADEMIC_YEAR}
              </span>
            </div>

            {/* Notification Bell (Dashboard only, faithful to Stitch HTML) */}
            {showDashboardTools && !isParent && (
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  aria-label="Notifikasi"
                  aria-expanded={notifOpen}
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative w-9 h-9 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-outline flex items-center justify-center transition-colors"
                >
                  <Icon name="notifications" className="text-[18px]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-primary text-on-primary font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl bg-surface-container-lowest border border-outline-variant shadow-xl p-3 z-40 flex flex-col gap-2">
                    <div className="flex items-center justify-between pb-2 border-b border-outline-variant">
                      <span className="font-headline text-title-md text-on-surface">
                        Notifikasi PSB
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="font-label text-label-sm text-primary hover:underline"
                        >
                          Tandai dibaca
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(n.route);
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                            n.read
                              ? 'bg-surface-container-lowest border-transparent hover:bg-surface-container-low'
                              : 'bg-surface-container-low border-outline-variant hover:border-primary/40'
                          }`}
                        >
                          <p className="font-label text-label-md text-on-surface">
                            {n.title}
                          </p>
                          <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                            {n.detail}
                          </p>
                          <p className="font-body text-[11px] text-on-surface-variant/80 mt-1">
                            {n.time}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Active Role Badge & Menu (Locked to read-only badge + Kembali ke Login for Portal Orang Tua) */}
            {isParent ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface">
                  <span className="w-6 h-6 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <span className="font-label text-label-sm">OT</span>
                  </span>
                  <span className="font-label text-label-md whitespace-nowrap">
                    Portal Orang Tua
                  </span>
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low transition-colors whitespace-nowrap"
                >
                  <Icon name="arrow_back" className="text-[16px]" />
                  <span className="font-label text-label-md">Kembali ke Login</span>
                </button>
              </div>
            ) : (
              <div ref={userRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-expanded={userMenuOpen}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-outline text-on-surface transition-colors"
                >
                  <span className="w-6 h-6 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <span className="font-label text-label-sm">{activeSession.initials}</span>
                  </span>
                  <span className="hidden sm:inline font-label text-label-md whitespace-nowrap">
                    {activeSession.displayName}
                  </span>
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-xl bg-surface-container-lowest border border-outline-variant shadow-xl p-2 z-40 flex flex-col gap-1">
                    <div className="px-2.5 py-2 border-b border-outline-variant">
                      <p className="font-label text-label-md text-on-surface">
                        {activeSession.displayName}
                      </p>
                      <p className="font-body text-body-sm text-on-surface-variant truncate">
                        {activeSession.email}
                      </p>
                    </div>

                    <p className="px-2.5 pt-1.5 pb-0.5 font-label text-label-sm text-on-surface-variant">
                      Ganti Peran
                    </p>
                    {(['admin', 'staff', 'parent'] as UserRole[]).map((roleOption) => {
                      const labels: Record<UserRole, string> = {
                        admin: 'Administrator',
                        staff: 'Staff Panitia PSB',
                        parent: 'Portal Orang Tua',
                      };
                      const active = activeSession.role === roleOption;
                      return (
                        <button
                          key={roleOption}
                          type="button"
                          onClick={() => {
                            switchRole(roleOption);
                            setUserMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg font-body text-body-sm transition-colors ${
                            active
                              ? 'bg-primary-container text-on-primary-container font-medium'
                              : 'text-on-surface hover:bg-surface-container-low'
                          }`}
                        >
                          <span>{labels[roleOption]}</span>
                          {active && <Icon name="check" className="text-[16px]" />}
                        </button>
                      );
                    })}

                    <div className="mt-1 pt-1 border-t border-outline-variant flex flex-col gap-1">
                      {dbStatus.dbConnected && (
                        <button
                          type="button"
                          disabled={dbStatus.syncing}
                          onClick={() => {
                            setUserMenuOpen(false);
                            void syncWithDatabase(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-body text-body-sm text-on-surface hover:bg-surface-container-low transition-colors disabled:opacity-60"
                        >
                          <Icon name="sync" className="text-[16px] text-primary" />
                          <span>{dbStatus.syncing ? 'Menyinkronkan...' : 'Sinkronkan Database'}</span>
                        </button>
                      )}
                      {dbStatus.dbConnected && activeSession.role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setStaffError('');
                            setStaffPassword('');
                            setStaffModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-body text-body-sm text-on-surface hover:bg-surface-container-low transition-colors"
                        >
                          <Icon name="manage_accounts" className="text-[16px] text-primary" />
                          <span>Kelola Akun Staff</span>
                        </button>
                      )}
                      {!dbStatus.dbConnected && (
                        <button
                          type="button"
                          onClick={() => {
                            resetDemoData();
                            setUserMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-body text-body-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors"
                        >
                          <Icon name="restart_alt" className="text-[16px]" />
                          <span>Reset Data Awal</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-body text-body-sm text-on-error-container hover:bg-error-container transition-colors"
                      >
                        <Icon name="logout" className="text-[16px]" />
                        <span>Keluar Sistem</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Main View Content with Directional Slide Animation */}
        <div className="flex-1 flex flex-col min-w-0">
          <AnimatePresence mode="wait" initial={false} custom={navDirection}>
            <motion.div
              key={route}
              custom={navDirection}
              variants={pageSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.21, ease: SLIDE_EASE }}
              className="flex-1 flex flex-col min-w-0"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Admin-Only Staff Account Modal */}
      {staffModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setStaffModalOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!staffEmail.trim() || !staffEmail.includes('@')) {
                setStaffError('Masukkan alamat email staff yang valid.');
                return;
              }
              if (staffPassword.length < 8) {
                setStaffError('Kata sandi staff minimal 8 karakter.');
                return;
              }
              setStaffError('');
              const res = await createStaffAccount(
                staffEmail.trim(),
                staffPassword,
                staffName.trim()
              );
              if (res.ok) {
                setStaffModalOpen(false);
                setStaffPassword('');
              } else {
                setStaffError(res.error || 'Gagal menyimpan akun staff.');
              }
            }}
            className="relative z-10 w-full max-w-md rounded-xl bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="staff-modal-title" className="font-headline text-title-lg text-on-surface">
                  Kelola Akun Staff Panitia PSB
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                  Buat atau perbarui akun masuk Staff Panitia PSB langsung di database MySQL.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                aria-label="Tutup dialog"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Nama Tampilan</span>
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Staff Panitia PSB"
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Email Staff</span>
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="panitia.psb@luqmanalhakim.sch.id"
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Password Baru (min. 8 karakter)
              </span>
              <input
                type="password"
                required
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="Masukkan kata sandi staff"
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>

            {staffError && (
              <div
                role="alert"
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-error-container text-on-error-container text-body-sm"
              >
                <Icon name="error" className="text-[16px] shrink-0" />
                <span>{staffError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:opacity-95 disabled:opacity-60 transition-opacity"
              >
                {saving ? 'Menyimpan...' : 'Simpan Akun Staff'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
