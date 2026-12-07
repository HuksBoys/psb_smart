import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useSpk } from '../context/SpkContext';
import { ACADEMIC_YEAR, SCHOOL_NAME } from '../data/initialData';
import { exportRankingToCsv, formatScheduleId, getClassBadgeClasses } from '../utils/smart';

type FilterId = 'all' | 'top10' | 'Kelas A' | 'Kelas B' | 'Kelas C' | 'Kelas D';

const FILTER_TABS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'Semua Ranking' },
  { id: 'top10', label: '10 Besar' },
  { id: 'Kelas A', label: 'Kelas A' },
  { id: 'Kelas B', label: 'Kelas B' },
  { id: 'Kelas C', label: 'Kelas C' },
  { id: 'Kelas D', label: 'Kelas D' },
];

const THRESHOLD_CARDS: Array<{
  filterId: FilterId;
  title: string;
  subtitle: string;
  dotClass: string;
}> = [
  {
    filterId: 'Kelas A',
    title: 'Kelas A (90-100)',
    subtitle: 'Skor SMART Unggulan',
    dotClass: 'bg-primary',
  },
  {
    filterId: 'Kelas B',
    title: 'Kelas B (70-89)',
    subtitle: 'Skor SMART Baik',
    dotClass: 'bg-secondary',
  },
  {
    filterId: 'Kelas C',
    title: 'Kelas C (60-69)',
    subtitle: 'Skor SMART Cukup',
    dotClass: 'bg-tertiary',
  },
  {
    filterId: 'Kelas D',
    title: 'Kelas D (50-59)',
    subtitle: 'Skor SMART Reguler',
    dotClass: 'bg-outline',
  },
];

export function HasilRankingPage() {
  const { rankedStudents, computedStudents, session, logout, pushToast } = useSpk();
  const isParent = session?.role === 'parent';

  const [activeFilter, setActiveFilter] = useState<FilterId>('all');
  const [parentQuery, setParentQuery] = useState('');

  const filteredRows = useMemo(() => {
    let base = rankedStudents;
    if (activeFilter === 'top10') {
      base = base.slice(0, 10);
    } else if (activeFilter !== 'all') {
      base = base.filter((row) => row.classGroup === activeFilter);
    }
    if (isParent && parentQuery.trim()) {
      const q = parentQuery.trim().toLowerCase();
      base = base.filter(
        (row) =>
          row.student.name.toLowerCase().includes(q) ||
          row.classGroup.toLowerCase().includes(q)
      );
    }
    return base;
  }, [rankedStudents, activeFilter, isParent, parentQuery]);

  const pendingMatches = useMemo(() => {
    if (!isParent || !parentQuery.trim()) return [];
    const q = parentQuery.trim().toLowerCase();
    return computedStudents.filter(
      (row) => row.totalScore === null && row.student.name.toLowerCase().includes(q)
    );
  }, [computedStudents, isParent, parentQuery]);

  const activeFilterLabel =
    FILTER_TABS.find((t) => t.id === activeFilter)?.label ?? 'Semua Ranking';

  const handleExportPdf = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const target = filteredRows.length > 0 ? filteredRows : rankedStudents;
    exportRankingToCsv(target, activeFilterLabel);
    pushToast({
      tone: 'success',
      message: `Berkas Excel (.csv) untuk "${activeFilterLabel}" (${target.length} siswa) berhasil diunduh.`,
    });
  };

  return (
    <main className="flex-1 px-4 sm:px-gutter-lg pb-gutter-lg flex flex-col gap-gutter-md">
        {/* Printable official header (visible only on PDF print) */}
        <div className="hidden print-only mb-4 pb-3 border-b border-gray-400">
          <h1 className="text-xl font-bold text-gray-900">
            Laporan Hasil Perankingan &amp; Penempatan Kelas ({ACADEMIC_YEAR})
          </h1>
          <p className="text-sm text-gray-700">
            {SCHOOL_NAME} · Metode Simple Multi-Attribute Rating Technique (SMART) · Filter:{' '}
            {activeFilterLabel}
          </p>
        </div>

        {/* Parent Portal lookup banner (shown only when entering via Portal Orang Tua) */}
        {isParent && (
          <section className="no-print bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[240px]">
              <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Icon name="fact_check" className="text-[20px]" />
              </div>
              <label className="relative flex-1 max-w-md flex items-center">
                <Icon
                  name="search"
                  className="absolute left-3 text-[16px] text-on-surface-variant pointer-events-none"
                />
                <input
                  type="text"
                  value={parentQuery}
                  onChange={(e) => setParentQuery(e.target.value)}
                  placeholder="Cari nama calon siswa untuk cek jadwal & hasil..."
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-9 pr-3 py-2 text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors whitespace-nowrap"
            >
              <Icon name="arrow_back" className="text-[16px]" />
              <span className="font-label text-label-md">Kembali ke Login</span>
            </button>
          </section>
        )}

        {/* Pending schedule match notice for parent lookup */}
        {pendingMatches.length > 0 && (
          <section className="no-print bg-tertiary-container/60 border border-tertiary/30 rounded-xl p-gutter-md flex flex-col gap-1">
            {pendingMatches.map((m) => (
              <p key={m.student.id} className="font-body text-body-sm text-on-tertiary-container">
                <strong>{m.student.name}</strong> — Status: {m.statusBerkas}. Jadwal observasi:{' '}
                <span className="font-mono tabular-nums">{formatScheduleId(m.student.schedule)}</span>.
              </p>
            ))}
          </section>
        )}

        {/* Top Action & Filter Header */}
        <section className="no-print flex flex-wrap items-center justify-between gap-gutter-md bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md">
          <div role="tablist" aria-label="Filter Ranking" className="flex flex-wrap items-center gap-2">
            {FILTER_TABS.map((tab) => {
              const isSelected = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveFilter(tab.id)}
                  className={
                    isSelected
                      ? 'relative px-3.5 py-2 rounded-lg text-on-primary transition-colors duration-state-change whitespace-nowrap'
                      : 'relative px-3.5 py-2 rounded-lg bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface transition-colors duration-state-change whitespace-nowrap'
                  }
                >
                  {isSelected && (
                    <motion.span
                      layoutId="ranking-filter-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 font-label text-label-md">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change whitespace-nowrap"
            >
              <Icon name="picture_as_pdf" className="text-[18px] text-on-error-container" />
              <span className="font-label text-label-md">Export PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-primary text-on-primary hover:opacity-95 transition-opacity duration-state-change shadow-sm whitespace-nowrap"
            >
              <Icon name="table_view" className="text-[18px]" />
              <span className="font-label text-label-md">Export Excel</span>
            </button>
          </div>
        </section>

        {/* Summary Bar: 4 Threshold Cards */}
        <section
          aria-label="Ambang Batas Penempatan Kelas"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
        >
          {THRESHOLD_CARDS.map((card) => {
            const isSelected = activeFilter === card.filterId;
            return (
              <button
                key={card.filterId}
                type="button"
                onClick={() =>
                  setActiveFilter((prev) => (prev === card.filterId ? 'all' : card.filterId))
                }
                className={`print-surface h-full text-left bg-surface-container-lowest border rounded-xl p-gutter-md flex items-center justify-between gap-3 transition-colors duration-state-change ${
                  isSelected
                    ? 'border-primary bg-primary-container/20'
                    : 'border-outline-variant hover:border-outline'
                }`}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-headline text-title-md text-on-surface">
                    {card.title}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {card.subtitle}
                  </span>
                </div>
                <span className={`w-3 h-3 rounded-full shrink-0 ${card.dotClass}`} />
              </button>
            );
          })}
        </section>

        {/* Main Leaderboard Table */}
        <article className="print-surface bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Daftar Peringkat Akhir &amp; Penempatan Kelas
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Diurutkan berdasarkan nilai total utility SMART tertinggi
              </p>
            </div>
            {activeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className="no-print font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Tampilkan Semua ({rankedStudents.length})
              </button>
            )}
          </header>

          <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant whitespace-nowrap">
                    <span className="font-label text-label-md">Peringkat</span>
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant whitespace-nowrap">
                    <span className="font-label text-label-md">Nama Calon Siswa</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant tabular-nums whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Tes IQ</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant tabular-nums whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Penghasilan Ortu</span>
                  </th>
                  {isParent && (
                    <th
                      scope="col"
                      className="px-gutter-md py-3 text-on-surface-variant tabular-nums whitespace-nowrap"
                    >
                      <span className="font-label text-label-md">Jadwal Observasi</span>
                    </th>
                  )}
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant text-right whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Skor SMART</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant text-center whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Penempatan Kelas</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant text-center whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Status</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isParent ? 8 : 7}
                      className="px-gutter-md py-10 text-center"
                    >
                      <div className="flex flex-col items-center gap-2">
                        <Icon
                          name="filter_list_off"
                          className="text-[28px] text-on-surface-variant"
                        />
                        <p className="font-body text-body-md text-on-surface-variant">
                          Belum ada data calon siswa pada kategori &ldquo;{activeFilterLabel}&rdquo;.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFilter('all');
                            setParentQuery('');
                          }}
                          className="no-print mt-1 px-3.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant font-label text-label-md text-primary hover:border-primary/40 transition-colors"
                        >
                          Reset Filter
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const isFirst = row.rank === 1;
                    return (
                      <tr
                        key={row.student.id}
                        className={`transition-colors duration-state-change ${
                          isFirst
                            ? 'bg-primary-container/45 hover:bg-primary-container/65'
                            : 'hover:bg-surface-container-low/60'
                        }`}
                      >
                        <td className="px-gutter-md py-3.5 tabular-nums whitespace-nowrap">
                          <span
                            className={`font-mono text-label-lg ${
                              isFirst
                                ? 'text-primary font-bold'
                                : 'text-on-surface font-semibold'
                            }`}
                          >
                            #{row.rank}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3.5 text-on-surface whitespace-nowrap">
                          <span
                            className={`font-body text-body-md ${
                              isFirst ? 'font-semibold' : 'font-medium'
                            }`}
                          >
                            {row.student.name}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3.5 text-on-surface tabular-nums whitespace-nowrap">
                          <span className="font-body text-body-md">{row.shortLabels.c1}</span>
                        </td>
                        <td className="px-gutter-md py-3.5 text-on-surface tabular-nums whitespace-nowrap">
                          <span className="font-body text-body-md">{row.shortLabels.c2}</span>
                        </td>
                        {isParent && (
                          <td className="px-gutter-md py-3.5 text-on-surface-variant tabular-nums whitespace-nowrap">
                            <span className="font-body text-body-sm">
                              {formatScheduleId(row.student.schedule)}
                            </span>
                          </td>
                        )}
                        <td className="px-gutter-md py-3.5 text-right tabular-nums whitespace-nowrap">
                          {isFirst ? (
                            <span className="font-mono text-title-md font-bold text-primary">
                              {row.totalScore?.toFixed(1)}
                            </span>
                          ) : (
                            <span className="font-mono text-mono-md font-semibold text-on-surface">
                              {row.totalScore?.toFixed(1)}
                            </span>
                          )}
                        </td>
                        <td className="px-gutter-md py-3.5 text-center">
                          <span
                            role="status"
                            className={`inline-flex items-center px-2.5 py-1 rounded-full whitespace-nowrap ${getClassBadgeClasses(
                              row.classGroup
                            )}`}
                          >
                            <span className="font-label text-label-md">{row.classGroup}</span>
                          </span>
                        </td>
                        <td className="px-gutter-md py-3.5 text-center">
                          <span
                            role="status"
                            className={`inline-flex items-center px-2.5 py-1 rounded-full whitespace-nowrap ${
                              row.admissionStatus === 'Diterima'
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-tertiary-container text-on-tertiary-container'
                            }`}
                          >
                            <span className="font-label text-label-md">
                              {row.admissionStatus}
                            </span>
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </article>
      </main>
  );
}
