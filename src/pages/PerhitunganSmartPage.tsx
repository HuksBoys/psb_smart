import React, { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { useSpk } from '../context/SpkContext';
import { formatWeightShort } from '../utils/smart';

export function PerhitunganSmartPage() {
  const {
    navigate,
    criteria,
    normalizedWeights,
    computedStudents,
    rankedStudents,
    recalculateAll,
    lastRecalculatedAt,
  } = useSpk();

  const [isSpinning, setIsSpinning] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Table 1: all observed/scored candidates in original registration order
  const matrixRows = useMemo(
    () => computedStudents.filter((s) => s.totalScore !== null),
    [computedStudents]
  );

  const handleRecalculate = () => {
    setIsSpinning(true);
    recalculateAll();
    window.setTimeout(() => setIsSpinning(false), 450);
  };

  return (
    <main className="flex-1 px-4 sm:px-gutter-lg pb-gutter-lg flex flex-col gap-gutter-md">
        {/* Top Formula Banner */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Icon name="functions" className="text-[22px]" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-body text-body-sm text-on-surface-variant">
                Simple Multi-Attribute Rating Technique (SMART)
                {lastRecalculatedAt ? ` · Diperbarui ${lastRecalculatedAt}` : ''}
              </span>
              <p className="font-mono text-title-lg text-on-surface font-semibold">
                Rumus Akhir SMART: u(ai) = Σ (wj × ui(ai))
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRecalculate}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-lg bg-primary text-on-primary hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-opacity duration-state-change shadow-sm whitespace-nowrap"
          >
            <Icon
              name="refresh"
              className={`text-[18px] transition-transform duration-300 ${
                isSpinning ? 'rotate-180' : ''
              }`}
            />
            <span className="font-label text-label-lg">Hitung Ulang Semua Data</span>
          </button>
        </section>

        {/* Card 1: Matriks Nilai Kriteria & Normalisasi Bobot */}
        <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <header>
            <h2 className="font-headline text-title-lg text-on-surface">
              Tabel 1: Matriks Nilai Kriteria &amp; Normalisasi Bobot
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Nilai konversi mentah sub-kriteria sebelum dikalikan bobot normalisasi Wj
            </p>
          </header>

          <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant whitespace-nowrap">
                    <span className="font-label text-label-md">Calon Siswa</span>
                  </th>
                  {criteria.map((c) => (
                    <th
                      key={c.key}
                      scope="col"
                      className="px-gutter-md py-3 text-on-surface-variant text-right whitespace-nowrap tabular-nums"
                    >
                      <span className="font-label text-label-md">
                        {c.code}: {c.shortName} (w={formatWeightShort(normalizedWeights[c.key])})
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {matrixRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-gutter-md py-8 text-center font-body text-body-md text-on-surface-variant"
                    >
                      Belum ada calon siswa dengan berkas lengkap untuk dihitung.
                    </td>
                  </tr>
                ) : (
                  matrixRows.map((row) => (
                    <tr
                      key={row.student.id}
                      className="hover:bg-surface-container-low/60 transition-colors duration-state-change"
                    >
                      <td className="px-gutter-md py-3.5 text-on-surface whitespace-nowrap">
                        <span className="font-body text-body-md font-medium">
                          {row.student.name}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5 text-right tabular-nums">
                        <span className="font-mono text-mono-md text-on-surface">
                          {row.rawValues.c1}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5 text-right tabular-nums">
                        <span className="font-mono text-mono-md text-on-surface">
                          {row.rawValues.c2}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5 text-right tabular-nums">
                        <span className="font-mono text-mono-md text-on-surface">
                          {row.rawValues.c3}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5 text-right tabular-nums">
                        <span className="font-mono text-mono-md text-on-surface">
                          {row.rawValues.c4}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        {/* Card 2: Nilai Utility & Skor Akhir */}
        <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-md flex-wrap">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Tabel 2: Nilai Utility &amp; Skor Akhir
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Hasil perkalian nilai utility masing-masing kriteria dengan bobot normalisasi · Klik baris untuk rincian rumus
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('ranking')}
              className="font-label text-label-md text-primary hover:underline shrink-0 whitespace-nowrap"
            >
              Lihat Ranking &amp; Kelas
            </button>
          </header>

          <div className="border border-outline-variant rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant whitespace-nowrap">
                    <span className="font-label text-label-md">Calon Siswa</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant text-right whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Utility C1</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant text-right whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Utility C2</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant text-right whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Utility C3</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant text-right whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Utility C4</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-3 text-on-surface-variant text-right whitespace-nowrap"
                  >
                    <span className="font-label text-label-md">Total Nilai Akhir</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {rankedStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-gutter-md py-8 text-center font-body text-body-md text-on-surface-variant"
                    >
                      Belum ada hasil perhitungan SMART.
                    </td>
                  </tr>
                ) : (
                  rankedStudents.map((row, idx) => {
                    const isTop = idx === 0;
                    const isExpanded = expandedId === row.student.id;
                    return (
                      <React.Fragment key={row.student.id}>
                        <tr
                          onClick={() =>
                            setExpandedId((prev) =>
                              prev === row.student.id ? null : row.student.id
                            )
                          }
                          className={`cursor-pointer transition-colors duration-state-change ${
                            isTop
                              ? 'bg-primary-container/45 hover:bg-primary-container/65'
                              : 'hover:bg-surface-container-low/60'
                          }`}
                        >
                          <td className="px-gutter-md py-3.5 text-on-surface whitespace-nowrap">
                            <span
                              className={`font-body text-body-md ${
                                isTop ? 'font-semibold' : 'font-medium'
                              }`}
                            >
                              {row.student.name}
                            </span>
                          </td>
                          <td className="px-gutter-md py-3.5 text-right tabular-nums">
                            <span className="font-mono text-mono-md text-on-surface">
                              {row.utilities.c1.toFixed(1)}
                            </span>
                          </td>
                          <td className="px-gutter-md py-3.5 text-right tabular-nums">
                            <span className="font-mono text-mono-md text-on-surface">
                              {row.utilities.c2.toFixed(1)}
                            </span>
                          </td>
                          <td className="px-gutter-md py-3.5 text-right tabular-nums">
                            <span className="font-mono text-mono-md text-on-surface">
                              {row.utilities.c3.toFixed(1)}
                            </span>
                          </td>
                          <td className="px-gutter-md py-3.5 text-right tabular-nums">
                            <span className="font-mono text-mono-md text-on-surface">
                              {row.utilities.c4.toFixed(1)}
                            </span>
                          </td>
                          <td className="px-gutter-md py-3.5 text-right tabular-nums">
                            {isTop ? (
                              <span className="font-mono text-title-md font-bold text-primary">
                                {row.totalScore?.toFixed(1)}
                              </span>
                            ) : (
                              <span className="font-mono text-mono-md font-semibold text-on-surface">
                                {row.totalScore?.toFixed(1)}
                              </span>
                            )}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-surface-container-low/80">
                            <td colSpan={6} className="px-gutter-md py-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm">
                                <span className="font-mono text-on-surface-variant tabular-nums">
                                  u({row.student.name}) = ({formatWeightShort(normalizedWeights.c1)}×
                                  {row.rawValues.c1}) + ({formatWeightShort(normalizedWeights.c2)}×
                                  {row.rawValues.c2}) + ({formatWeightShort(normalizedWeights.c3)}×
                                  {row.rawValues.c3}) + ({formatWeightShort(normalizedWeights.c4)}×
                                  {row.rawValues.c4}) ={' '}
                                  <strong className="text-primary">
                                    {(
                                      normalizedWeights.c1 * row.rawValues.c1 +
                                      normalizedWeights.c2 * row.rawValues.c2 +
                                      normalizedWeights.c3 * row.rawValues.c3 +
                                      normalizedWeights.c4 * row.rawValues.c4
                                    ).toFixed(1)}
                                  </strong>
                                  {row.isPreset ? ' · Tekan "Hitung Ulang Semua Data" untuk sinkronisasi penuh' : ''}
                                </span>
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  Rekomendasi: <span className="text-on-surface">{row.classGroup}</span>
                                </span>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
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
