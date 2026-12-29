import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSESSMENT_TYPE_LABEL, AssessmentType, ReportSettings, isAdminRole } from '../../types';
import {
  calculateWeightedScore,
  getPredicateFromSettings,
  getTotalWeight,
} from '../../utils/reportCalc';
import { DEFAULT_REPORT_SETTINGS } from '../../data/seed';

const WEIGHT_KEYS: AssessmentType[] = [
  'pr',
  'ulangan_harian',
  'pts',
  'pas',
  'praktik',
];

export const ReportSettingsView: React.FC = () => {
  const { data, currentUser, updateReportSettings } = useApp();
  const canEdit = isAdminRole(currentUser?.role);

  const [form, setForm] = useState<ReportSettings>(data.reportSettings);
  const [simScores, setSimScores] = useState<Record<AssessmentType, string>>({
    pr: '88',
    ulangan_harian: '82',
    pts: '85',
    pas: '90',
    praktik: '86',
  });

  useEffect(() => {
    setForm(data.reportSettings);
  }, [data.reportSettings]);

  const totalWeight = getTotalWeight(form);
  const isWeightValid = totalWeight === 100;

  const parsedSim: Record<AssessmentType, number | null> = {
    pr: simScores.pr === '' ? null : Number(simScores.pr),
    ulangan_harian:
      simScores.ulangan_harian === '' ? null : Number(simScores.ulangan_harian),
    pts: simScores.pts === '' ? null : Number(simScores.pts),
    pas: simScores.pas === '' ? null : Number(simScores.pas),
    praktik: simScores.praktik === '' ? null : Number(simScores.praktik),
  };

  const simResult = calculateWeightedScore(parsedSim, form);
  const simPredicate = getPredicateFromSettings(simResult, form.predicates);

  const handleWeightChange = (key: AssessmentType, value: number) => {
    const safe = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
    setForm((prev) => ({
      ...prev,
      weights: { ...prev.weights, [key]: safe },
    }));
  };

  const handlePredicateChange = (
    idx: number,
    field: 'minNilai' | 'keterangan',
    value: string | number,
  ) => {
    setForm((prev) => ({
      ...prev,
      predicates: prev.predicates.map((p, i) =>
        i === idx ? { ...p, [field]: value } : p,
      ),
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !isWeightValid) return;
    updateReportSettings(form);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Pengaturan Menghitung Nilai Rapor
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {canEdit
              ? 'Atur bobot penilaian, KKM standar, rentang predikat, dan identitas cetak rapor Sekolah Formal.'
              : 'Tampilan baca-saja rumus bobot rapor yang berlaku saat ini.'}
          </p>
        </div>

        {canEdit && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setForm(DEFAULT_REPORT_SETTINGS)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
            <button
              type="submit"
              disabled={!isWeightValid}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Pengaturan
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Pembobotan Nilai */}
        <section className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Pembobotan Komponen Nilai
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Jumlah seluruh bobot harus tepat 100%.
              </p>
            </div>
            <div className="text-right shrink-0">
              <p
                className={`font-mono text-lg font-semibold tabular-nums inline-flex items-center gap-1.5 ${
                  isWeightValid ? 'text-emerald-800' : 'text-red-700'
                }`}
              >
                {isWeightValid ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertCircle className="w-4 h-4" />
                )}
                {totalWeight}%
              </p>
            </div>
          </div>

          {/* Visual Bar Proporsi Bobot */}
          <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
            {form.weights.pr > 0 && (
              <div
                className="h-full bg-emerald-800"
                style={{ width: `${Math.min(100, form.weights.pr)}%` }}
                title={`PR / Tugas: ${form.weights.pr}%`}
              />
            )}
            {form.weights.ulangan_harian > 0 && (
              <div
                className="h-full bg-teal-600"
                style={{ width: `${Math.min(100, form.weights.ulangan_harian)}%` }}
                title={`Ulangan Harian: ${form.weights.ulangan_harian}%`}
              />
            )}
            {form.weights.pts > 0 && (
              <div
                className="h-full bg-slate-600"
                style={{ width: `${Math.min(100, form.weights.pts)}%` }}
                title={`PTS: ${form.weights.pts}%`}
              />
            )}
            {form.weights.pas > 0 && (
              <div
                className="h-full bg-slate-900"
                style={{ width: `${Math.min(100, form.weights.pas)}%` }}
                title={`PAS: ${form.weights.pas}%`}
              />
            )}
            {form.weights.praktik > 0 && (
              <div
                className="h-full bg-amber-600"
                style={{ width: `${Math.min(100, form.weights.praktik)}%` }}
                title={`Praktik: ${form.weights.praktik}%`}
              />
            )}
          </div>

          <div className="space-y-3">
            {WEIGHT_KEYS.map((key) => {
              const colorDot =
                key === 'pr'
                  ? 'bg-emerald-800'
                  : key === 'ulangan_harian'
                    ? 'bg-teal-600'
                    : key === 'pts'
                      ? 'bg-slate-600'
                      : key === 'pas'
                        ? 'bg-slate-900'
                        : 'bg-amber-600';
              return (
                <div
                  key={key}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-slate-100 last:border-0"
                >
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${colorDot}`} />
                    <span className="font-medium text-slate-800">
                      {ASSESSMENT_TYPE_LABEL[key]}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      disabled={!canEdit}
                      value={form.weights[key]}
                      onChange={(e) => handleWeightChange(key, Number(e.target.value))}
                      className="w-36 accent-emerald-800 disabled:opacity-50"
                    />
                    <div className="relative w-20">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={!canEdit}
                        value={form.weights[key]}
                        onChange={(e) => handleWeightChange(key, Number(e.target.value))}
                        className="w-full pr-6 pl-2.5 py-1.5 text-xs font-mono text-right border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                        %
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {!isWeightValid && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              Total bobot saat ini <strong>{totalWeight}%</strong>. Sesuaikan hingga tepat{' '}
              <strong>100%</strong> agar pengaturan dapat disimpan.
            </div>
          )}

          <div className="pt-2 space-y-2.5 border-t border-slate-100 text-xs">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={form.normalisasiBobotKosong}
                onChange={(e) =>
                  setForm({ ...form, normalisasiBobotKosong: e.target.checked })
                }
                className="mt-0.5 accent-emerald-800"
              />
              <span>
                <span className="font-medium text-slate-900">
                  Normalisasi bobot jika komponen belum terisi
                </span>
                <span className="block text-slate-500 mt-0.5">
                  Berguna untuk rapor tengah semester ketika nilai PAS belum tersedia.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={form.gabungNilaiPrOtomatis}
                onChange={(e) =>
                  setForm({ ...form, gabungNilaiPrOtomatis: e.target.checked })
                }
                className="mt-0.5 accent-emerald-800"
              />
              <span>
                <span className="font-medium text-slate-900">
                  Gabungkan nilai Pekerjaan Rumah (PR) secara otomatis
                </span>
                <span className="block text-slate-500 mt-0.5">
                  PR yang sudah diberi nilai oleh guru otomatis ikut dirata-ratakan ke komponen PR / Tugas.
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* Simulasi Perhitungan Live */}
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Simulasi Perhitungan Rapor
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Coba masukkan nilai contoh untuk melihat hasil akhir sesuai rumus di samping.
            </p>

            <div className="mt-4 space-y-2.5 text-xs">
              {WEIGHT_KEYS.map((key) => (
                <div key={key} className="flex items-center justify-between gap-3">
                  <span className="text-slate-700">
                    {ASSESSMENT_TYPE_LABEL[key]}{' '}
                    <span className="font-mono text-[11px] text-slate-400">
                      ({form.weights[key]}%)
                    </span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="-"
                    value={simScores[key]}
                    onChange={(e) =>
                      setSimScores((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    className="w-20 px-2.5 py-1.5 font-mono text-right border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] font-medium text-slate-500">
              Hasil Nilai Akhir Rapor
            </p>
            <div className="mt-1 flex items-baseline justify-between gap-3">
              <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
                {simResult !== null ? simResult.toFixed(1) : '-'}
              </p>
              <div className="text-right">
                <p className="text-sm font-semibold text-emerald-900">
                  Predikat {simPredicate.huruf}
                </p>
                <p className="text-[11px] text-slate-500">
                  {simPredicate.keterangan}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Predikat & Identitas Cetak Rapor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              KKM Standar & Rentang Predikat
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Setiap mata pelajaran juga dapat menetapkan KKM khusus di tab Mapel & Guru.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                KKM Default
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canEdit}
                value={form.kkmDefault}
                onChange={(e) =>
                  setForm({ ...form, kkmDefault: Number(e.target.value) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Durasi 1 JP (Menit)
              </label>
              <input
                type="number"
                min={25}
                max={60}
                disabled={!canEdit}
                value={form.durasiJpMenit}
                onChange={(e) =>
                  setForm({ ...form, durasiJpMenit: Number(e.target.value) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium text-slate-500">
                <tr>
                  <th className="py-2 px-3">Predikat</th>
                  <th className="py-2 px-3">Nilai Minimum</th>
                  <th className="py-2 px-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {form.predicates.map((rule, idx) => (
                  <tr key={rule.huruf}>
                    <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                      {rule.huruf}
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={!canEdit || rule.huruf === 'D'}
                        value={rule.minNilai}
                        onChange={(e) =>
                          handlePredicateChange(idx, 'minNilai', Number(e.target.value))
                        }
                        className="w-20 px-2 py-1 font-mono border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={rule.keterangan}
                        onChange={(e) =>
                          handlePredicateChange(idx, 'keterangan', e.target.value)
                        }
                        className="w-full px-2 py-1 border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Identitas Cetak Laporan Rapor
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Ditampilkan di kop dan tanda tangan laporan nilai yang dicetak untuk Wali Murid.
              </p>
            </div>
            <div className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 rounded-lg border border-slate-200 shrink-0">
              <img
                src="/logo.png"
                alt="Logo Resmi"
                className="w-8 h-8 rounded-full object-contain"
              />
              <div className="text-[11px] leading-tight">
                <p className="font-semibold text-slate-800">Logo Resmi</p>
                <p className="text-slate-400 font-mono text-[10px]">assets/logo.png</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Nama Sekolah Formal
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.namaSekolah}
                onChange={(e) => setForm({ ...form, namaSekolah: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tahun Ajaran
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.tahunAjaran}
                onChange={(e) => setForm({ ...form, tahunAjaran: e.target.value })}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Semester Aktif
              </label>
              <select
                disabled={!canEdit}
                value={form.semesterAktif}
                onChange={(e) => setForm({ ...form, semesterAktif: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Kota Penerbitan Rapor
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.kotaRapor}
                onChange={(e) => setForm({ ...form, kotaRapor: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Nama Kepala Sekolah
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.kepalaSekolah}
                onChange={(e) => setForm({ ...form, kepalaSekolah: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                NIP / NIY Kepala Sekolah
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.nipKepalaSekolah}
                onChange={(e) => setForm({ ...form, nipKepalaSekolah: e.target.value })}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-50"
              />
            </div>
          </div>
        </section>
      </div>
    </form>
  );
};
