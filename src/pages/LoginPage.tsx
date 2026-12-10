import { motion } from 'motion/react';
import React, { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { useSpk } from '../context/SpkContext';
import { LOGIN_HERO_IMAGE, SCHOOL_NAME, TOTAL_QUOTA } from '../data/initialData';

export function LoginPage() {
  const { login, claimAdminSetup, enterParentPortal, pushToast, dbStatus, saving, settings } =
    useSpk();

  const [role, setRole] = useState<'admin' | 'staff'>('admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [formError, setFormError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  // Pre-fill demo credentials only when running in local preview mode (without MySQL)
  useEffect(() => {
    if (dbStatus.checked && !dbStatus.dbConnected && dbStatus.mode === 'local' && !password) {
      setPassword('luqman2026psb');
    }
    if (dbStatus.dbConnected && password === 'luqman2026psb') {
      setPassword('');
    }
  }, [dbStatus.checked, dbStatus.dbConnected, dbStatus.mode]);

  const isFirstRunSetup = dbStatus.dbConnected && dbStatus.requiresSetup;

  const handleRoleSwitch = (nextRole: 'admin' | 'staff') => {
    setRole(nextRole);
    setFormError('');
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setFormError('Masukkan alamat email administrator yang valid.');
      return;
    }
    if (password.length < 8) {
      setFormError('Kata sandi administrator minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setFormError('');
    const result = await claimAdminSetup(email.trim(), password);
    if (!result.ok) {
      setFormError(result.error || 'Gagal mengaktifkan akun admin.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setFormError('Silakan masukkan email/username dan password terlebih dahulu.');
      return;
    }
    setFormError('');
    const result = await login(role, email.trim(), password, rememberMe);
    if (!result.ok) {
      setFormError(result.error || 'Email atau password tidak sesuai.');
    }
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = resetEmail.trim() || email;
    setForgotOpen(false);
    setResetEmail('');
    pushToast({
      tone: 'info',
      message: dbStatus.dbConnected
        ? `Silakan hubungi Administrator sistem untuk mengatur ulang kata sandi ${target}.`
        : `Tautan pengaturan ulang kata sandi telah dikirim ke ${target}.`,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 min-h-screen bg-surface text-on-surface font-body">
      {/* Left Side: Dark Obsidian Login Card */}
      <main className="flex items-center justify-center p-gutter-lg lg:p-gutter-xl bg-surface">
        <div className="w-full max-w-[460px] bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          {/* School Emblem & Header */}
          <header className="flex flex-col gap-gutter-md">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                <Icon name="school" filled className="text-[26px]" />
              </div>
              <div>
                <p className="font-label text-label-md text-primary uppercase tracking-wider">
                  SPK-PSB Metode SMART
                </p>
                <p className="font-title text-title-md text-on-surface">
                  {settings.schoolName || SCHOOL_NAME}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-headline-lg text-on-surface text-balance">
                {isFirstRunSetup
                  ? 'Aktivasi Akun Administrator Pertama'
                  : 'Selamat Datang di Sistem PSB & SPK SMART'}
              </h1>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                {isFirstRunSetup
                  ? 'Database MySQL sudah terhubung. Buat kata sandi Administrator untuk mengunci dan mengelola sistem.'
                  : 'Masuk untuk mengelola seleksi penerimaan siswa baru'}
              </p>
            </div>
          </header>

          {dbStatus.mode === 'error' && dbStatus.error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-error-container text-on-error-container text-body-sm"
            >
              <Icon name="error" className="text-[18px] shrink-0 mt-0.5" />
              <span>{dbStatus.error}</span>
            </div>
          )}

          {isFirstRunSetup ? (
            /* One-time First-Run Admin Setup Form */
            <form onSubmit={handleSetupSubmit} className="flex flex-col gap-gutter-md" noValidate>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Email Administrator
                </span>
                <div className="relative flex items-center">
                  <Icon
                    name="admin_panel_settings"
                    className="absolute left-3.5 text-[18px] text-on-surface-variant pointer-events-none"
                  />
                  <input
                    id="setup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@luqmanalhakim.sch.id"
                    autoComplete="email"
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-10 pr-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-colors duration-state-change"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Password Baru (min. 8 karakter)
                </span>
                <div className="relative flex items-center">
                  <Icon
                    name="lock"
                    className="absolute left-3.5 text-[18px] text-on-surface-variant pointer-events-none"
                  />
                  <input
                    id="setup-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Buat kata sandi yang kuat"
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-10 pr-10 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-colors duration-state-change"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-3 text-on-surface-variant hover:text-on-surface transition-colors flex items-center justify-center p-0.5 rounded"
                  >
                    <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="text-[18px]" />
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Konfirmasi Password
                </span>
                <div className="relative flex items-center">
                  <Icon
                    name="verified_user"
                    className="absolute left-3.5 text-[18px] text-on-surface-variant pointer-events-none"
                  />
                  <input
                    id="setup-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-10 pr-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-colors duration-state-change"
                  />
                </div>
              </label>

              {formError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-error-container text-on-error-container text-body-sm"
                >
                  <Icon name="error" className="text-[16px] shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-lg bg-primary text-on-primary hover:opacity-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface transition-opacity duration-state-change ease-state-change shadow-sm mt-1"
              >
                <span className="font-label text-label-lg">
                  {saving ? 'Menyimpan ke Database...' : 'Aktifkan Admin & Masuk'}
                </span>
                <Icon name="arrow_forward" className="text-[18px]" />
              </button>
            </form>
          ) : (
            <>
              {/* Role Switcher Pill */}
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface-variant">
                  Pilih Peran Pengguna
                </span>
                <div
                  role="tablist"
                  aria-label="Peran Pengguna"
                  className="grid grid-cols-2 p-1 rounded-full bg-surface-container-low border border-outline-variant"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={role === 'admin'}
                    onClick={() => handleRoleSwitch('admin')}
                    className={
                      role === 'admin'
                        ? 'relative py-2 px-4 rounded-full text-on-primary transition-colors duration-state-change text-center whitespace-nowrap'
                        : 'relative py-2 px-4 rounded-full text-on-surface-variant hover:text-on-surface transition-colors duration-state-change text-center whitespace-nowrap'
                    }
                  >
                    {role === 'admin' && (
                      <motion.span
                        layoutId="login-role-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-primary shadow-sm"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 font-label text-label-md">Admin</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={role === 'staff'}
                    onClick={() => handleRoleSwitch('staff')}
                    className={
                      role === 'staff'
                        ? 'relative py-2 px-4 rounded-full text-on-primary transition-colors duration-state-change text-center whitespace-nowrap'
                        : 'relative py-2 px-4 rounded-full text-on-surface-variant hover:text-on-surface transition-colors duration-state-change text-center whitespace-nowrap'
                    }
                  >
                    {role === 'staff' && (
                      <motion.span
                        layoutId="login-role-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-primary shadow-sm"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 font-label text-label-md">Staff Panitia PSB</span>
                  </button>
                </div>
              </div>

              {/* Login Form */}
              <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Email / Username
                  </span>
                  <div className="relative flex items-center">
                    <Icon
                      name="person"
                      className="absolute left-3.5 text-[18px] text-on-surface-variant pointer-events-none"
                    />
                    <input
                      id="login-username"
                      type="text"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Masukkan email atau username"
                      autoComplete="username"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-10 pr-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-colors duration-state-change"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Password
                  </span>
                  <div className="relative flex items-center">
                    <Icon
                      name="lock"
                      className="absolute left-3.5 text-[18px] text-on-surface-variant pointer-events-none"
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        dbStatus.dbConnected
                          ? 'Masukkan kata sandi database'
                          : 'Masukkan kata sandi'
                      }
                      autoComplete="current-password"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-10 pr-10 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-colors duration-state-change"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-3 text-on-surface-variant hover:text-on-surface transition-colors flex items-center justify-center p-0.5 rounded"
                    >
                      <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="text-[18px]" />
                    </button>
                  </div>
                </label>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-error-container text-on-error-container text-body-sm"
                  >
                    <Icon name="error" className="text-[16px] shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded-sm border-outline-variant bg-surface-container-low text-primary focus:ring-primary/20"
                    />
                    <span className="font-body text-body-md text-on-surface-variant">
                      Ingat Saya
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setForgotOpen(true);
                    }}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Lupa Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-lg bg-primary text-on-primary hover:opacity-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface transition-opacity duration-state-change ease-state-change shadow-sm mt-1"
                >
                  <span className="font-label text-label-lg">
                    {saving ? 'Memverifikasi...' : 'Masuk ke Sistem'}
                  </span>
                  <Icon name="arrow_forward" className="text-[18px]" />
                </button>
              </form>
            </>
          )}

          <div className="pt-gutter-md border-t border-outline-variant">
            <button
              type="button"
              onClick={enterParentPortal}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
            >
              <Icon name="fact_check" className="text-[18px] text-primary shrink-0" />
              <span className="font-label text-label-md">
                Cek Jadwal &amp; Hasil Seleksi (Portal Orang Tua)
              </span>
            </button>
          </div>
        </div>
      </main>

      {/* Right Side: Education Illustration with Dark Obsidian & Lime Scrim */}
      <aside className="relative hidden lg:flex flex-col justify-between p-gutter-xl overflow-hidden bg-surface-container-lowest border-l border-outline-variant">
        {/* Resilient fallback atmospheric canvas */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(159,232,35,0.18),transparent_48%),radial-gradient(circle_at_25%_80%,rgba(37,99,235,0.12),transparent_52%),linear-gradient(145deg,#172018_0%,#0D100E_100%)]"
        />

        {!imgFailed && (
          <img
            src={LOGIN_HERO_IMAGE}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            alt="Ilustrasi lingkungan sekolah dasar modern SD Luqman Al-Hakim Surabaya"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/85 to-surface/50" />

        {/* Top Badge */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-container-lowest/95 border border-outline-variant text-on-surface shadow-sm">
            <Icon name="verified" filled className="text-[18px] text-primary" />
            <span className="font-label text-label-md">
              Tahun Ajaran 2026/2027 Dibuka
            </span>
          </div>
        </div>

        {/* Bottom Copy & Stats Card */}
        <div className="relative z-10 flex flex-col gap-gutter-lg max-w-lg">
          <div className="flex flex-col gap-2 text-on-surface">
            <h2 className="font-headline text-display-md text-on-surface text-balance">
              Seleksi Transparan &amp; Terukur Berbasis Metode SMART
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              Mendukung panitia PSB {settings.schoolName || SCHOOL_NAME} dalam mengevaluasi kesiapan akademik, psikologis, dan penempatan kelas calon siswa secara objektif.
            </p>
          </div>

          <div className="inline-flex items-center gap-gutter-md bg-primary text-on-primary rounded-xl p-gutter-md shadow-sm self-start">
            <div className="w-11 h-11 rounded-lg bg-on-primary/10 text-on-primary flex items-center justify-center shrink-0">
              <Icon name="groups" className="text-[22px]" />
            </div>
            <div className="flex flex-col">
              <span className="font-body text-body-sm text-on-primary/80">
                Penerimaan Peserta Didik Baru
              </span>
              <span className="font-headline text-title-lg text-on-primary tabular-nums">
                Kuota Tahun Ajaran Baru: {settings.totalQuota || TOTAL_QUOTA} Siswa
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setForgotOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleForgotSubmit}
            className="relative z-10 w-full max-w-md rounded-xl bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="forgot-title" className="font-headline text-title-lg text-on-surface">
                  Reset Kata Sandi
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                  Masukkan email resmi panitia atau administrator untuk menerima instruksi reset.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Tutup dialog"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Email Terdaftar</span>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="admin@luqmanalhakim.sch.id"
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="px-4 py-2 rounded-lg bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity"
              >
                Kirim Tautan Reset
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
