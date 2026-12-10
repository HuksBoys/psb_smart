/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AppShell } from './components/AppShell';
import { ToastStack } from './components/ToastStack';
import { SpkProvider, useSpk } from './context/SpkContext';
import { DashboardPage } from './pages/DashboardPage';
import { DataCalonSiswaPage } from './pages/DataCalonSiswaPage';
import { HasilRankingPage } from './pages/HasilRankingPage';
import { LoginPage } from './pages/LoginPage';
import { MasterKriteriaPage } from './pages/MasterKriteriaPage';
import { PerhitunganSmartPage } from './pages/PerhitunganSmartPage';
import type { RouteId } from './types/spk';

const SHELL_EASE = [0.22, 1, 0.36, 1] as const;

const PAGE_META: Record<
  Exclude<RouteId, 'login'>,
  { title: string; subtitle: string; showDashboardTools?: boolean }
> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Ringkasan seleksi penerimaan siswa baru & metode SMART SD Luqman Al-Hakim',
    showDashboardTools: true,
  },
  students: {
    title: 'Data Calon Siswa, Berkas & Jadwal Observasi',
    subtitle: 'Kelola biodata, jadwal observasi, verifikasi berkas digital, dan penilaian kriteria SMART',
  },
  criteria: {
    title: 'Master Kriteria & Pembobotan SMART',
    subtitle: 'Kalibrasi bobot kriteria dan rentang nilai konversi sub-kriteria',
  },
  smart: {
    title: 'Detail Perhitungan Metode SMART',
    subtitle: 'Matriks nilai konversi kriteria, normalisasi bobot, dan kalkulasi nilai utility akhir',
  },
  ranking: {
    title: 'Hasil Perankingan & Penempatan Kelas',
    subtitle: 'Peringkat akhir calon siswa berdasarkan skor SMART dan ambang batas kelas A–D',
  },
};

function ActiveScreen() {
  const { route, navDirection, session, dbStatus } = useSpk();

  const mustAuthenticate = dbStatus.dbConnected && !session && route !== 'ranking';
  const isLogin = route === 'login' || mustAuthenticate;
  // Parent portal session is scoped to the public ranking & schedule view
  const effectiveWorkspaceRoute: Exclude<RouteId, 'login'> =
    session?.role === 'parent'
      ? 'ranking'
      : route === 'login'
      ? 'dashboard'
      : route;

  const meta =
    session?.role === 'parent'
      ? {
          title: 'Cek Jadwal & Hasil Seleksi PSB',
          subtitle: 'Portal Informasi Resmi Orang Tua — SD Luqman Al-Hakim Surabaya',
        }
      : PAGE_META[effectiveWorkspaceRoute];

  const renderWorkspacePage = () => {
    switch (effectiveWorkspaceRoute) {
      case 'dashboard':
        return <DashboardPage />;
      case 'students':
        return <DataCalonSiswaPage />;
      case 'criteria':
        return <MasterKriteriaPage />;
      case 'smart':
        return <PerhitunganSmartPage />;
      case 'ranking':
        return <HasilRankingPage />;
    }
  };

  return (
    <div className="min-h-screen bg-surface overflow-x-clip">
      <AnimatePresence mode="wait" initial={false}>
        {isLogin ? (
          <motion.div
            key="login-shell"
            initial={{ opacity: 0, x: -32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22, ease: SHELL_EASE }}
          >
            <LoginPage />
          </motion.div>
        ) : (
          <motion.div
            key="app-shell"
            initial={{ opacity: 0, x: navDirection * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.22, ease: SHELL_EASE }}
          >
            <AppShell
              title={meta.title}
              subtitle={meta.subtitle}
              showDashboardTools={meta.showDashboardTools}
            >
              {renderWorkspacePage()}
            </AppShell>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SpkProvider>
        <ActiveScreen />
        <ToastStack />
      </SpkProvider>
    </MotionConfig>
  );
}
