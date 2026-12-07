import React, { useEffect, useMemo, useRef, useState } from 'react';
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

interface DataCalonSiswaPageProps {
  focusSchedule?: boolean;
}

export function DataCalonSiswaPage({ focusSchedule = false }: DataCalonSiswaPageProps) {
  const {
    criteria,
    computedStudents,
    cohortStats,
    selectedStudentId,
    setSelectedStudentId,
    saveStudent,
    pushToast,
  } = useSpk();

  const scheduleInputRef = useRef<HTMLInputElement>(null);

  const defaultScores = useMemo<Record<CriterionKey, string>>(
    () => ({
      c1: criteria[0]?.subCriteria[0]?.id ?? '',
      c2: criteria[1]?.subCriteria[0]?.id ?? '',
      c3: criteria[2]?.subCriteria[1]?.id ?? criteria[2]?.subCriteria[0]?.id ?? '',
      c4: criteria[3]?.subCriteria[0]?.id ?? '',
    }),
    [criteria]
  );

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
  const [scores, setScores] = useState<Record<CriterionKey, string>>(
    selectedEntry?.student.scores ?? defaultScores
  );

  // Sync form when user selects a different row (or arrives via Dashboard search)
  useEffect(() => {
    if (selectedEntry) {
      setEditingId(selectedEntry.student.id);
      setName(selectedEntry.student.name);
      setSchedule(selectedEntry.student.schedule);
      setDocuments({ ...selectedEntry.student.documents });
      setScores({ ...selectedEntry.student.scores });
    }
  }, [selectedEntry]);

  // Focus & smoothly reveal the schedule input when entered via Jadwal Observasi sidebar item
  useEffect(() => {
    if (focusSchedule && scheduleInputRef.current) {
      scheduleInputRef.current.focus();
    }
  }, [focusSchedule]);

  // Sort table matching Stitch layout (scored descending first, then pending at bottom)
  // Or chronological schedule order when opened from Jadwal Observasi icon
  const displayedRows = useMemo(() => {
    const copy = [...computedStudents];
    if (focusSchedule) {
      return copy.sort((a, b) => a.student.schedule.localeCompare(b.student.schedule));
    }
    return copy.sort((a, b) => {
      if (a.totalScore !== null && b.totalScore !== null) {
        return b.totalScore - a.totalScore;
      }
      if (a.totalScore !== null) return -1;
      if (b.totalScore !== null) return 1;
      return a.student.name.localeCompare(b.student.name);
    });
  }, [computedStudents, focusSchedule]);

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
              <button
                type="button"
                onClick={handleStartNew}
                title="Tambah calon siswa baru"
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-primary/40 transition-colors whitespace-nowrap"
              >
                <Icon name="person_add" className="text-[15px] text-primary" />
                <span className="font-label text-label-sm">Baru</span>
              </button>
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
                ref={scheduleInputRef}
                type="datetime-local"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className={`w-full rounded-lg border bg-surface-container-low px-3.5 py-2 text-body-md text-on-surface tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-colors ${
                  focusSchedule ? 'border-primary ring-2 ring-primary/20' : 'border-outline-variant'
                }`}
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

            {/* 4 Criteria Dropdown Selects */}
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
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-lg bg-primary text-on-primary hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-opacity duration-state-change shadow-sm mt-1"
            >
              <Icon name="save" className="text-[18px]" />
              <span className="font-label text-label-lg">Simpan &amp; Hitung SMART</span>
            </button>
          </form>
        </article>

        {/* Right Card (7 cols) */}
        <article className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                {focusSchedule
                  ? 'Jadwal Observasi Calon Siswa'
                  : 'Daftar Calon Siswa Terdaftar'}
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                {focusSchedule
                  ? 'Diurutkan berdasarkan waktu sesi observasi terdekat'
                  : 'Rekap status berkas, jadwal observasi, dan kelas'}
              </p>
            </div>
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary-container text-on-primary-container shrink-0 whitespace-nowrap">
              <span className="font-label text-label-md tabular-nums">
                {cohortStats.totalRegistered} Terdaftar
              </span>
            </span>
          </header>

          <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-3 py-3 text-on-surface-variant whitespace-nowrap">
                    <span className="font-label text-label-md">Nama Siswa</span>
                  </th>
                  <th scope="col" className="px-3 py-3 text-on-surface-variant whitespace-nowrap">
                    <span className="font-label text-label-md">Status Berkas</span>
                  </th>
                  <th scope="col" className="px-3 py-3 text-on-surface-variant whitespace-nowrap">
                    <span className="font-label text-label-md">Jadwal Observasi</span>
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-3 text-on-surface-variant text-right whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Skor Akhir</span>
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-3 text-on-surface-variant text-center whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Kelas</span>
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
                {displayedRows.map((row) => {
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
                })}
              </tbody>
            </table>
          </div>
        </article>
      </main>
  );
}
