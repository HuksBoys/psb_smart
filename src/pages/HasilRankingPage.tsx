import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useSpk } from '../context/SpkContext';
import { ACADEMIC_YEAR, SCHOOL_NAME } from '../data/initialData';
import { exportRankingToCsv, getClassBadgeClasses } from '../utils/smart';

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
  const { criteria, rankedStudents, publicEntries, session, settings, pushToast } = useSpk();
  const isParent = session?.role === 'parent';

  const [activeFilter, setActiveFilter] = useState<FilterId>('all');
  const [parentQuery, setParentQuery] = useState('');

  const parentMatches = useMemo(() => {
    const q = parentQuery.trim().toLowerCase();
    if (!q) return publicEntries;
    return publicEntries.filter(
      (entry) =>
        entry.name.toLowerCase().includes(q) ||
        entry.classGroup.toLowerCase().includes(q)
    );
  }, [publicEntries, parentQuery]);

  const filteredRows = useMemo(() => {
    let base = rankedStudents;
    if (activeFilter === 'top10') {
      base = base.slice(0, 10);
    } else if (activeFilter !== 'all') {
      base = base.filter((row) => row.classGroup === activeFilter);
    }
    if (parentQuery.trim()) {
      const q = parentQuery.trim().toLowerCase();
      base = base.filter(
        (row) =>
          row.student.name.toLowerCase().includes(q) ||
          row.classGroup.toLowerCase().includes(q)
      );
    }
    return base;
  }, [rankedStudents, activeFilter, parentQuery]);

  const activeFilterLabel =
    FILTER_TABS.find((t) => t.id === activeFilter)?.label ?? 'Semua Ranking';

  const handleExportPdf = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const target = filteredRows.length > 0 ? filteredRows : rankedStudents;
    exportRankingToCsv(target, activeFilterLabel, criteria);
    pushToast({
      tone: 'success',
      message: `Berkas Excel (.csv) untuk "${activeFilterLabel}" (${target.length} siswa) berhasil diunduh.`,
    });
  };

  // Dedicated, privacy-safe lookup experience for Portal Orang Tua (outsiders)
  if (isParent) {
    const trimmed = parentQuery.trim();

    return (
      <main className="flex-1 px-4 sm:px-gutter-lg pb-gutter-lg flex flex-col gap-gutter-md max-w-5xl w-full mx-auto">
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Icon name="fact_check" className="text-[22px]" />
            </div>
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-title-lg text-on-surface">
                Daftar Nama &amp; Penempatan Kelas Calon Siswa
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Lihat daftar penempatan kelas resmi atau cari nama calon siswa di {settings.schoolName || SCHOOL_NAME}.
              </p>
            </div>
          </div>

          <label className="relative flex items-center">
            <Icon
              name="search"
              className="absolute left-3.5 text-[18px] text-on-surface-variant pointer-events-none"
            />
            <input
              type="text"
              value={parentQuery}
              onChange={(e) => setParentQuery(e.target.value)}
              placeholder="Cari nama calon siswa atau kelas (misal: Andi, Kelas A)..."
              aria-label="Cari nama calon siswa"
              className="w-full rounded-xl border border-outline-variant bg-surface-container-low pl-10 pr-10 py-3 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            {parentQuery && (
              <button
                type="button"
                onClick={() => setParentQuery('')}
                aria-label="Bersihkan pencarian"
                className="absolute right-3 w-7 h-7 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
              >
                <Icon name="close" className="text-[16px]" />
              </button>
            )}
          </label>
        </section>

        {parentMatches.length === 0 ? (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg text-center flex flex-col items-center gap-2 py-8">
            <Icon name="search_off" className="text-[28px] text-on-surface-variant" />
            <p className="font-body text-body-md text-on-surface-variant">
              {trimmed
                ? `Tidak ditemukan calon siswa dengan kata kunci "${trimmed}".`
                : 'Belum ada data calon siswa yang ditampilkan.'}
            </p>
            {trimmed && (
              <button
                type="button"
                onClick={() => setParentQuery('')}
                className="mt-1 px-3.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant font-label text-label-md text-primary hover:border-primary/40 transition-colors"
              >
                Tampilkan Semua ({publicEntries.length})
              </button>
            )}
          </section>
        ) : (
          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="font-headline text-title-lg text-on-surface">
                  {trimmed
                    ? `Hasil Pencarian (${parentMatches.length})`
                    : `Daftar Penempatan Kelas (${parentMatches.length} Siswa)`}
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Informasi penempatan kelas resmi {settings.academicYear || ACADEMIC_YEAR}
                </p>
              </div>
              {trimmed && (
                <button
                  type="button"
                  onClick={() => setParentQuery('')}
                  className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                >
                  Tampilkan Semua ({publicEntries.length})
                </button>
              )}
            </header>

            <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-md py-3 text-on-surface-variant whitespace-nowrap">
                      <span className="font-label text-label-md">Nama Calon Siswa</span>
                    </th>
                    <th scope="col" className="px-gutter-md py-3 text-on-surface-variant text-center whitespace-nowrap">
                      <span className="font-label text-label-md">Penempatan Kelas</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {parentMatches.map((entry) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-surface-container-low/60 transition-colors duration-state-change"
                    >
                      <td className="px-gutter-md py-3.5 text-on-surface whitespace-nowrap">
                        <span className="font-body text-body-md font-semibold">{entry.name}</span>
                      </td>
                      <td className="px-gutter-md py-3.5 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full whitespace-nowrap ${getClassBadgeClasses(
                            entry.classGroup
                          )}`}
                        >
                          <span className="font-label text-label-md">{entry.classGroup}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        )}
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 sm:px-gutter-lg pb-gutter-lg flex flex-col gap-gutter-md">
        {/* Printable official header (visible only on PDF print) */}
        <div className="hidden print-only mb-4 pb-3 border-b border-gray-400">
          <h1 className="text-xl font-bold text-gray-900">
            Laporan Hasil Perankingan &amp; Penempatan Kelas ({settings.academicYear || ACADEMIC_YEAR})
          </h1>
          <p className="text-sm text-gray-700">
            {settings.schoolName || SCHOOL_NAME} · Metode Simple Multi-Attribute Rating Technique (SMART) · Filter:{' '}
            {activeFilterLabel}
          </p>
        </div>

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
            <div className="no-print flex items-center gap-2 flex-wrap">
              <label className="relative flex items-center">
                <Icon
                  name="search"
                  className="absolute left-3 text-[16px] text-on-surface-variant pointer-events-none"
                />
                <input
                  type="text"
                  value={parentQuery}
                  onChange={(e) => setParentQuery(e.target.value)}
                  placeholder="Cari nama siswa..."
                  aria-label="Cari nama siswa di ranking"
                  className="w-52 sm:w-60 rounded-lg border border-outline-variant bg-surface-container-low pl-9 pr-7 py-1.5 text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
                />
                {parentQuery && (
                  <button
                    type="button"
                    onClick={() => setParentQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-1.5 w-6 h-6 rounded-md flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                  >
                    <Icon name="close" className="text-[14px]" />
                  </button>
                )}
              </label>
              {activeFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                >
                  Tampilkan Semua ({rankedStudents.length})
                </button>
              )}
            </div>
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
                  {criteria.map((c) => (
                    <th
                      key={c.key}
                      scope="col"
                      className="px-gutter-md py-3 text-on-surface-variant tabular-nums whitespace-nowrap"
                    >
                      <span className="font-label text-label-md">{c.shortName}</span>
                    </th>
                  ))}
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
                      colSpan={5 + criteria.length}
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
                        {criteria.map((c) => (
                          <td
                            key={c.key}
                            className="px-gutter-md py-3.5 text-on-surface tabular-nums whitespace-nowrap"
                          >
                            <span className="font-body text-body-md">
                              {row.shortLabels[c.key] ?? '-'}
                            </span>
                          </td>
                        ))}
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
