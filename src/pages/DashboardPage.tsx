import { useMemo, useState } from 'react';
import { DashboardChatbot } from '../components/DashboardChatbot';
import { Icon } from '../components/Icon';
import { useSpk } from '../context/SpkContext';
import { ACADEMIC_YEAR, ACADEMIC_YEAR_SHORT } from '../data/initialData';

const DONUT_CIRCUMFERENCE = 2 * Math.PI * 44; // ~276.46

const CRITERION_STYLES = {
  primary: {
    dot: 'bg-primary',
    chip: 'bg-primary-container text-on-primary-container',
  },
  secondary: {
    dot: 'bg-secondary',
    chip: 'bg-secondary-container text-on-secondary-container',
  },
  tertiary: {
    dot: 'bg-tertiary',
    chip: 'bg-tertiary-container text-on-tertiary-container',
  },
  success: {
    dot: 'bg-success',
    chip: 'bg-success-container text-on-success-container',
  },
};

type ClassKey = 'kelasA' | 'kelasB' | 'kelasC' | 'kelasD';

export function DashboardPage() {
  const {
    navigate,
    criteria,
    totalWeight,
    normalizedWeights,
    cohortStats,
    rankedStudents,
    settings,
  } = useSpk();

  const [activeBar, setActiveBar] = useState<ClassKey>('kelasB');
  const [hoveredDonut, setHoveredDonut] = useState<ClassKey | null>(null);
  const [insightIdx, setInsightIdx] = useState(0);

  const isWeightValid = totalWeight === 100;

  const classSlices = useMemo(() => {
    const total = cohortStats.totalObserved || 1;
    const items: Array<{
      key: ClassKey;
      shortLabel: string;
      fullLabel: string;
      count: number;
      pct: number;
      color: string;
      dotClass: string;
      heightPct: number;
    }> = [
      {
        key: 'kelasA',
        shortLabel: 'Kls A',
        fullLabel: 'Kelas A (90-100)',
        count: cohortStats.distribution.kelasA,
        pct: Math.round((cohortStats.distribution.kelasA / total) * 100),
        color: '#9FE823',
        dotClass: 'bg-primary',
        heightPct: 42,
      },
      {
        key: 'kelasB',
        shortLabel: 'Kls B',
        fullLabel: 'Kelas B (70-89)',
        count: cohortStats.distribution.kelasB,
        pct: Math.round((cohortStats.distribution.kelasB / total) * 100),
        color: '#2563EB',
        dotClass: 'bg-secondary',
        heightPct: 78,
      },
      {
        key: 'kelasC',
        shortLabel: 'Kls C',
        fullLabel: 'Kelas C (60-69)',
        count: cohortStats.distribution.kelasC,
        pct: Math.round((cohortStats.distribution.kelasC / total) * 100),
        color: '#F59E0B',
        dotClass: 'bg-tertiary',
        heightPct: 54,
      },
      {
        key: 'kelasD',
        shortLabel: 'Kls D',
        fullLabel: 'Kelas D (50-59)',
        count: cohortStats.distribution.kelasD,
        pct: Math.round((cohortStats.distribution.kelasD / total) * 100),
        color: '#525E54',
        dotClass: 'bg-outline',
        heightPct: 28,
      },
    ];

    const maxCount = Math.max(...items.map((i) => i.count), 1);
    return items.map((item) => ({
      ...item,
      heightPct: item.count === 0 ? 14 : Math.max(24, Math.round((item.count / maxCount) * 78)),
    }));
  }, [cohortStats]);

  // Compute SVG donut dasharrays & offsets
  const donutSegments = useMemo(() => {
    const total = cohortStats.totalObserved || 1;
    let cumulative = 0;
    return classSlices.map((slice) => {
      const length = (slice.count / total) * DONUT_CIRCUMFERENCE;
      const offset = -cumulative;
      cumulative += length;
      return {
        ...slice,
        dashArray: `${length.toFixed(2)} ${DONUT_CIRCUMFERENCE.toFixed(2)}`,
        dashOffset: offset.toFixed(2),
      };
    });
  }, [classSlices, cohortStats.totalObserved]);

  const topCandidate = rankedStudents[0];
  const insights = useMemo(
    () => [
      `${cohortStats.quotaPercentage}% kuota terpenuhi (${cohortStats.totalRegistered} dari ${cohortStats.quota} kuota) dengan ${cohortStats.totalObserved} calon siswa siap diranking metode SMART.`,
      cohortStats.totalObserved > 0
        ? `${cohortStats.dominantClass.label} mendominasi penempatan dengan ${cohortStats.dominantClass.count} siswa (${cohortStats.dominantClass.percentage}% dari total terobservasi).`
        : 'Belum ada calon siswa yang memiliki skor akhir SMART.',
      topCandidate
        ? `Peringkat #1 sementara diraih ${topCandidate.student.name} dengan skor akhir SMART ${topCandidate.totalScore?.toFixed(1)} (${topCandidate.classGroup}).`
        : 'Belum ada calon siswa yang selesai dinilai dengan metode SMART.',
      cohortStats.pendingVerification > 0
        ? `${cohortStats.pendingVerification} berkas calon siswa masih menunggu kelengkapan verifikasi sebelum sesi observasi berikutnya.`
        : 'Seluruh calon siswa terdaftar telah melengkapi verifikasi berkas.',
    ],
    [cohortStats, topCandidate]
  );

  const shortAcademicYear = useMemo(() => {
    const yr = settings.academicYear?.trim();
    if (!yr) return ACADEMIC_YEAR_SHORT;
    const match = yr.match(/(\d{4})\/(\d{4})/);
    if (match) return `TA ${match[1].slice(2)}/${match[2].slice(2)}`;
    return yr;
  }, [settings.academicYear]);

  const activeDonutInfo = hoveredDonut
    ? classSlices.find((s) => s.key === hoveredDonut) ?? null
    : null;

  return (
    <main className="flex-1 px-4 sm:px-gutter-lg pb-gutter-lg flex flex-col gap-gutter-md">
        {/* Top Row: 4 KPI Cards */}
        <section
          aria-label="Ringkasan Statistik PSB"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch"
        >
          {/* KPI 1 */}
          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-on-surface-variant">
                <Icon name="groups" className="text-[16px]" />
                <span className="font-label text-label-md uppercase tracking-wider">
                  Total Pendaftar
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('students')}
                aria-label="Buka Data Calon Siswa"
                className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity"
              >
                <Icon name="north_east" className="text-[15px]" />
              </button>
            </div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <p className="font-headline text-headline-md text-on-surface tabular-nums whitespace-nowrap">
                {cohortStats.totalRegistered} / {cohortStats.quota} Kuota
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary-container text-on-primary-container whitespace-nowrap">
                <span className="font-label text-label-sm tabular-nums">
                  ▲ {cohortStats.quotaPercentage}%
                </span>
              </span>
            </div>
          </article>

          {/* KPI 2 */}
          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-on-surface-variant">
                <Icon name="assignment_turned_in" className="text-[16px]" />
                <span className="font-label text-label-md uppercase tracking-wider">
                  Sudah Observasi
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('smart')}
                aria-label="Buka Perhitungan SMART"
                className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity"
              >
                <Icon name="north_east" className="text-[15px]" />
              </button>
            </div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <p className="font-headline text-headline-md text-on-surface tabular-nums whitespace-nowrap">
                {cohortStats.totalObserved} Siswa
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-success-container text-on-success-container whitespace-nowrap">
                <span className="font-label text-label-sm">▲ Siap SMART</span>
              </span>
            </div>
          </article>

          {/* KPI 3 */}
          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-on-surface-variant">
                <Icon name="hourglass_top" className="text-[16px]" />
                <span className="font-label text-label-md uppercase tracking-wider">
                  Verifikasi Berkas
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('students')}
                aria-label="Cek Verifikasi Berkas"
                className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity"
              >
                <Icon name="north_east" className="text-[15px]" />
              </button>
            </div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <p className="font-headline text-headline-md text-on-surface tabular-nums whitespace-nowrap">
                {cohortStats.pendingVerification} Siswa
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-tertiary-container text-on-tertiary-container whitespace-nowrap">
                <span className="font-label text-label-sm">Menunggu</span>
              </span>
            </div>
          </article>

          {/* KPI 4 */}
          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-on-surface-variant">
                <Icon
                  name={isWeightValid ? 'verified' : 'cancel'}
                  className={`text-[16px] ${isWeightValid ? '' : 'text-on-error-container'}`}
                />
                <span className="font-label text-label-md uppercase tracking-wider">
                  Status Bobot SMART
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('criteria')}
                aria-label="Kelola Master Kriteria"
                className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity"
              >
                <Icon name="north_east" className="text-[15px]" />
              </button>
            </div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <p
                className={`font-headline text-headline-md tabular-nums whitespace-nowrap ${
                  isWeightValid ? 'text-primary' : 'text-on-error-container'
                }`}
              >
                {isWeightValid
                  ? 'Valid 100%'
                  : totalWeight > 100
                  ? `Berlebih ${totalWeight}%`
                  : `Kurang ${totalWeight}%`}
              </p>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md whitespace-nowrap ${
                  isWeightValid
                    ? 'bg-primary-container text-on-primary-container'
                    : 'bg-error-container text-on-error-container'
                }`}
              >
                <span className="font-label text-label-sm">
                  {criteria.length} Kriteria
                </span>
              </span>
            </div>
          </article>
        </section>

        {/* Middle Bento Row: Criteria Ledger (4 cols) + Bar Chart (4 cols) + Donut Chart (4 cols) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
          {/* Left: Ringkasan Bobot & Normalisasi Kriteria SMART */}
          <article className="lg:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col justify-between gap-gutter-md">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-title-lg text-on-surface">
                Ringkasan Bobot &amp; Normalisasi Kriteria SMART
              </h2>
              <button
                type="button"
                onClick={() => navigate('criteria')}
                aria-label="Kelola Kriteria"
                title="Kelola Master Kriteria"
                className="w-7 h-7 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary/40 flex items-center justify-center shrink-0 transition-colors"
              >
                <Icon name="add" className="text-[16px]" />
              </button>
            </header>

            <div className="flex flex-col gap-2.5">
              {criteria.map((c) => {
                const style = CRITERION_STYLES[c.accentTone] ?? CRITERION_STYLES.primary;
                const norm = normalizedWeights[c.key] ?? 0;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => navigate('criteria')}
                    className="w-full text-left flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant hover:border-outline transition-colors"
                  >
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-sm shrink-0 ${style.dot}`} />
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {c.name}
                        </span>
                      </div>
                      <span className="font-headline text-title-lg text-on-surface tabular-nums pl-4">
                        {c.weight}%
                      </span>
                    </div>
                    <span className={`px-2.5 py-1 rounded-md tabular-nums ${style.chip}`}>
                      <span className="font-mono text-mono-md">{norm.toFixed(2)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </article>

          {/* Center: Bar Chart Card */}
          <article className="lg:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col justify-between gap-gutter-md">
            <header className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-headline text-headline-md text-on-surface tabular-nums">
                    {cohortStats.totalObserved} Siswa
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-success-container text-on-success-container">
                    <span className="font-label text-label-sm tabular-nums">
                      ▲ {cohortStats.observedPercentage}%
                    </span>
                  </span>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Sebaran Skor Akhir SMART
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-primary text-on-primary shrink-0">
                <span className="font-label text-label-sm">{shortAcademicYear}</span>
              </span>
            </header>

            {/* Interactive Vertical Bars */}
            <div className="grid grid-cols-4 gap-3 items-end h-48 pt-6 px-2">
              {classSlices.map((slice) => {
                const isSelected = activeBar === slice.key;
                return (
                  <button
                    key={slice.key}
                    type="button"
                    onClick={() => setActiveBar(slice.key)}
                    onMouseEnter={() => setActiveBar(slice.key)}
                    aria-label={`${slice.fullLabel}: ${slice.count} siswa (${slice.pct}%)`}
                    className="flex flex-col items-center gap-2 h-full justify-end group focus-visible:outline-none"
                  >
                    {isSelected && (
                      <span className="px-2 py-0.5 rounded-full bg-primary text-on-primary mb-1 whitespace-nowrap">
                        <span className="font-label text-label-sm tabular-nums">
                          {slice.count} Siswa
                        </span>
                      </span>
                    )}
                    <div
                      style={{ height: `${slice.heightPct}%` }}
                      className={
                        isSelected
                          ? 'w-full rounded-lg bg-primary text-on-primary flex items-end justify-center pb-2 shadow-sm transition-all duration-state-change'
                          : 'w-full rounded-lg bg-surface-container-low border border-outline-variant group-hover:border-primary/40 bar-striped relative flex justify-center transition-all duration-state-change'
                      }
                    >
                      {isSelected ? (
                        <span className="font-mono text-label-sm tabular-nums">
                          {slice.pct}%
                        </span>
                      ) : (
                        <span className="w-4 h-1 rounded-full bg-primary mt-1.5" />
                      )}
                    </div>
                    <span
                      className={`font-body text-body-sm ${
                        isSelected
                          ? 'text-on-surface font-semibold'
                          : 'text-on-surface-variant group-hover:text-on-surface'
                      }`}
                    >
                      {slice.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </article>

          {/* Right: Donut Chart "Distribusi Penempatan Kelas (A - D)" */}
          <article className="lg:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col justify-between gap-gutter-md">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-title-lg text-on-surface">
                Distribusi Penempatan Kelas (A - D)
              </h2>
              <span className="px-2.5 py-1 rounded-lg bg-primary text-on-primary shrink-0">
                <span className="font-label text-label-sm tabular-nums">
                  {cohortStats.totalObserved} Siswa
                </span>
              </span>
            </header>

            <div className="flex items-center justify-between gap-4 py-1">
              {/* Donut SVG */}
              <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 120 120"
                  className="w-full h-full -rotate-90"
                  role="img"
                  aria-label="Grafik donat distribusi penempatan kelas A sampai D"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="44"
                    fill="none"
                    stroke="#1B201C"
                    strokeWidth="16"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.key}
                      cx="60"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={hoveredDonut === seg.key ? '18' : '16'}
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      className="transition-all duration-state-change cursor-pointer"
                      opacity={hoveredDonut && hoveredDonut !== seg.key ? 0.35 : 1}
                      onMouseEnter={() => setHoveredDonut(seg.key)}
                      onMouseLeave={() => setHoveredDonut(null)}
                      onClick={() => navigate('ranking')}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="font-headline text-title-lg text-on-surface tabular-nums">
                    {activeDonutInfo ? activeDonutInfo.count : cohortStats.totalObserved}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    {activeDonutInfo ? `${activeDonutInfo.pct}%` : 'Total'}
                  </span>
                </div>
              </div>

              {/* Right-aligned Legend */}
              <div className="flex flex-col gap-2 flex-1 min-w-0">
                {classSlices.map((slice) => (
                  <button
                    key={slice.key}
                    type="button"
                    onMouseEnter={() => setHoveredDonut(slice.key)}
                    onMouseLeave={() => setHoveredDonut(null)}
                    onClick={() => navigate('ranking')}
                    className={`flex items-center justify-between gap-2 rounded-md px-1 py-0.5 transition-colors ${
                      hoveredDonut === slice.key ? 'bg-surface-container-low' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${slice.dotClass}`} />
                      <span className="font-body text-body-sm text-on-surface-variant truncate">
                        {slice.fullLabel}
                      </span>
                    </div>
                    <span className="font-label text-label-md text-on-surface tabular-nums shrink-0">
                      {slice.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant">
              <p className="font-body text-body-sm text-on-surface-variant">
                {cohortStats.totalObserved > 0 ? (
                  <>
                    {cohortStats.dominantClass.label} mendominasi penempatan sebesar{' '}
                    <span className="text-on-surface font-semibold tabular-nums">
                      {cohortStats.dominantClass.percentage}%
                    </span>{' '}
                    dari total siswa terobservasi.
                  </>
                ) : (
                  'Belum ada siswa terobservasi yang masuk ke penempatan kelas.'
                )}
              </p>
            </div>
          </article>
        </section>

        {/* Bottom Row: Electric Lime Insights Card (5 cols) + Quick SMART Actions Card (7 cols) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
          {/* Featured Electric Lime Insights Card */}
          <article className="lg:col-span-5 bg-primary text-on-primary rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md shadow-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-on-primary text-primary">
                <Icon name="auto_awesome" className="text-[15px]" />
                <span className="font-label text-label-md">Insight Seleksi</span>
              </span>
              <button
                type="button"
                onClick={() => setInsightIdx((prev) => (prev + 1) % insights.length)}
                aria-label="Insight berikutnya"
                title="Lihat insight berikutnya"
                className="w-7 h-7 rounded-full flex items-center justify-center text-on-primary/80 hover:bg-on-primary/10 transition-colors"
              >
                <Icon name="arrow_forward" className="text-[18px]" />
              </button>
            </div>

            <p className="font-headline text-headline-md text-on-primary text-pretty">
              {insights[insightIdx]}
            </p>

            <div className="flex items-center gap-1.5" role="tablist" aria-label="Slide insight">
              {insights.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={insightIdx === i}
                  aria-label={`Insight ${i + 1}`}
                  onClick={() => setInsightIdx(i)}
                  className={
                    i <= insightIdx
                      ? 'w-5 h-2 rounded-full bg-on-primary transition-all'
                      : 'w-3 h-2 rounded-full bg-on-primary/30 hover:bg-on-primary/50 transition-all'
                  }
                />
              ))}
              <span className="w-3 h-2 rounded-full bg-on-primary/20" aria-hidden="true" />
              <span className="w-3 h-2 rounded-full bg-on-primary/20" aria-hidden="true" />
            </div>
          </article>

          {/* Right Card: Quick SMART Actions */}
          <article className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Akses Cepat Proses SMART
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Rumus aktif: u(ai) = Σ (wj × ui(ai)) dengan {criteria.length} kriteria terkalibrasi
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('students')}
                className="px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary/40 transition-colors whitespace-nowrap"
              >
                <span className="font-body text-body-sm">Input Data Calon Siswa</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('criteria')}
                className="px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary/40 transition-colors whitespace-nowrap"
              >
                <span className="font-body text-body-sm">Atur Bobot Kriteria</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('smart')}
                className="px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary/40 transition-colors whitespace-nowrap"
              >
                <span className="font-body text-body-sm">Lihat Matriks Utility</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate('ranking')}
              className="w-full text-left flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant hover:border-primary/40 transition-colors group"
            >
              <span className="font-body text-body-md text-on-surface-variant group-hover:text-on-surface transition-colors">
                Lihat hasil perankingan akhir &amp; penempatan kelas {settings.academicYear || ACADEMIC_YEAR}
              </span>
              <span className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0 group-hover:opacity-90 transition-opacity">
                <Icon name="send" className="text-[18px]" />
              </span>
            </button>
          </article>
        </section>

        <DashboardChatbot />
      </main>
  );
}
