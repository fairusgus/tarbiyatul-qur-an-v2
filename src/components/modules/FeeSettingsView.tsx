import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Info,
  Pencil,
  Plus,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  EDUCATION_LEVELS,
  EducationLevel,
  FeeCategory,
  FeeItem,
  FeeTierOverride,
  PROGRAM_LIST,
  PROGRAMS,
  ProgramId,
  isAdminRole,
} from '../../types';
import { formatRupiah, formatRupiahSingkat } from '../../utils/format';
import {
  getDefaultTingkatForJenjang,
  getTingkatRangeForJenjang,
  sortClassrooms,
} from '../../utils/classrooms';
import { calculateStudentMonthlyFees } from '../../utils/fees';
import { ConfirmDialog, EmptyState, Modal } from '../ui/Primitives';
import { PaymentChannelsTab } from './PaymentChannelsTab';
import { TablePagination, usePagination } from '../ui/Pagination';

interface FeeFormState {
  nama: string;
  kategori: FeeCategory;
  nominalDefault: number;
  targetMode: 'semua' | 'program';
  targetProgram: ProgramId;
  tierOverrides: FeeTierOverride[];
  tahunAjaran: string;
  aktif: boolean;
  deskripsi: string;
}

const DEFAULT_FORM: FeeFormState = {
  nama: '',
  kategori: 'bulanan',
  nominalDefault: 150000,
  targetMode: 'semua',
  targetProgram: 'formal',
  tierOverrides: [],
  tahunAjaran: '',
  aktif: true,
  deskripsi: '',
};

type TabId = 'komponen' | 'simulasi' | 'rekening';

export const FeeSettingsView: React.FC = () => {
  const { data, currentUser, addFeeItem, updateFeeItem, deleteFeeItem, issueOneTimeFee } =
    useApp();
  const canEdit =
    isAdminRole(currentUser?.role) || currentUser?.role === 'keuangan';

  const [tab, setTab] = useState<TabId>('komponen');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | FeeCategory>('all');

  // Modal Tambah/Ubah
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FeeItem | null>(null);
  const [form, setForm] = useState<FeeFormState>(DEFAULT_FORM);
  const [deleting, setDeleting] = useState<FeeItem | null>(null);
  // Terbitkan tagihan sekali bayar dari master komponen biaya
  const [issuing, setIssuing] = useState<FeeItem | null>(null);
  const [issueDueDate, setIssueDueDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });

  // Simulasi Kenaikan Kelas
  const [simPrograms, setSimPrograms] = useState<ProgramId[]>(['formal', 'pesantren']);
  const [simDiskon, setSimDiskon] = useState<number>(0);
  // Skenario edit (editable): nominal total per baris (key = tier.key) & mode persen
  const [simOverrides, setSimOverrides] = useState<Record<string, number>>({});
  const [simPercent, setSimPercent] = useState<number>(0);
  const [simUseManual, setSimUseManual] = useState(false);

  const stats = useMemo(() => {
    const monthlyActive = data.feeItems.filter(
      (f) => f.aktif && f.kategori === 'bulanan',
    ).length;
    const oneTimeCount = data.feeItems.filter((f) => f.kategori === 'sekali_bayar').length;
    const totalOverrides = data.feeItems.reduce(
      (sum, f) => sum + f.tierOverrides.length,
      0,
    );
    const sampleClass =
      sortClassrooms(data.classrooms).find((c) => c.aktif)?.nama ?? '7A SMP';
    const sampleTotal = calculateStudentMonthlyFees(
      { kelas: sampleClass, programs: ['formal', 'pesantren'], diskonSpp: 0 },
      data.feeItems,
      data.classrooms,
    ).total;
    return { monthlyActive, oneTimeCount, totalOverrides, sampleClass, sampleTotal };
  }, [data.feeItems, data.classrooms]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.feeItems.filter((f) => {
      if (catFilter !== 'all' && f.kategori !== catFilter) return false;
      if (!q) return true;
      return (
        f.nama.toLowerCase().includes(q) ||
        (f.deskripsi ?? '').toLowerCase().includes(q) ||
        (f.targetProgram ? PROGRAMS[f.targetProgram].nama.toLowerCase().includes(q) : false)
      );
    });
  }, [data.feeItems, catFilter, query]);

  const feePagination = usePagination(filtered, {
    initialPageSize: 10,
    resetKey: `${query}|${catFilter}`,
  });

  // Daftar jenjang+tingkat representatif untuk Simulasi Kenaikan Kelas
  const simulationTiers = useMemo(() => {
    const seen = new Set<string>();
    const list: { key: string; jenjang: EducationLevel; tingkat: number; kelasLabel: string }[] = [];

    for (const c of sortClassrooms(data.classrooms)) {
      const key = `${c.jenjang}|${c.tingkat}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        key,
        jenjang: c.jenjang,
        tingkat: c.tingkat,
        kelasLabel: c.nama,
      });
    }

    // Pastikan jenjang 7/8/9 SMP & 10 SMA tetap muncul jika master kelas belum lengkap
    const defaults: { jenjang: EducationLevel; tingkat: number; kelasLabel: string }[] = [
      { jenjang: 'SMP', tingkat: 7, kelasLabel: '7A SMP' },
      { jenjang: 'SMP', tingkat: 8, kelasLabel: '8A SMP' },
      { jenjang: 'SMP', tingkat: 9, kelasLabel: '9A SMP' },
      { jenjang: 'SMA', tingkat: 10, kelasLabel: '10A SMA' },
    ];
    for (const d of defaults) {
      const key = `${d.jenjang}|${d.tingkat}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ key, ...d });
    }

    const levelRank = new Map<EducationLevel, number>(
      EDUCATION_LEVELS.map((lv, idx) => [lv, idx]),
    );
    return list.sort((a, b) => {
      const la = levelRank.get(a.jenjang) ?? 99;
      const lb = levelRank.get(b.jenjang) ?? 99;
      if (la !== lb) return la - lb;
      return a.tingkat - b.tingkat;
    });
  }, [data.classrooms]);

  const simulationRows = useMemo(() => {
    return simulationTiers.map((tier) => {
      // Gunakan kelas sintetis agar aturan tierOverrides tetap bisa disimulasikan
      const syntheticClassrooms = data.classrooms.some(
        (c) => c.nama.toLowerCase() === tier.kelasLabel.toLowerCase(),
      )
        ? data.classrooms
        : [
            ...data.classrooms,
            {
              id: `sim-${tier.key}`,
              jenjang: tier.jenjang,
              tingkat: tier.tingkat,
              paralel: 'A',
              nama: tier.kelasLabel,
              kapasitas: 30,
              aktif: true,
            },
          ];
      const calc = calculateStudentMonthlyFees(
        {
          kelas: tier.kelasLabel,
          programs: simPrograms,
          diskonSpp: Math.max(0, simDiskon),
        },
        data.feeItems,
        syntheticClassrooms,
      );
      // Skenario editable: manual nominal total (per baris) atau % kenaikan seragam
      let scenarioTotal = calc.total;
      let scenarioDeltaPercent = 0;
      if (simUseManual) {
        const manual = simOverrides[tier.key];
        if (typeof manual === 'number' && !Number.isNaN(manual)) {
          scenarioTotal = Math.max(0, manual);
        }
      } else if (simPercent !== 0) {
        scenarioTotal = Math.max(0, Math.round(calc.total * (1 + simPercent / 100)));
        scenarioDeltaPercent = simPercent;
      }
      return { ...tier, calc, scenarioTotal, scenarioDeltaPercent };
    });
  }, [
    simulationTiers,
    data.classrooms,
    data.feeItems,
    simPrograms,
    simDiskon,
    simUseManual,
    simOverrides,
    simPercent,
  ]);

  const openAdd = () => {
    setEditing(null);
    setForm(DEFAULT_FORM);
    setModalOpen(true);
  };

  const openEdit = (item: FeeItem) => {
    setEditing(item);
    setForm({
      nama: item.nama,
      kategori: item.kategori,
      nominalDefault: item.nominalDefault,
      targetMode: item.targetMode,
      targetProgram: item.targetProgram ?? 'formal',
      tierOverrides: item.tierOverrides.map((t) => ({ ...t })),
      tahunAjaran: item.tahunAjaran ?? '',
      aktif: item.aktif,
      deskripsi: item.deskripsi ?? '',
    });
    setModalOpen(true);
  };

  const addTierRow = () => {
    setForm((prev) => {
      const jenjang: EducationLevel = 'SMP';
      const tingkat = getDefaultTingkatForJenjang(jenjang);
      return {
        ...prev,
        tierOverrides: [
          ...prev.tierOverrides,
          { jenjang, tingkat, nominal: prev.nominalDefault },
        ],
      };
    });
  };

  const updateTierRow = (
    idx: number,
    patch: Partial<FeeTierOverride>,
  ) => {
    setForm((prev) => ({
      ...prev,
      tierOverrides: prev.tierOverrides.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.jenjang && patch.jenjang !== row.jenjang) {
          const range = getTingkatRangeForJenjang(patch.jenjang);
          if (next.tingkat < range.min || next.tingkat > range.max) {
            next.tingkat = getDefaultTingkatForJenjang(patch.jenjang);
          }
        }
        return next;
      }),
    }));
  };

  const removeTierRow = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      tierOverrides: prev.tierOverrides.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim()) return;

    // Bersihkan duplikat jenjang+tingkat (prioritaskan entri terakhir)
    const dedup = new Map<string, FeeTierOverride>();
    for (const t of form.tierOverrides) {
      dedup.set(`${t.jenjang}|${Number(t.tingkat)}`, {
        jenjang: t.jenjang,
        tingkat: Number(t.tingkat),
        nominal: Math.max(0, Number(t.nominal) || 0),
      });
    }

    const payload: Omit<FeeItem, 'id'> = {
      nama: form.nama.trim(),
      kategori: form.kategori,
      nominalDefault: Math.max(0, Number(form.nominalDefault) || 0),
      targetMode: form.targetMode,
      targetProgram: form.targetMode === 'program' ? form.targetProgram : undefined,
      tierOverrides: Array.from(dedup.values()),
      tahunAjaran: form.tahunAjaran.trim() || undefined,
      aktif: form.aktif,
      deskripsi: form.deskripsi.trim() || undefined,
    };

    if (editing) {
      updateFeeItem(editing.id, payload);
    } else {
      addFeeItem(payload);
    }
    setModalOpen(false);
  };

  const toggleSimProgram = (pid: ProgramId) => {
    setSimPrograms((prev) =>
      prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid],
    );
  };

  // Jumlah santri aktif yang cocok dengan target komponen yang akan diterbitkan
  const issuingTargetCount = useMemo(() => {
    if (!issuing) return 0;
    const active = data.students.filter((s) => s.status === 'aktif');
    if (issuing.targetMode === 'semua') return active.length;
    return active.filter(
      (s) => issuing.targetProgram && s.programs.includes(issuing.targetProgram!),
    ).length;
  }, [issuing, data.students]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Pengaturan Biaya
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Atur komponen SPP sekolah, asrama pesantren, uang makan, tarif per tingkat kelas, serta rekening bank, e-wallet, dan QRIS resmi sekolah.
          </p>
        </div>
        {canEdit && tab !== 'rekening' && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Komponen Biaya
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">Pos Bulanan Aktif</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {stats.monthlyActive}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Otomatis masuk SPP bulanan</p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">Pos Sekali Bayar</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {stats.oneTimeCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Uang pangkal / daftar ulang</p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">Aturan Tarif Tingkat</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-900 tabular-nums">
            {stats.totalOverrides}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Override jenjang & tingkat</p>
        </div>
        <div className="bg-white p-4">
          <p className="text-xs text-slate-500">Contoh SPP ({stats.sampleClass})</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {formatRupiahSingkat(stats.sampleTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Formal + Pesantren</p>
        </div>
      </div>

      {/* Catatan Snapshot */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600">
        <Info className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
        <p>
          <span className="font-semibold text-slate-900">Tagihan lama tetap aman:</span>{' '}
          Perubahan nominal atau kenaikan kelas siswa hanya berlaku untuk tagihan baru yang diterbitkan berikutnya. Tagihan historis menyimpan salinan rincian (<em>snapshot</em>) saat dibuat.
        </p>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('komponen')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'komponen'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Komponen Biaya ({data.feeItems.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('simulasi')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'simulasi'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Simulasi Kenaikan Kelas
        </button>
        <button
          type="button"
          onClick={() => setTab('rekening')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'rekening'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Rekening, E-Wallet & QRIS ({data.paymentChannels.length})
        </button>
      </div>

      {tab === 'rekening' ? (
        <PaymentChannelsTab canEdit={canEdit} />
      ) : tab === 'komponen' ? (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari komponen biaya..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-800"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg w-fit">
              {(
                [
                  ['all', 'Semua'],
                  ['bulanan', 'Bulanan'],
                  ['sekali_bayar', 'Sekali Bayar'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCatFilter(key)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    catFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="Belum ada komponen biaya"
              description="Tambahkan pos biaya seperti SPP Formal, Uang Makan, atau Laundry agar terhitung otomatis."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-5">Komponen Biaya</th>
                    <th className="py-3 px-4">Jenis</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4 text-right">Tarif Default</th>
                    <th className="py-3 px-4">Tarif Khusus Tingkat</th>
                    <th className="py-3 px-4">Status</th>
                    {canEdit && <th className="py-3 px-5 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {feePagination.paginatedItems.map((item) => {
                    const sortedOverrides = [...item.tierOverrides].sort((a, b) => {
                      const la = EDUCATION_LEVELS.indexOf(a.jenjang);
                      const lb = EDUCATION_LEVELS.indexOf(b.jenjang);
                      if (la !== lb) return la - lb;
                      return a.tingkat - b.tingkat;
                    });
                    const previewOverrides = sortedOverrides.slice(0, 3);
                    const restCount = sortedOverrides.length - previewOverrides.length;

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-slate-50/70 ${!item.aktif ? 'opacity-65' : ''}`}
                      >
                        <td className="py-3.5 px-5 min-w-[200px]">
                          <p className="font-semibold text-slate-900">{item.nama}</p>
                          {item.deskripsi && (
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                              {item.deskripsi}
                            </p>
                          )}
                          {item.tahunAjaran && (
                            <p className="text-[10px] font-medium text-emerald-800 mt-0.5">
                              T.A. {item.tahunAjaran}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                          {item.kategori === 'bulanan' ? 'Bulanan' : 'Sekali Bayar'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                          {item.targetMode === 'semua'
                            ? 'Semua Santri'
                            : item.targetProgram
                              ? PROGRAMS[item.targetProgram].nama
                              : '-'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatRupiah(item.nominalDefault)}
                        </td>
                        <td className="py-3.5 px-4 min-w-[220px] text-[11px] text-slate-600">
                          {sortedOverrides.length === 0 ? (
                            <span className="text-slate-400">Seragam semua tingkat</span>
                          ) : (
                            <span className="font-mono">
                              {previewOverrides
                                .map(
                                  (t) =>
                                    `${t.tingkat} ${t.jenjang}: ${formatRupiahSingkat(t.nominal)}`,
                                )
                                .join(' · ')}
                              {restCount > 0 ? ` · +${restCount} lagi` : ''}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => updateFeeItem(item.id, { aktif: !item.aktif })}
                              className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                                item.aktif
                                  ? 'text-emerald-800 hover:text-emerald-950'
                                  : 'text-slate-400 hover:text-slate-700'
                              }`}
                            >
                              {item.aktif ? (
                                <ToggleRight className="w-5 h-5" />
                              ) : (
                                <ToggleLeft className="w-5 h-5" />
                              )}
                              <span>{item.aktif ? 'Aktif' : 'Nonaktif'}</span>
                            </button>
                          ) : (
                            <span
                              className={item.aktif ? 'text-emerald-800 font-medium' : 'text-slate-400'}
                            >
                              {item.aktif ? 'Aktif' : 'Nonaktif'}
                            </span>
                          )}
                        </td>
                        {canEdit && (
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                aria-label={`Ubah ${item.nama}`}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(item)}
                                aria-label={`Hapus ${item.nama}`}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              {item.kategori === 'sekali_bayar' && (
                                <button
                                  type="button"
                                  onClick={() => setIssuing(item)}
                                  aria-label={`Terbitkan tagihan ${item.nama}`}
                                  title="Terbitkan tagihan ke santri aktif"
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-900 hover:bg-emerald-50 transition-colors"
                                >
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <TablePagination
            page={feePagination.page}
            pageSize={feePagination.pageSize}
            totalItems={feePagination.totalItems}
            totalPages={feePagination.totalPages}
            startIndex={feePagination.startIndex}
            endIndex={feePagination.endIndex}
            onPageChange={feePagination.setPage}
            onPageSizeChange={feePagination.setPageSize}
            itemLabel="komponen biaya"
          />
        </section>
      ) : (
        <section className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Simulasi Perubahan SPP Saat Kenaikan Kelas
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih kombinasi program untuk melihat perubahan otomatis total tagihan bulanan dari tingkat terendah ke tingkat lebih tinggi.
              </p>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 flex-1">
                {PROGRAM_LIST.map((p) => {
                  const checked = simPrograms.includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-emerald-700 bg-emerald-50/50 text-emerald-950 font-medium'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSimProgram(p.id)}
                        className="accent-emerald-800"
                      />
                      <span className="truncate">{p.nama}</span>
                    </label>
                  );
                })}
              </div>

              <div className="w-full lg:w-52 shrink-0">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Simulasi Diskon (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={25000}
                  value={simDiskon}
                  onChange={(e) => setSimDiskon(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                />
              </div>
            </div>

            {/* Skenario editable: persen kenaikan seragam atau nominal manual per baris */}
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-1">
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg w-fit">
                {(
                  [
                    [false, 'Skenario %'],
                    [true, 'Nominal Manual'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={String(mode)}
                    type="button"
                    onClick={() => setSimUseManual(mode)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      simUseManual === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {!simUseManual ? (
                <div className="w-full sm:w-52">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Kenaikan Seragam (%)
                  </label>
                  <input
                    type="number"
                    step={1}
                    value={simPercent}
                    onChange={(e) => setSimPercent(Number(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                  />
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 sm:pb-2">
                  Ubah nominal total per baris langsung di kolom "Total SPP / Bulan".
                </p>
              )}

              {(simUseManual || simPercent !== 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setSimUseManual(false);
                    setSimPercent(0);
                    setSimOverrides({});
                  }}
                  className="px-3 py-2 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap sm:ml-auto"
                >
                  Reset Skenario
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-5">Tingkat / Jenjang</th>
                    <th className="py-3 px-4">Rincian Komponen Aktif</th>
                    <th className="py-3 px-4 text-right">Selisih Naik Kelas</th>
                    <th className="py-3 px-5 text-right">Total SPP / Bulan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {simulationRows.map((row, idx) => {
                    // Basis naik kelas = baris sebelumnya di jenjang yang sama
                    const prevSameJenjang =
                      idx > 0 && simulationRows[idx - 1].jenjang === row.jenjang
                        ? simulationRows[idx - 1]
                        : null;
                    const delta = prevSameJenjang
                      ? row.scenarioTotal - prevSameJenjang.scenarioTotal
                      : 0;
                    return (
                      <tr key={row.key} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">
                            Kelas {row.tingkat} {row.jenjang}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Contoh rombel: {row.kelasLabel}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-[11px] text-slate-600 min-w-[260px]">
                          {row.calc.rincian.length === 0 ? (
                            <span className="text-slate-400">
                              Pilih minimal satu program di atas.
                            </span>
                          ) : (
                            <span>
                              {row.calc.rincian
                                .map((r) => `${r.label}: ${formatRupiah(r.nominal)}`)
                                .join(' · ')}
                              {row.calc.diskon > 0
                                ? ` · Diskon: -${formatRupiah(row.calc.diskon)}`
                                : ''}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {!prevSameJenjang ? (
                            <span className="text-slate-400">Basis</span>
                          ) : delta === 0 ? (
                            <span className="text-slate-400">Tetap</span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                delta > 0 ? 'text-amber-800' : 'text-emerald-800'
                              }`}
                            >
                              <ArrowRight className="w-3 h-3" />
                              {delta > 0 ? '+' : ''}
                              {formatRupiah(delta)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {simUseManual ? (
                            <input
                              type="number"
                              min={0}
                              step={25000}
                              aria-label={`Nominal skenario kelas ${row.tingkat} ${row.jenjang}`}
                              value={
                                simOverrides[row.key] !== undefined
                                  ? simOverrides[row.key]
                                  : row.scenarioTotal
                              }
                              onChange={(e) =>
                                setSimOverrides((prev) => ({
                                  ...prev,
                                  [row.key]: Math.max(0, Number(e.target.value) || 0),
                                }))
                              }
                              className="w-36 px-3 py-2 font-mono text-sm font-semibold text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 text-right"
                            />
                          ) : (
                            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                              {formatRupiah(row.scenarioTotal)}
                            </span>
                          )}
                          {row.scenarioDeltaPercent !== 0 && !simUseManual && (
                            <p className="text-[10px] font-normal text-slate-400 mt-0.5">
                              {row.scenarioDeltaPercent > 0 ? '+' : ''}
                              {row.scenarioDeltaPercent}% dari master {formatRupiah(row.calc.total)}
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Modal Tambah/Edit Komponen Biaya */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Komponen Biaya' : 'Tambah Komponen Biaya'}
        subtitle="Atur nominal default dan aturan tarif khusus per jenjang/tingkat kelas."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Nama Komponen Biaya
              </label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Contoh: SPP Sekolah Formal / Uang Makan Santri / Laundry"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Kategori</label>
              <select
                value={form.kategori}
                onChange={(e) =>
                  setForm({ ...form, kategori: e.target.value as FeeCategory })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="bulanan">Bulanan (Otomatis di Generate SPP)</option>
                <option value="sekali_bayar">Sekali Bayar (Uang Pangkal / Daftar Ulang)</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Nominal Default (Rp)
              </label>
              <input
                type="number"
                required
                min={0}
                step={5000}
                value={form.nominalDefault}
                onChange={(e) =>
                  setForm({ ...form, nominalDefault: Number(e.target.value) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Berlaku Untuk
              </label>
              <select
                value={form.targetMode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    targetMode: e.target.value as 'semua' | 'program',
                  })
                }
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="semua">Semua Santri Aktif</option>
                <option value="program">Khusus Program Tertentu</option>
              </select>
            </div>

            {form.targetMode === 'program' ? (
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Program Target
                </label>
                <select
                  value={form.targetProgram}
                  onChange={(e) =>
                    setForm({ ...form, targetProgram: e.target.value as ProgramId })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                >
                  {PROGRAM_LIST.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={form.aktif}
                    onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
                    className="accent-emerald-800"
                  />
                  Komponen biaya aktif
                </label>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Keterangan Singkat (Opsional)
              </label>
              <input
                type="text"
                value={form.deskripsi}
                onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                placeholder="Contoh: Makan 3× sehari selama santri berada di asrama"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Tahun Ajaran (Opsional)
              </label>
              <input
                type="text"
                value={form.tahunAjaran}
                onChange={(e) => setForm({ ...form, tahunAjaran: e.target.value })}
                placeholder="Contoh: 2026/2027 — kosongkan bila berlaku terus"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>

            {form.targetMode === 'program' && (
              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={form.aktif}
                    onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
                    className="accent-emerald-800"
                  />
                  Komponen biaya aktif
                </label>
              </div>
            )}
          </div>

          {/* Tarif Khusus Per Jenjang/Tingkat */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">
                  Tarif Khusus per Jenjang / Tingkat Kelas
                </p>
                <p className="text-[11px] text-slate-500">
                  Opsional. Saat siswa naik kelas (mis. 7A SMP ke 8A SMP), nominal otomatis mengikuti baris ini.
                </p>
              </div>
              <button
                type="button"
                onClick={addTierRow}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3 h-3" />
                Tambah Tingkat
              </button>
            </div>

            {form.tierOverrides.length === 0 ? (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-500">
                Belum ada tarif khusus. Semua tingkat kelas menggunakan nominal default ({formatRupiah(form.nominalDefault)}).
              </div>
            ) : (
              <div className="space-y-2">
                {form.tierOverrides.map((row, idx) => {
                  const range = getTingkatRangeForJenjang(row.jenjang);
                  return (
                    <div
                      key={`${idx}-${row.jenjang}`}
                      className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <div className="col-span-4 sm:col-span-3">
                        <select
                          aria-label="Jenjang"
                          value={row.jenjang}
                          onChange={(e) =>
                            updateTierRow(idx, {
                              jenjang: e.target.value as EducationLevel,
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800"
                        >
                          {EDUCATION_LEVELS.map((lv) => (
                            <option key={lv} value={lv}>
                              {lv}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-3 sm:col-span-3">
                        <input
                          type="number"
                          aria-label="Tingkat kelas"
                          min={range.min}
                          max={range.max}
                          value={row.tingkat}
                          onChange={(e) =>
                            updateTierRow(idx, { tingkat: Number(e.target.value) })
                          }
                          className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-5">
                        <input
                          type="number"
                          aria-label="Nominal tarif tingkat"
                          min={0}
                          step={5000}
                          value={row.nominal}
                          onChange={(e) =>
                            updateTierRow(idx, { nominal: Number(e.target.value) })
                          }
                          className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:border-emerald-800"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeTierRow(idx)}
                          aria-label="Hapus aturan tingkat"
                          className="p-1 rounded text-slate-400 hover:text-red-700 hover:bg-red-50"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Komponen'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteFeeItem(deleting.id)}
        title="Hapus Komponen Biaya?"
        description={`"${deleting?.nama}" akan dihapus dari perhitungan SPP berikutnya. Tagihan yang sudah terbit sebelumnya tetap utuh.`}
        confirmLabel="Hapus Komponen"
      />

      <Modal
        open={Boolean(issuing)}
        onClose={() => setIssuing(null)}
        title="Terbitkan Tagihan Sekali Bayar"
        subtitle="Tagihan diterbitkan untuk semua santri aktif sesuai target komponen biaya."
        size="md"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Komponen Biaya</span>
              <span className="font-semibold text-slate-900">{issuing?.nama}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Nominal</span>
              <span className="font-mono font-semibold text-slate-900">
                {issuing ? formatRupiah(issuing.nominalDefault) : '-'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Target</span>
              <span className="text-slate-900">
                {issuing?.targetMode === 'semua'
                  ? 'Semua Santri Aktif'
                  : issuing?.targetProgram
                    ? PROGRAMS[issuing.targetProgram].nama
                    : '-'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Santri Cocok</span>
              <span className="font-mono font-semibold text-slate-900">
                {issuingTargetCount} santri
              </span>
            </div>
          </div>

          {issuingTargetCount === 0 && (
            <p className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-medium">
              Tidak ada santri aktif yang cocok dengan target ini. Tambahkan santri di Database
              Siswa terlebih dahulu.
            </p>
          )}

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Tanggal Jatuh Tempo
            </label>
            <input
              type="date"
              value={issueDueDate}
              onChange={(e) => setIssueDueDate(e.target.value)}
              className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setIssuing(null)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={issuingTargetCount === 0}
              onClick={() => {
                if (issuing) issueOneTimeFee(issuing.id, issueDueDate);
                setIssuing(null);
              }}
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Terbitkan {issuingTargetCount} Tagihan
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
