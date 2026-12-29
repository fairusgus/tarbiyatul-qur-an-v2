import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatRupiah } from '../../utils/format';
import {
  downloadStudentTemplate,
  parseStudentExcelFile,
  parseStudentImportText,
  STUDENT_CSV_HEADERS,
} from '../../utils/studentCsv';
import { Modal, ProgramListText } from '../ui/Primitives';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const ImportStudentsModal: React.FC<Props> = ({ open, onClose }) => {
  const { data, importStudents, showToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip');
  const [parsedOverride, setParsedOverride] = useState<{
    rows: ReturnType<typeof parseStudentImportText>['rows'];
    delimiterLabel: string;
  } | null>(null);

  const parsed = useMemo(() => {
    if (parsedOverride) return parsedOverride;
    if (!rawText.trim()) return { rows: [], delimiterLabel: '' };
    return parseStudentImportText(rawText, data.students, data.users, data.feeItems, data.classrooms);
  }, [parsedOverride, rawText, data.students, data.users, data.feeItems, data.classrooms]);

  const stats = useMemo(() => {
    const validRows = parsed.rows.filter((r) => r.valid);
    const invalidRows = parsed.rows.filter((r) => !r.valid);
    const duplicateRows = validRows.filter((r) => r.isDuplicateNis);
    const importableRows =
      duplicateMode === 'skip'
        ? validRows.filter((r) => !r.isDuplicateNis)
        : validRows;
    const newWaliKeys = new Set<string>();
    for (const r of importableRows) {
      if (r.isNewWali) {
        const key = (r.data.waliEmail || r.data.waliNama || '').toLowerCase();
        if (key) newWaliKeys.add(key);
      }
    }
    return {
      total: parsed.rows.length,
      valid: validRows.length,
      invalid: invalidRows.length,
      duplicate: duplicateRows.length,
      importable: importableRows,
      newWaliCount: newWaliKeys.size,
    };
  }, [parsed.rows, duplicateMode]);

  const readFile = (file: File) => {
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      setFileName(file.name);
      parseStudentExcelFile(file, data.students, data.users, data.feeItems, data.classrooms)
        .then((res) => {
          setParsedOverride(res);
          setRawText('');
        })
        .catch(() => {
          showToast('Gagal membaca file Excel. Pastikan file .xlsx valid.', 'error');
        });
      return;
    }
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      showToast(
        'Format berkas belum didukung. Gunakan Excel (.xlsx) atau CSV/TSV/TXT.',
        'error',
      );
      return;
    }
    setParsedOverride(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readFile(file);
  };

  const handleClear = () => {
    setRawText('');
    setParsedOverride(null);
    setFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImport = async () => {
    if (stats.importable.length === 0) return;
    await importStudents(
      stats.importable.map((r) => r.data),
      duplicateMode,
    );
    handleClear();
    onClose();
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Import Data Siswa"
      subtitle="Unggah file Excel (.xlsx) atau tempel langsung baris tabel."
      size="xl"
    >
      <div className="space-y-5 text-xs">
        {/* Top helper + download template */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
          <div className="min-w-0">
            <p className="font-semibold text-slate-900">
              Belum memiliki format tabel yang sesuai?
            </p>
            <p className="text-slate-600 mt-0.5 leading-relaxed">
              Unduh template Excel (.xlsx) yang sudah berisi contoh multi-anak & kode program:{' '}
              <span className="font-mono text-[11px] text-slate-800">
                formal;pesantren;tahfidz;sepak_bola
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadStudentTemplate();
              showToast('Template Excel import siswa berhasil diunduh.');
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download Template Excel
          </button>
        </div>

        {/* Switch metode input */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setInputMode('file')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                inputMode === 'file'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Unggah File Excel
            </button>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                inputMode === 'paste'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Tempel dari Excel / Sheets
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500 whitespace-nowrap">Jika NIS sudah ada:</span>
            <select
              value={duplicateMode}
              onChange={(e) => setDuplicateMode(e.target.value as 'skip' | 'update')}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            >
              <option value="skip">Lewati Duplikat</option>
              <option value="update">Perbarui Data Lama</option>
            </select>
          </div>
        </div>

        {/* Input area */}
        {inputMode === 'file' ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border border-dashed rounded-xl p-6 text-center transition-colors ${
              isDragging
                ? 'border-emerald-700 bg-emerald-50/50'
                : 'border-slate-300 bg-white hover:border-emerald-700 hover:bg-slate-50/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readFile(file);
              }}
            />
            <FileSpreadsheet className="w-7 h-7 text-emerald-800 mx-auto" />
            <p className="mt-2 font-medium text-slate-900">
              {fileName ? fileName : 'Seret & lepas file Excel (.xlsx) di sini, atau klik untuk memilih'}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Mendukung Excel (.xlsx/.xls) serta CSV/TSV dengan pemisah koma atau titik koma.
            </p>
          </div>
        ) : (
          <div>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => {
                setFileName('');
                setRawText(e.target.value);
              }}
              placeholder={`${STUDENT_CSV_HEADERS.join('\t')}\n20260301\tFathan Al-Ghifari\tL\t7A SMP\tKamar Umar 01\t2013-02-10\tBpk. Yusuf\tyusuf@wali.id\t08123456789\tformal;pesantren;tahfidz\t0\t\taktif`}
              className="w-full p-3 font-mono text-[11px] bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 leading-relaxed"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Salin langsung baris beserta header dari Microsoft Excel atau Google Sheets lalu tempel di kolom ini.
            </p>
          </div>
        )}

        {/* Preview Table */}
        {parsed.rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-semibold text-slate-900">
                  Pratinjau ({stats.total} baris)
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-emerald-800 font-medium">
                  {stats.importable.length} siap diimport
                </span>
                {stats.duplicate > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-amber-800">
                      {stats.duplicate} NIS duplikat ({duplicateMode === 'skip' ? 'dilewati' : 'diperbarui'})
                    </span>
                  </>
                )}
                {stats.invalid > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-red-700 font-medium">
                      {stats.invalid} bermasalah
                    </span>
                  </>
                )}
                {stats.newWaliCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-600">
                      {stats.newWaliCount} akun wali baru otomatis
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={handleClear}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
              >
                Bersihkan Pratinjau
              </button>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 sticky top-0 z-10">
                  <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">NIS / Nama</th>
                    <th className="py-2 px-3">Kelas</th>
                    <th className="py-2 px-3">Wali Murid</th>
                    <th className="py-2 px-3">Program</th>
                    <th className="py-2 px-3 text-right">SPP/Bln</th>
                    <th className="py-2 px-3">Status Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px]">
                  {parsed.rows.map((row) => {
                    const willSkip = row.valid && row.isDuplicateNis && duplicateMode === 'skip';
                    const willUpdate = row.valid && row.isDuplicateNis && duplicateMode === 'update';
                    return (
                      <tr
                        key={`${row.rowNumber}-${row.data.nis}`}
                        className={!row.valid ? 'bg-red-50/40' : willSkip ? 'bg-slate-50/60' : ''}
                      >
                        <td className="py-2 px-3 font-mono text-slate-400">
                          {row.rowNumber}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <p className="font-medium text-slate-900">{row.data.nama || '-'}</p>
                          <p className="font-mono text-[10px] text-slate-500">
                            {row.data.nis || 'Kosong'} · {row.data.jenisKelamin}
                          </p>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap text-slate-700">
                          {row.data.kelas || '-'}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <p className="text-slate-800">{row.data.waliNama || '-'}</p>
                          {row.isNewWali && (
                            <p className="text-[10px] text-emerald-800">Akun wali baru</p>
                          )}
                        </td>
                        <td className="py-2 px-3 min-w-[140px]">
                          <ProgramListText programs={row.data.programs} />
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {row.data.programs.length > 0 ? formatRupiah(row.estimasiSpp) : '-'}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {!row.valid ? (
                            <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {row.errors[0]}
                            </span>
                          ) : willSkip ? (
                            <span className="text-amber-800 font-medium">
                              Dilewati (NIS ada)
                            </span>
                          ) : willUpdate ? (
                            <span className="inline-flex items-center gap-1 text-sky-800 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              Perbarui data
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              Siap import
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-400">
              Pemisah terdeteksi otomatis: {parsed.delimiterLabel}. Baris bermasalah akan dilewati otomatis saat proses import.
            </p>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={stats.importable.length === 0}
            onClick={handleImport}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Upload className="w-3.5 h-3.5" />
            Import {stats.importable.length} Siswa
          </button>
        </div>
      </div>
    </Modal>
  );
};
