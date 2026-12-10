import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { useSpk } from '../context/SpkContext';
import type { CriterionKey, SubCriterion } from '../types/spk';
import { getToneBadgeClasses } from '../utils/smart';

const TAB_EASE = [0.22, 1, 0.36, 1] as const;

const tabSlideVariants = {
  enter: (dir: 1 | -1) => ({ opacity: 0, x: dir * 24 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: 1 | -1) => ({ opacity: 0, x: dir * -18 }),
};

export function MasterKriteriaPage() {
  const {
    criteria,
    totalWeight,
    saving,
    addCriterion,
    deleteCriterion,
    updateCriterionWeight,
    addSubCriterion,
    updateSubCriterion,
    deleteSubCriterion,
    pushToast,
  } = useSpk();

  const [activeKey, setActiveKey] = useState<CriterionKey>(() => criteria[0]?.key ?? 'c1');
  const [tabDir, setTabDir] = useState<1 | -1>(1);
  const activeCriterion = criteria.find((c) => c.key === activeKey) ?? criteria[0];

  useEffect(() => {
    if (!criteria.some((c) => c.key === activeKey) && criteria[0]) {
      setActiveKey(criteria[0].key);
    }
  }, [criteria, activeKey]);

  const handleSelectTab = (nextKey: CriterionKey) => {
    if (nextKey === activeKey) return;
    const nextIdx = criteria.findIndex((c) => c.key === nextKey);
    const currIdx = criteria.findIndex((c) => c.key === activeKey);
    setTabDir(nextIdx >= currIdx ? 1 : -1);
    setActiveKey(nextKey);
  };

  const [weightInput, setWeightInput] = useState(`${activeCriterion.weight}%`);
  const [newLabel, setNewLabel] = useState('');
  const [newScore, setNewScore] = useState('');

  // Inline modal edit state for a sub-criterion
  const [editingSub, setEditingSub] = useState<SubCriterion | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editScore, setEditScore] = useState('');

  // Add new criterion modal state
  const [showAddCriterion, setShowAddCriterion] = useState(false);
  const [critName, setCritName] = useState('');
  const [critShortName, setCritShortName] = useState('');
  const [critWeight, setCritWeight] = useState('');
  const [critDefaultSubLabel, setCritDefaultSubLabel] = useState('Sangat Baik');
  const [critDefaultSubScore, setCritDefaultSubScore] = useState('100');

  // Two-click delete confirmation for active criterion
  const [confirmDeleteCritKey, setConfirmDeleteCritKey] = useState<CriterionKey | null>(null);

  // Keep weight input synced when switching tabs or resetting demo data
  useEffect(() => {
    setWeightInput(`${activeCriterion.weight}%`);
    setConfirmDeleteCritKey(null);
  }, [activeCriterion.key, activeCriterion.weight]);

  const handleSaveWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(weightInput.replace('%', '').replace(',', '.').trim());
    if (Number.isNaN(numeric) || numeric < 0 || numeric > 100) {
      pushToast({
        tone: 'error',
        message: 'Masukkan nilai persentase bobot yang valid antara 0 hingga 100.',
      });
      return;
    }
    updateCriterionWeight(activeCriterion.key, numeric);
  };

  const handleCreateCriterion = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericWeight = parseFloat(critWeight.replace('%', '').replace(',', '.').trim());
    const numericSubScore = Number(critDefaultSubScore);

    if (!critName.trim()) {
      pushToast({
        tone: 'error',
        message: 'Nama kriteria wajib diisi terlebih dahulu.',
      });
      return;
    }
    if (Number.isNaN(numericWeight) || numericWeight < 0 || numericWeight > 100) {
      pushToast({
        tone: 'error',
        message: 'Bobot awal kriteria harus berada di rentang 0 hingga 100%.',
      });
      return;
    }
    if (!critDefaultSubLabel.trim() || Number.isNaN(numericSubScore) || numericSubScore < 1 || numericSubScore > 100) {
      pushToast({
        tone: 'error',
        message: 'Sub-kriteria awal wajib diisi dengan nilai konversi 1–100.',
      });
      return;
    }

    const createdKey = await addCriterion({
      name: critName.trim(),
      shortName: critShortName.trim() || undefined,
      weight: numericWeight,
      defaultSubLabel: critDefaultSubLabel.trim(),
      defaultSubScore: numericSubScore,
    });

    if (createdKey) {
      setShowAddCriterion(false);
      setCritName('');
      setCritShortName('');
      setCritWeight('');
      setCritDefaultSubLabel('Sangat Baik');
      setCritDefaultSubScore('100');
      handleSelectTab(createdKey);
    }
  };

  const handleAddSub = (e: React.FormEvent) => {
    e.preventDefault();
    const scoreNum = Number(newScore);
    if (!newLabel.trim()) {
      pushToast({
        tone: 'error',
        message: `Mohon isi ${activeCriterion.inputLabel.toLowerCase()} terlebih dahulu.`,
      });
      return;
    }
    if (Number.isNaN(scoreNum) || scoreNum < 1 || scoreNum > 100) {
      pushToast({
        tone: 'error',
        message: 'Nilai konversi harus berada di rentang 1 sampai 100.',
      });
      return;
    }
    addSubCriterion(activeCriterion.key, newLabel, scoreNum);
    setNewLabel('');
    setNewScore('');
  };

  const openEditModal = (sub: SubCriterion) => {
    setEditingSub(sub);
    setEditLabel(sub.label);
    setEditScore(String(sub.score));
  };

  const handleConfirmEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub) return;
    const scoreNum = Number(editScore);
    if (!editLabel.trim() || Number.isNaN(scoreNum) || scoreNum < 1 || scoreNum > 100) {
      pushToast({
        tone: 'error',
        message: 'Label wajib diisi dan nilai konversi harus antara 1–100.',
      });
      return;
    }
    updateSubCriterion(activeCriterion.key, editingSub.id, editLabel, scoreNum);
    setEditingSub(null);
  };

  const handleDelete = (sub: SubCriterion) => {
    if (activeCriterion.subCriteria.length <= 1) {
      pushToast({
        tone: 'warning',
        message: 'Minimal harus terdapat 1 sub-kriteria pada setiap kriteria.',
      });
      return;
    }
    deleteSubCriterion(activeCriterion.key, sub.id);
  };

  const isWeightValid = totalWeight === 100;
  const isOverWeight = totalWeight > 100;
  const weightDiff = Math.round(Math.abs(totalWeight - 100) * 10) / 10;

  const previewWeightVal = parseFloat(critWeight.replace('%', '').replace(',', '.').trim());
  const projectedTotal = Number.isNaN(previewWeightVal)
    ? totalWeight
    : Math.round((totalWeight + previewWeightVal) * 10) / 10;

  return (
    <>
      <main className="flex-1 px-4 sm:px-gutter-lg pb-gutter-lg flex flex-col gap-gutter-md">
        {/* Top Horizontal Tabs + Add Criterion Button + Total Bobot Pill */}
        <section className="flex flex-wrap items-center justify-between gap-gutter-md bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md">
          <div role="tablist" aria-label="Kriteria SMART" className="flex flex-wrap items-center gap-2">
            {criteria.map((c) => {
              const isSelected = c.key === activeCriterion.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectTab(c.key)}
                  className={
                    isSelected
                      ? 'relative px-3.5 py-2 rounded-lg text-on-primary transition-colors duration-state-change whitespace-nowrap'
                      : 'relative px-3.5 py-2 rounded-lg bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface transition-colors duration-state-change whitespace-nowrap'
                  }
                >
                  {isSelected && (
                    <motion.span
                      layoutId="criteria-tab-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`relative z-10 tabular-nums ${
                      isSelected
                        ? 'font-label text-label-lg'
                        : 'font-body text-body-md font-medium'
                    }`}
                  >
                    {c.order}. {c.name} ({c.weight}%)
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowAddCriterion(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-primary/50 bg-primary-container/30 text-on-primary-container hover:bg-primary-container/60 transition-colors duration-state-change whitespace-nowrap"
            >
              <Icon name="add_circle" className="text-[16px]" />
              <span className="font-label text-label-md">Tambah Kriteria</span>
            </button>
          </div>

          <span
            role="status"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full shrink-0 whitespace-nowrap ${
              isWeightValid
                ? 'bg-success-container text-on-success-container'
                : 'bg-error-container text-on-error-container'
            }`}
          >
            <Icon
              name={isWeightValid ? 'check_circle' : 'cancel'}
              filled
              className="text-[16px]"
            />
            <span className="font-label text-label-md tabular-nums">
              {isWeightValid
                ? 'Total Bobot: 100%'
                : isOverWeight
                ? `Bobot Berlebih: ${totalWeight}% (+${weightDiff}%)`
                : `Bobot Kurang: ${totalWeight}% (-${weightDiff}%)`}
            </span>
          </span>
        </section>

        {/* Two-Column Grid (8 cols Left / 4 cols Right) */}
        <AnimatePresence mode="wait" initial={false} custom={tabDir}>
          <motion.section
            key={activeCriterion.key}
            custom={tabDir}
            variants={tabSlideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.18, ease: TAB_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start"
          >
          {/* Left Card (8 cols) */}
          <article className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-gutter-md">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Daftar Sub-Kriteria - {activeCriterion.name}
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Skala konversi nilai utility untuk kriteria {activeCriterion.code} (Bobot{' '}
                  {activeCriterion.weight}%)
                </p>
              </div>
            </header>

            <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-md py-3 text-on-surface-variant whitespace-nowrap">
                      <span className="font-label text-label-md">
                        {activeCriterion.rangeColumnLabel}
                      </span>
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 text-on-surface-variant text-center whitespace-nowrap"
                    >
                      <span className="font-label text-label-md">Nilai Konversi</span>
                    </th>
                    <th scope="col" className="px-gutter-md py-3 text-on-surface-variant whitespace-nowrap">
                      <span className="font-label text-label-md">Kategori</span>
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 text-on-surface-variant text-right whitespace-nowrap"
                    >
                      <span className="font-label text-label-md">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {activeCriterion.subCriteria.map((sub, idx) => (
                    <tr
                      key={sub.id}
                      className="hover:bg-surface-container-low/60 transition-colors duration-state-change"
                    >
                      <td className="px-gutter-md py-3.5 text-on-surface tabular-nums">
                        <span className="font-body text-body-md font-medium">{sub.label}</span>
                      </td>
                      <td className="px-gutter-md py-3.5 text-center tabular-nums">
                        <span
                          className={`font-mono text-mono-md ${
                            idx === 0 && sub.score >= 100
                              ? 'text-primary font-semibold'
                              : 'text-on-surface'
                          }`}
                        >
                          {sub.score}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full whitespace-nowrap ${getToneBadgeClasses(
                            sub.tone
                          )}`}
                        >
                          <span className="font-label text-label-md">{sub.category}</span>
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(sub)}
                            aria-label={`Edit sub-kriteria ${sub.label}`}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors"
                          >
                            <Icon name="edit" className="text-[18px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(sub)}
                            aria-label={`Hapus sub-kriteria ${sub.label}`}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-on-error-container hover:bg-error-container transition-colors"
                          >
                            <Icon name="delete" className="text-[18px]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          {/* Right Column Stacked Cards (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-gutter-md">
            {/* Top Card: Pengaturan Bobot Kriteria */}
            <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-headline text-title-lg text-on-surface">
                    Pengaturan Bobot Kriteria
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Kriteria aktif: {activeCriterion.code} · {activeCriterion.name}
                  </p>
                </div>
                {criteria.length > 1 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      if (confirmDeleteCritKey !== activeCriterion.key) {
                        setConfirmDeleteCritKey(activeCriterion.key);
                        return;
                      }
                      setConfirmDeleteCritKey(null);
                      await deleteCriterion(activeCriterion.key);
                    }}
                    title={
                      confirmDeleteCritKey === activeCriterion.key
                        ? 'Klik sekali lagi untuk menghapus kriteria ini'
                        : `Hapus kriteria ${activeCriterion.code}`
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      confirmDeleteCritKey === activeCriterion.key
                        ? 'bg-error-container border-error/40 text-on-error-container'
                        : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-error-container hover:border-error/40'
                    }`}
                  >
                    <Icon name="delete" className="text-[15px]" />
                    <span className="font-label text-label-sm">
                      {confirmDeleteCritKey === activeCriterion.key ? 'Yakin Hapus?' : 'Hapus'}
                    </span>
                  </button>
                )}
              </header>

              <form onSubmit={handleSaveWeight} className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Persentase Bobot (Wj)
                  </span>
                  <input
                    type="text"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    placeholder="Contoh: 40%"
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface tabular-nums focus:border-secondary focus:ring-2 focus:ring-secondary/20 focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-lg bg-secondary text-on-secondary hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary transition-opacity duration-state-change shadow-sm"
                >
                  <span className="font-label text-label-lg">Simpan Bobot</span>
                </button>
              </form>
            </article>

            {/* Bottom Card: Tambah Sub-Kriteria Baru */}
            <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <header>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Tambah Sub-Kriteria Baru
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Tambahkan rentang nilai konversi baru
                </p>
              </header>

              <form onSubmit={handleAddSub} className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-gutter-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      {activeCriterion.inputLabel}
                    </span>
                    <input
                      type="text"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder={activeCriterion.inputPlaceholder}
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Nilai Konversi (1-100)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={newScore}
                      onChange={(e) => setNewScore(e.target.value)}
                      placeholder="Contoh: 10"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-lg bg-primary text-on-primary hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-opacity duration-state-change shadow-sm"
                >
                  <span className="font-label text-label-lg">+ Tambah Data</span>
                </button>
              </form>
            </article>
          </div>
          </motion.section>
        </AnimatePresence>
      </main>

      {/* Edit Sub-Criterion Modal */}
      {editingSub && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-sub-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setEditingSub(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleConfirmEdit}
            className="relative z-10 w-full max-w-md rounded-xl bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="edit-sub-title" className="font-headline text-title-lg text-on-surface">
                  Edit Sub-Kriteria
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {activeCriterion.code}: {activeCriterion.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                aria-label="Tutup dialog edit"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                {activeCriterion.inputLabel}
              </span>
              <input
                type="text"
                value={editLabel}
                onChange={(e) => setEditLabel(e.target.value)}
                required
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Nilai Konversi (1-100)
              </span>
              <input
                type="number"
                min={1}
                max={100}
                value={editScore}
                onChange={(e) => setEditScore(e.target.value)}
                required
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="px-4 py-2 rounded-lg bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Criterion Modal */}
      {showAddCriterion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-criterion-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setShowAddCriterion(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleCreateCriterion}
            className="relative z-10 w-full max-w-lg rounded-xl bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="add-criterion-title" className="font-headline text-title-lg text-on-surface">
                  Tambah Kriteria SMART Baru
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Kriteria baru otomatis ditambahkan ke penilaian calon siswa &amp; matriks SMART
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCriterion(false)}
                aria-label="Tutup dialog tambah kriteria"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="font-label text-label-md text-on-surface">
                  Nama Kriteria
                </span>
                <input
                  type="text"
                  value={critName}
                  onChange={(e) => setCritName(e.target.value)}
                  placeholder="Contoh: Kemampuan Baca Al-Qur'an"
                  required
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Label Singkat Tabel (Opsional)
                </span>
                <input
                  type="text"
                  value={critShortName}
                  onChange={(e) => setCritShortName(e.target.value)}
                  placeholder="Contoh: Baca Qur'an"
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Bobot Awal (%)
                </span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={100}
                  value={critWeight}
                  onChange={(e) => setCritWeight(e.target.value)}
                  placeholder="Contoh: 10"
                  required
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Sub-Kriteria Awal
                </span>
                <input
                  type="text"
                  value={critDefaultSubLabel}
                  onChange={(e) => setCritDefaultSubLabel(e.target.value)}
                  placeholder="Contoh: Sangat Baik"
                  required
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Nilai Konversi Awal (1-100)
                </span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={critDefaultSubScore}
                  onChange={(e) => setCritDefaultSubScore(e.target.value)}
                  required
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-body-md text-on-surface tabular-nums focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>
            </div>

            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-body-sm ${
                projectedTotal === 100
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-error-container text-on-error-container'
              }`}
            >
              <Icon
                name={projectedTotal === 100 ? 'check_circle' : 'cancel'}
                filled
                className="text-[16px] shrink-0"
              />
              <span className="font-body text-body-sm tabular-nums">
                {projectedTotal === 100
                  ? 'Simulasi Total Bobot setelah ditambah: 100% (Pas).'
                  : projectedTotal > 100
                  ? `Simulasi Total Bobot: ${projectedTotal}% (Bobot Berlebih — sesuaikan bobot kriteria lain agar 100%).`
                  : `Simulasi Total Bobot: ${projectedTotal}% (Bobot Kurang — perlu tambahan hingga 100%).`}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddCriterion(false)}
                className="px-4 py-2 rounded-lg bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:opacity-95 disabled:opacity-60 transition-opacity"
              >
                {saving ? 'Menyimpan...' : 'Simpan Kriteria'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
