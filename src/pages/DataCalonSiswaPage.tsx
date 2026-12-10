import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useSpk } from '../context/SpkContext';
import type { CriterionKey, DocumentChecklist } from '../types/spk';
import { formatScheduleId, getClassBadgeClasses } from '../utils/smart';

interface DocItem {
  key: keyof DocumentChecklist;
  label: string;
}

const DOC_ITEMS: DocItem[] = [
  { key: 'biodata', label: 'Biodata' },
  { key: 'aktaKelahiran', label: 'Akta Kelahiran' },
  { key: 'kartuKeluarga', label: 'Kartu Keluarga' },
  { key: 'suratLulusTk', label: 'Surat Lulus TK' },
];

type StudentSortKey = 'name' | 'docs' | 'schedule' | 'score' | 'classGroup';
type SortDirection = 'asc' | 'desc';

const CLASS_ORDER: Record<string, number> = {
  'Kelas A': 1,
  'Kelas B': 2,
  'Kelas C': 3,
  'Kelas D': 4,
  Proses: 5,
  'Belum Memenuhi': 6,
};

const SORT_OPTIONS: Array<{ key: StudentSortKey; label: string }> = [
  { key: 'score', label: 'Skor Akhir' },
  { key: 'name', label: 'Nama Siswa' },
  { key: 'docs', label: 'Status Berkas' },
  { key: 'schedule', label: 'Jadwal Observasi' },
  { key: 'classGroup', label: 'Kelas' },
];

function getDefaultDirection(key: StudentSortKey): SortDirection {
  return key === 'score' || key === 'docs' ? 'desc' : 'asc';
}

export function DataCalonSiswaPage() {
  const {
    criteria,
    computedStudents,
    cohortStats,
    selectedStudentId,
    setSelectedStudentId,
    saveStudent,
    deleteStudent,
    saving,
    pushToast,
  } = useSpk();

  const [sortKey, setSortKey] = useState<StudentSortKey>('score');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [docsFilter, setDocsFilter] = useState<'all' | 'complete' | 'pending'>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [scheduleDateFilter, setScheduleDateFilter] = useState<string>('');

  const handleSortBy = (key: StudentSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(getDefaultDirection(key));
    }
  };

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    docsFilter !== 'all' ||
    classFilter !== 'all' ||
    scheduleDateFilter !== '';

  const handleResetFilters = () => {
    setSearchQuery('');
    setDocsFilter('all');
    setClassFilter('all');
    setScheduleDateFilter('');
  };

  const defaultScores = useMemo<Record<CriterionKey, string>>(() => {
    const next: Record<CriterionKey, string> = {};
    for (const c of criteria) {
      if (c.key === 'c3' && c.subCriteria[1]?.id) {
        next[c.key] = c.subCriteria[1].id;
      } else {
        next[c.key] = c.subCriteria[0]?.id ?? '';
      }
    }
    return next;
  }, [criteria]);

  const selectedEntry = useMemo(
    () => computedStudents.find((item) => item.student.id === selectedStudentId) ?? null,
    [computedStudents, selectedStudentId]
  );

  const [editingId, setEditingId] = useState<string | undefined>(selectedEntry?.student.id);
  const [name, setName] = useState(selectedEntry?.student.name ?? '');
  const [schedule, setSchedule] = useState(
    selectedEntry?.student.schedule ?? '2026-03-17T09:00'
  );
  const [documents, setDocuments] = useState<DocumentChecklist>(
    selectedEntry?.student.documents ?? {
      biodata: true,
      aktaKelahiran: true,
      kartuKeluarga: true,
      suratLulusTk: true,
    }
  );
  const [scores, setScores] = useState<Record<CriterionKey, string>>({
    ...defaultScores,
    ...(selectedEntry?.student.scores ?? {}),
  });

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Sync form when user selects a different row (or arrives via Dashboard search)
  useEffect(() => {
    setConfirmDeleteId(null);
    if (selectedEntry) {
      setEditingId(selectedEntry.student.id);
      setName(selectedEntry.student.name);
      setSchedule(selectedEntry.student.schedule);
      setDocuments({ ...selectedEntry.student.documents });
      setScores({ ...defaultScores, ...selectedEntry.student.scores });
    }
  }, [selectedEntry, defaultScores]);

  // Filter by search text, document status, class group, and date, then sort
  const displayedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = computedStudents.filter((row) => {
      if (docsFilter === 'complete' && !row.isCompleteDocs) return false;
      if (docsFilter === 'pending' && row.isCompleteDocs) return false;
      if (classFilter !== 'all' && row.classGroup !== classFilter) return false;
      if (scheduleDateFilter && !row.student.schedule.startsWith(scheduleDateFilter)) return false;
      if (q) {
        const formattedDate = formatScheduleId(row.student.schedule).toLowerCase();
        const matches =
          row.student.name.toLowerCase().includes(q) ||
          row.classGroup.toLowerCase().includes(q) ||
          row.statusBerkas.toLowerCase().includes(q) ||
          formattedDate.includes(q);
        if (!matches) return false;
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'name':
          cmp = a.student.name.localeCompare(b.student.name, 'id', {
            sensitivity: 'base',
            numeric: true,
          });
          break;
        case 'docs':
          cmp = Number(a.isCompleteDocs) - Number(b.isCompleteDocs);
          break;
        case 'schedule':
          cmp = a.student.schedule.localeCompare(b.student.schedule);
          break;
        case 'score':
          cmp = (a.totalScore ?? -1) - (b.totalScore ?? -1);
          break;
        case 'classGroup':
          cmp = (CLASS_ORDER[a.classGroup] ?? 99) - (CLASS_ORDER[b.classGroup] ?? 99);
          break;
      }
      if (cmp !== 0) return cmp * dir;
      return a.student.name.localeCompare(b.student.name, 'id', {
        sensitivity: 'base',
        numeric: true,
      });
    });
  }, [
    computedStudents,
    searchQuery,
    docsFilter,
    classFilter,
    scheduleDateFilter,
    sortKey,
    sortDir,
  ]);

  const handleToggleDoc = (key: keyof DocumentChecklist) => {
    setDocuments((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleStartNew = () => {
    setSelectedStudentId(null);
    setEditingId(undefined);
    setName('');
    setSchedule('2026-03-17T09:00');
    setDocuments({
      biodata: true,
      aktaKelahiran: true,
      kartuKeluarga: true,
      suratLulusTk: true,
    });
    setScores({ ...defaultScores });
  };

  const handleSelectRow = (id: string) => {
    setSelectedStudentId(id);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast({
        tone: 'error',
        message: 'Mohon masukkan nama lengkap calon siswa terlebih dahulu.',
      });
      return;
    }
    saveStudent({
      id: editingId,
      name: name.trim(),
      schedule,
      documents,
      scores,
    });
  };

  return (
    <main className="flex-1 px-4 sm:px-gutter-lg pb-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        {/* Left Card (5 cols) */}
        <article className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Formulir Penilaian &amp; Berkas Calon Siswa
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                {editingId
                  ? 'Lengkapi verifikasi berkas, jadwal, dan skor kriteria SMART'
                  : 'Tambah pendaftaran calon siswa baru untuk seleksi SMART'}
              </p>
            </div>
            {editingId && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    if (confirmDeleteId !== editingId) {
                      setConfirmDeleteId(editingId);
                      return;
                    }
                    setConfirmDeleteId(null);
                    await deleteStudent(editingId);
                    handleStartNew();
                  }}
                  title={
                    confirmDeleteId === editingId
                      ? 'Klik sekali lagi untuk menghapus calon siswa'
                      : 'Hapus data calon siswa'
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                    confirmDeleteId === editingId
                      ? 'bg-error-container border-error/40 text-on-error-container'
                      : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-error-container hover:border-error/40'
                  }`}
                >
                  <Icon name="delete" className="text-[15px]" />
                  <span className="font-label text-label-sm">
                    {confirmDeleteId === editingId ? 'Yakin Hapus?' : 'Hapus'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleStartNew}
                  title="Tambah calon siswa baru"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary/40 transition-colors whitespace-nowrap"
                >
                  <Icon name="person_add" className="text-[15px] text-primary" />
                  <span className="font-label text-label-sm">Baru</span>
                </button>
              </div>
            )}
          </header>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Nama Lengkap Calon Siswa
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Calon Siswa 6"
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>

            <label id="jadwal" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Jadwal Observasi
              </span>
              <input
                type="datetime-local"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-colors"
              />
            </label>

            {/* Digital Document Verification Checklist */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-on-surface">
                Verifikasi Berkas Digital
              </span>
              <div className="grid grid-cols-2 gap-2">
                {DOC_ITEMS.map((doc) => {
                  const checked = documents[doc.key];
                  return (
                    <button
                      key={doc.key}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => handleToggleDoc(doc.key)}
                      className={
                        checked
                          ? 'flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-success-container border border-success/25 text-left transition-colors duration-state-change hover:border-success/50'
                          : 'flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-left transition-colors duration-state-change hover:border-outline'
                      }
                    >
                      <span
                        className={`font-body text-body-sm font-medium truncate ${
                          checked ? 'text-on-success-container' : 'text-on-surface-variant'
                        }`}
                      >
                        {doc.label}
                      </span>
                      <Icon
                        name={checked ? 'check_circle' : 'radio_button_unchecked'}
                        filled={checked}
                        className={`text-[16px] shrink-0 ${
                          checked ? 'text-on-success-container' : 'text-on-surface-variant'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Criteria Dropdown Selects */}
            <div className="grid grid-cols-1 gap-3 pt-1">
              {criteria.map((c) => {
                const currentVal = c.subCriteria.some((s) => s.id === scores[c.key])
                  ? scores[c.key]
                  : c.subCriteria[0]?.id ?? '';
                return (
                  <label key={c.key} className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">
                      {c.name} ({c.code})
                    </span>
                    <select
                      value={currentVal}
                      onChange={(e) =>
                        setScores((prev) => ({ ...prev, [c.key]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    >
                      {c.subCriteria.map((sub) => (
                        <option key={sub.id} value={sub.id} className="bg-surface-container-lowest">
                          {sub.label} ({sub.score})
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-lg bg-primary text-on-primary hover:opacity-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-opacity duration-state-change shadow-sm mt-1"
            >
              <Icon name="save" className="text-[18px]" />
              <span className="font-label text-label-lg">
                {saving ? 'Menyimpan...' : 'Simpan & Hitung SMART'}
              </span>
            </button>
          </form>
        </article>

        {/* Right Card (7 cols) */}
        <article className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Daftar Calon Siswa &amp; Jadwal Observasi
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Klik judul kolom atau pilih urutan untuk menyortir tabel
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center rounded-lg bg-surface-container-low border border-outline-variant overflow-hidden">
                <label className="sr-only" htmlFor="student-sort-select">
                  Urutkan daftar berdasarkan
                </label>
                <select
                  id="student-sort-select"
                  value={sortKey}
                  onChange={(e) => {
                    const nextKey = e.target.value as StudentSortKey;
                    setSortKey(nextKey);
                    setSortDir(getDefaultDirection(nextKey));
                  }}
                  className="bg-transparent px-2.5 py-1.5 font-label text-label-sm text-on-surface focus:outline-none"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key} className="bg-surface-container-lowest">
                      Urut: {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                  aria-label={
                    sortDir === 'asc'
                      ? 'Urutan menaik, klik untuk balik ke menurun'
                      : 'Urutan menurun, klik untuk balik ke menaik'
                  }
                  title={sortDir === 'asc' ? 'Urutan Naik (A–Z / Terkecil)' : 'Urutan Turun (Z–A / Terbesar)'}
                  className="px-2 py-1.5 border-l border-outline-variant text-primary hover:bg-surface-container transition-colors inline-flex items-center gap-1"
                >
                  <Icon
                    name={sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'}
                    className="text-[15px]"
                  />
                  <span className="font-label text-label-sm">
                    {sortDir === 'asc' ? 'Naik' : 'Turun'}
                  </span>
                </button>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary-container text-on-primary-container shrink-0 whitespace-nowrap">
                <span className="font-label text-label-md tabular-nums">
                  {hasActiveFilter
                    ? `${displayedRows.length} / ${cohortStats.totalRegistered} Siswa`
                    : `${cohortStats.totalRegistered} Terdaftar`}
                </span>
              </span>
            </div>
          </header>

          {/* Search & Multi-Attribute Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-1 min-w-[200px] flex items-center">
              <Icon
                name="search"
                className="absolute left-3 text-[16px] text-on-surface-variant pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama siswa (misal: Andi)..."
                aria-label="Cari nama calon siswa"
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-9 pr-8 py-2 text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 w-6 h-6 rounded-md flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
                >
                  <Icon name="close" className="text-[15px]" />
                </button>
              )}
            </label>

            <select
              aria-label="Filter status berkas"
              value={docsFilter}
              onChange={(e) => setDocsFilter(e.target.value as 'all' | 'complete' | 'pending')}
              className="rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all" className="bg-surface-container-lowest">
                Semua Berkas
              </option>
              <option value="complete" className="bg-surface-container-lowest">
                Berkas Lengkap
              </option>
              <option value="pending" className="bg-surface-container-lowest">
                Menunggu Berkas
              </option>
            </select>

            <select
              aria-label="Filter kelas"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all" className="bg-surface-container-lowest">
                Semua Kelas
              </option>
              <option value="Kelas A" className="bg-surface-container-lowest">
                Kelas A
              </option>
              <option value="Kelas B" className="bg-surface-container-lowest">
                Kelas B
              </option>
              <option value="Kelas C" className="bg-surface-container-lowest">
                Kelas C
              </option>
              <option value="Kelas D" className="bg-surface-container-lowest">
                Kelas D
              </option>
              <option value="Proses" className="bg-surface-container-lowest">
                Proses
              </option>
            </select>

            <input
              type="date"
              value={scheduleDateFilter}
              onChange={(e) => setScheduleDateFilter(e.target.value)}
              aria-label="Filter tanggal observasi"
              title="Filter berdasarkan tanggal observasi"
              className="rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1.5 text-body-sm text-on-surface tabular-nums focus:border-primary focus:outline-none"
            />

            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:border-primary/40 transition-colors whitespace-nowrap"
              >
                <Icon name="filter_alt_off" className="text-[15px]" />
                <span className="font-label text-label-sm">Reset</span>
              </button>
            )}
          </div>

          <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th
                    scope="col"
                    aria-sort={sortKey === 'name' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="px-3 py-3 text-on-surface-variant whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSortBy('name')}
                      className={`inline-flex items-center gap-1 font-label text-label-md transition-colors hover:text-on-surface ${
                        sortKey === 'name' ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      <span>Nama Siswa</span>
                      <Icon
                        name={
                          sortKey === 'name'
                            ? sortDir === 'asc'
                              ? 'arrow_upward'
                              : 'arrow_downward'
                            : 'unfold_more'
                        }
                        className="text-[15px]"
                      />
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortKey === 'docs' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="px-3 py-3 text-on-surface-variant whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSortBy('docs')}
                      className={`inline-flex items-center gap-1 font-label text-label-md transition-colors hover:text-on-surface ${
                        sortKey === 'docs' ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      <span>Status Berkas</span>
                      <Icon
                        name={
                          sortKey === 'docs'
                            ? sortDir === 'asc'
                              ? 'arrow_upward'
                              : 'arrow_downward'
                            : 'unfold_more'
                        }
                        className="text-[15px]"
                      />
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortKey === 'schedule' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="px-3 py-3 text-on-surface-variant whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSortBy('schedule')}
                      className={`inline-flex items-center gap-1 font-label text-label-md transition-colors hover:text-on-surface ${
                        sortKey === 'schedule' ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      <span>Jadwal Observasi</span>
                      <Icon
                        name={
                          sortKey === 'schedule'
                            ? sortDir === 'asc'
                              ? 'arrow_upward'
                              : 'arrow_downward'
                            : 'unfold_more'
                        }
                        className="text-[15px]"
                      />
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortKey === 'score' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="px-3 py-3 text-on-surface-variant text-right whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSortBy('score')}
                      className={`inline-flex items-center justify-end gap-1 font-label text-label-md transition-colors hover:text-on-surface ${
                        sortKey === 'score' ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      <span>Skor Akhir</span>
                      <Icon
                        name={
                          sortKey === 'score'
                            ? sortDir === 'asc'
                              ? 'arrow_upward'
                              : 'arrow_downward'
                            : 'unfold_more'
                        }
                        className="text-[15px]"
                      />
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortKey === 'classGroup' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="px-3 py-3 text-on-surface-variant text-center whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSortBy('classGroup')}
                      className={`inline-flex items-center justify-center gap-1 font-label text-label-md transition-colors hover:text-on-surface ${
                        sortKey === 'classGroup' ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      <span>Kelas</span>
                      <Icon
                        name={
                          sortKey === 'classGroup'
                            ? sortDir === 'asc'
                              ? 'arrow_upward'
                              : 'arrow_downward'
                            : 'unfold_more'
                        }
                        className="text-[15px]"
                      />
                    </button>
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-3 text-on-surface-variant text-right whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {displayedRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-md py-10 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <Icon name="search_off" className="text-[28px] text-on-surface-variant" />
                        <p className="font-body text-body-md text-on-surface-variant">
                          {hasActiveFilter
                            ? 'Tidak ada calon siswa yang cocok dengan pencarian atau filter saat ini.'
                            : 'Belum ada data calon siswa terdaftar.'}
                        </p>
                        {hasActiveFilter && (
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="mt-1 px-3.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant font-label text-label-md text-primary hover:border-primary/40 transition-colors"
                          >
                            Reset Pencarian &amp; Filter
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  displayedRows.map((row) => {
                    const isSelected = row.student.id === editingId;
                    return (
                      <tr
                        key={row.student.id}
                        onClick={() => handleSelectRow(row.student.id)}
                        className={`cursor-pointer transition-colors duration-state-change ${
                          isSelected
                            ? 'bg-primary-container/40 hover:bg-primary-container/60'
                            : 'hover:bg-surface-container-low/60'
                        }`}
                      >
                        <td className="px-3 py-3 text-on-surface whitespace-nowrap">
                          <span
                            className={`font-body text-body-md ${
                              isSelected ? 'font-semibold' : 'font-medium'
                            }`}
                          >
                            {row.student.name}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full whitespace-nowrap ${
                              row.isCompleteDocs
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-tertiary-container text-on-tertiary-container'
                            }`}
                          >
                            <span className="font-label text-label-md">{row.statusBerkas}</span>
                          </span>
                        </td>
                        <td className="px-3 py-3 text-on-surface-variant tabular-nums whitespace-nowrap">
                          <span className="font-body text-body-sm">
                            {formatScheduleId(row.student.schedule)}
                          </span>
                        </td>
                        <td
                          className={`px-3 py-3 text-right tabular-nums whitespace-nowrap ${
                            isSelected && row.totalScore !== null
                              ? 'text-primary'
                              : row.totalScore !== null
                              ? 'text-on-surface'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          <span
                            className={`font-mono text-mono-md ${
                              isSelected && row.totalScore !== null ? 'font-semibold' : ''
                            }`}
                          >
                            {row.totalScore !== null ? row.totalScore.toFixed(1) : '—'}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full whitespace-nowrap ${getClassBadgeClasses(
                              row.classGroup
                            )}`}
                          >
                            <span className="font-label text-label-md">{row.classGroup}</span>
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectRow(row.student.id);
                            }}
                            aria-label={`Edit ${row.student.name}`}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors"
                          >
                            <Icon name="edit" className="text-[18px]" />
                          </button>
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
