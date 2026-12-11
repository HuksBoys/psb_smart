import type { ComputedStudent, Criterion } from '../types/spk';

interface OfficialPdfReportProps {
  schoolName: string;
  academicYear: string;
  filterLabel: string;
  criteria: Criterion[];
  rows: ComputedStudent[];
}

function formatIndonesianDate(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function OfficialPdfReport({
  schoolName,
  academicYear,
  filterLabel,
  criteria,
  rows,
}: OfficialPdfReportProps) {
  const scoredRows = rows.filter((r) => r.totalScore !== null);
  const averageScore =
    scoredRows.length > 0
      ? (
          scoredRows.reduce((sum, r) => sum + (r.totalScore ?? 0), 0) /
          scoredRows.length
        ).toFixed(1)
      : '0.0';
  const acceptedCount = rows.filter((r) => r.admissionStatus === 'Diterima').length;
  const todayLabel = formatIndonesianDate(new Date());

  return (
    <section
      aria-label="Template Laporan Resmi PDF"
      className="hidden print-only print-report bg-white text-black w-full"
    >
      {/* Kop Surat Resmi sesuai template */}
      <header className="grid grid-cols-[72px_1fr_72px] items-center gap-3 pb-2.5">
        <div className="flex items-center justify-center">
          <img
            src="/assets/aistudio/sd-logo_b773ebf7.jpeg"
            alt={`Logo ${schoolName}`}
            className="w-[68px] h-[68px] object-contain"
          />
        </div>

        <div className="text-center leading-snug">
          <p className="text-[12.5px] font-bold uppercase tracking-wide">
            PEMERINTAH KOTA JAMBI
          </p>
          <p className="text-[12.5px] font-bold uppercase tracking-wide">
            DINAS PENDIDIKAN
          </p>
          <p className="text-[15px] font-bold uppercase tracking-wide">
            {schoolName}
          </p>
          <p className="text-[11px] italic mt-0.5">
            Panitia Penerimaan Peserta Didik Baru (PSB) · {academicYear} · Metode SMART
          </p>
        </div>

        <div className="flex items-center justify-center">
          <img
            src="/assets/aistudio/sd-logo_b773ebf7.jpeg"
            alt=""
            aria-hidden="true"
            className="w-[68px] h-[68px] object-contain"
          />
        </div>
      </header>

      {/* Garis Tebal Kop Surat */}
      <div className="border-t-[3px] border-black" />
      <div className="border-t border-black mt-[2px] mb-4" />

      {/* Judul Laporan */}
      <div className="text-center uppercase font-bold leading-relaxed mb-4 text-[12px]">
        <p>LAPORAN HASIL PERANKINGAN &amp; PENEMPATAN KELAS</p>
        <p>SELEKSI PENERIMAAN SISWA BARU ({academicYear})</p>
        <p>
          {schoolName} — {filterLabel}
        </p>
      </div>

      {/* Tabel Laporan dengan Header Kuning (#FFFF00) & Garis Hitam */}
      <table className="w-full border-collapse border border-black text-[10.5px]">
        <thead>
          <tr className="print-yellow-bg font-bold text-black">
            <th className="border border-black px-1.5 py-1.5 text-center w-8">No</th>
            <th className="border border-black px-1.5 py-1.5 text-center w-14">Peringkat</th>
            <th className="border border-black px-2 py-1.5 text-center">Nama Calon Siswa</th>
            {criteria.map((c) => (
              <th key={c.key} className="border border-black px-1.5 py-1.5 text-center">
                {c.shortName}
              </th>
            ))}
            <th className="border border-black px-1.5 py-1.5 text-center w-16">Skor SMART</th>
            <th className="border border-black px-1.5 py-1.5 text-center w-16">Kelas</th>
            <th className="border border-black px-1.5 py-1.5 text-center w-16">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={6 + criteria.length}
                className="border border-black px-3 py-4 text-center italic"
              >
                Tidak ada data calon siswa untuk kategori {filterLabel}.
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr key={row.student.id}>
                <td className="border border-black px-1.5 py-1 text-center tabular-nums">
                  {idx + 1}
                </td>
                <td className="border border-black px-1.5 py-1 text-center tabular-nums font-semibold">
                  #{row.rank}
                </td>
                <td className="border border-black px-2 py-1 text-left">
                  {row.student.name}
                </td>
                {criteria.map((c) => (
                  <td
                    key={c.key}
                    className="border border-black px-1.5 py-1 text-center tabular-nums"
                  >
                    {row.shortLabels[c.key] ?? '-'}
                  </td>
                ))}
                <td className="border border-black px-1.5 py-1 text-right tabular-nums font-semibold">
                  {row.totalScore !== null ? row.totalScore.toFixed(1) : '-'}
                </td>
                <td className="border border-black px-1.5 py-1 text-center whitespace-nowrap">
                  {row.classGroup}
                </td>
                <td className="border border-black px-1.5 py-1 text-center whitespace-nowrap">
                  {row.admissionStatus}
                </td>
              </tr>
            ))
          )}
        </tbody>
        <tfoot>
          <tr>
            <td
              colSpan={3 + criteria.length}
              className="border border-black px-2 py-1.5 text-center font-bold"
            >
              Jumlah Total ({rows.length} Siswa · Diterima: {acceptedCount} Siswa)
            </td>
            <td className="border border-black px-1.5 py-1.5 text-right font-bold tabular-nums print-yellow-bg">
              {averageScore}
            </td>
            <td colSpan={2} className="border border-black px-1.5 py-1.5 text-center font-bold">
              Rata-Rata Skor
            </td>
          </tr>
        </tfoot>
      </table>

      {/* Blok Tanda Tangan sesuai template */}
      <footer className="mt-7 text-[11px] break-inside-avoid">
        <div className="text-center leading-relaxed mb-4">
          <p>Jambi, {todayLabel}</p>
          <p>Mengetahui,</p>
          <p className="font-semibold">Panitia Penerimaan Siswa Baru (PSB)</p>
        </div>

        <div className="grid grid-cols-2 gap-10 text-center">
          <div className="flex flex-col items-center">
            <p>Ketua Panitia PSB</p>
            <div className="h-16" />
            <p className="font-bold underline">______________________________</p>
            <p className="font-bold mt-0.5">NIP. ........................................</p>
          </div>

          <div className="flex flex-col items-center">
            <p>Kepala Sekolah {schoolName}</p>
            <div className="h-16" />
            <p className="font-bold underline">______________________________</p>
            <p className="font-bold mt-0.5">NIP. ........................................</p>
          </div>
        </div>
      </footer>
    </section>
  );
}
