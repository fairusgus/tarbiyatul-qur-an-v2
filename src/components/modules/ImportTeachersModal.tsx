import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../ui/Primitives';
import {
  downloadTeacherTemplate,
  parseTeacherImportText,
  TeacherRole,
} from '../../utils/teacherCsv';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const ImportTeachersModal: React.FC<Props> = ({ open, onClose }) => {
  const { importTeachers, showToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip');

  const parsed = useMemo(() => {
    if (!rawText.trim()) return { rows: [], delimiterLabel: '' };
    return parseTeacherImportText(rawText, []);
  }, [rawText]);

  const stats = useMemo(() => {
    const validRows = parsed.rows.filter((r) => r.valid);
    const invalidRows = parsed.rows.filter((r) => !r.valid);
    const duplicateRows = validRows.filter((r) => r.isDuplicateEmail);
    const importableRows =
      duplicateMode === 'skip'
        ? validRows.filter((r) => !r.isDuplicateEmail)
        : validRows;

    return {
      total: parsed.rows.length,
      valid: validRows.length,
      invalid: invalidRows.length,
      duplicate: duplicateRows.length,
      importable: importableRows,
    };
  }, [parsed.rows, duplicateMode]);

  const handleDownloadTemplate = () => {
    downloadTeacherTemplate();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
        showToast('Format berkas belum didukung. Gunakan CSV, TSV, atau TXT.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setRawText(reader.result);
          setFileName(file.name);
        }
      };
      reader.readAsText(file, 'utf-8');
    }
  };

  const handleClear = () => {
    setRawText('');
    setFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImport = async () => {
    if (stats.importable.length === 0) return;
    await importTeachers(
      stats.importable.map((r) => r.data),
      duplicateMode,
    );
    handleClear();
    onClose();
  };

  const handlePaste = () => {
    navigator.clipboard.readText().then((text) => {
      setRawText(text);
    }).catch(() => {
      showToast('Tidak bisa membaca clipboard. Pastikan Anda memberi izin.', 'error');
    });
  };

  return (
    <Modal open={open} onClose={onClose} title="Import Guru/Staf">
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-slate-900">Import Guru/Staf dari CSV</h3>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Template
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setInputMode('file')}
            className={`px-3 py-1.5 text-xs border rounded-lg ${inputMode === 'file'
              ? 'bg-emerald-900 text-white border-emerald-900'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Unggah File
          </button>
          <button
            type="button"
            onClick={() => setInputMode('paste')}
            className={`px-3 py-1.5 text-xs border rounded-lg ${inputMode === 'paste'
              ? 'bg-emerald-900 text-white border-emerald-900'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Tempel Teks
          </button>
        </div>

        {inputMode === 'file' && (
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center cursor-pointer hover:border-emerald-300"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      setRawText(reader.result);
                      setFileName(file.name);
                    }
                  };
                  reader.readAsText(file, 'utf-8');
                }
              }}
              className="hidden"
            />
            <p className="text-slate-600">
              Seret file CSV/TSV/TXT di sini atau klik untuk memilih
            </p>
          </div>
        )}

        {rawText && (
          <div className="mt-4">
            <p className="text-xs text-slate-500 mb-2">
              Pemisah terdeteksi: {parsed.delimiterLabel || 'koma'}
            </p>
            <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg">
              <table className="text-xs">
                <thead className="bg-slate-50">
                  <tr className="border-b">
                    <th className="px-2 py-1 text-left">Baris</th>
                    <th className="px-2 py-1 text-left">Nama</th>
                    <th className="px-2 py-1 text-left">Email</th>
                    <th className="px-2 py-1 text-left">Role</th>
                    <th className="px-2 py-1 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.rows.map((row) => (
                    <tr key={row.rowNumber} className="border-b">
                      <td className="px-2 py-1 font-mono text-slate-400">{row.rowNumber}</td>
                      <td className="px-2 py-1">{row.data.nama || '-'}</td>
                      <td className="px-2 py-1">{row.data.email || '-'}</td>
                      <td className="px-2 py-1">{row.data.role || '-'}</td>
                      <td className="px-2 py-1">
                        {!row.valid ? (
                          <span className="text-red-600">{row.errors[0]}</span>
                        ) : row.isDuplicateEmail ? (
                          <span className="text-amber-600">Duplikat</span>
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              handleClear();
              onClose();
            }}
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
            Import {stats.importable.length} Akun
          </button>
        </div>
      </div>
    </Modal>
  );
}