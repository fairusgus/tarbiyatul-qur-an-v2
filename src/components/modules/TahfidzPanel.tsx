import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Hourglass,
  Lock,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  getJuzOrder,
  getJuzRangeLabel,
  getJuzSegments,
  JuzSegment,
} from '../../data/quran';
import {
  HafalanAccStatus,
  HafalanKategori,
  HafalanPredikat,
  HafalanProgress,
} from '../../types';
import { formatTanggal, getTodayIso } from '../../utils/format';
import {
  computeTahfidzRoadmap,
  getEffectiveAccStatus,
  JuzGateStatus,
  SegmentGateStatus,
} from '../../utils/tahfidzLogic';
import { ConfirmDialog, EmptyState, Modal } from '../ui/Primitives';
import { TablePagination, usePagination } from '../ui/Pagination';
import SearchableSelect from '../ui/SearchableSelect';

interface Props {
  searchQuery: string;
}

export const TahfidzPanel: React.FC<Props> = ({ searchQuery }) => {
  const {
    data,
    currentUser,
    waliChildren,
    selectedChildId,
    addHafalan,
    accHafalan,
    deleteHafalan,
    updateTahfidzConfig,
  } = useApp();

  if (!currentUser) return null;
  const role = currentUser.role;
  const isWali = role === 'wali';
  const canManage = role === 'admin' || role === 'ustadz';

  const scopedStudents = useMemo(() => {
    if (isWali) {
      const target =
        selectedChildId === 'all'
          ? waliChildren
          : waliChildren.filter((c) => c.id === selectedChildId);
      const quranKids = target.filter(
        (s) => s.programs.includes('tahfidz') || s.programs.includes('pesantren'),
      );
      return quranKids.length > 0 ? quranKids : target;
    }
    return data.students.filter(
      (s) => s.programs.includes('tahfidz') || s.programs.includes('pesantren'),
    );
  }, [isWali, selectedChildId, waliChildren, data.students]);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    scopedStudents[0]?.id ?? '',
  );

  useEffect(() => {
    if (
      scopedStudents.length > 0 &&
      !scopedStudents.some((s) => s.id === selectedStudentId)
    ) {
      setSelectedStudentId(scopedStudents[0].id);
    }
  }, [scopedStudents, selectedStudentId]);

  const activeStudent = scopedStudents.find((s) => s.id === selectedStudentId);

  const roadmap = useMemo(() => {
    if (!activeStudent) return null;
    return computeTahfidzRoadmap(
      activeStudent.id,
      data.hafalanProgress,
      data.tahfidzConfigs,
    );
  }, [activeStudent, data.hafalanProgress, data.tahfidzConfigs]);

  const [selectedJuzNo, setSelectedJuzNo] = useState<number>(
    roadmap?.activeJuz?.juz ?? 30,
  );

  // Sinkronkan juz terpilih saat berpindah santri
  useEffect(() => {
    if (roadmap?.activeJuz) {
      setSelectedJuzNo(roadmap.activeJuz.juz);
    } else if (roadmap?.order[0]) {
      setSelectedJuzNo(roadmap.order[0]);
    }
  }, [activeStudent?.id]);

  const selectedJuzSummary = useMemo(() => {
    if (!roadmap) return null;
    return (
      roadmap.juzList.find((j) => j.juz === selectedJuzNo) ??
      roadmap.activeJuz ??
      roadmap.juzList[0] ??
      null
    );
  }, [roadmap, selectedJuzNo]);

  // Modal input setoran / tasmi' juz
  const [setorOpen, setSetorOpen] = useState(false);
  const [tasmiMode, setTasmiMode] = useState(false);
  const [formJuz, setFormJuz] = useState<number>(30);
  const [formSegmentKey, setFormSegmentKey] = useState<string>('');
  const [formAyatMulai, setFormAyatMulai] = useState<number>(1);
  const [formAyatSelesai, setFormAyatSelesai] = useState<number>(10);
  const [formKategori, setFormKategori] = useState<HafalanKategori>('Ziyadah');
  const [formPredikat, setFormPredikat] = useState<HafalanPredikat>('Jayyid Jiddan');
  const [formAccDecision, setFormAccDecision] =
    useState<HafalanAccStatus>('disetujui');
  const [formTanggal, setFormTanggal] = useState<string>(getTodayIso());
  const [formCatatan, setFormCatatan] = useState<string>('');

  // Modal pengaturan posisi awal (santri pindahan)
  const [configOpen, setConfigOpen] = useState(false);
  const [cfgUrutan, setCfgUrutan] = useState<'pesantren' | 'mushaf'>('pesantren');
  const [cfgJuzAwal, setCfgJuzAwal] = useState<number>(30);
  const [cfgCatatan, setCfgCatatan] = useState<string>('');

  const [deleting, setDeleting] = useState<HafalanProgress | null>(null);

  const formJuzSegments = useMemo(() => getJuzSegments(formJuz), [formJuz]);
  const selectedFormSegment: JuzSegment | undefined = useMemo(
    () =>
      formJuzSegments.find((s) => s.key === formSegmentKey) ?? formJuzSegments[0],
    [formJuzSegments, formSegmentKey],
  );

  const openSetoranForSegment = (
    juz: number,
    seg: JuzSegment,
    defaultStart?: number,
    defaultCat: HafalanKategori = 'Ziyadah',
  ) => {
    setTasmiMode(false);
    setFormJuz(juz);
    setFormSegmentKey(seg.key);
    const start = defaultStart ?? seg.ayatMulai;
    setFormAyatMulai(start);
    setFormAyatSelesai(Math.min(seg.ayatSelesai, start + 19));
    setFormKategori(defaultCat);
    setFormPredikat('Jayyid Jiddan');
    setFormAccDecision('disetujui');
    setFormTanggal(getTodayIso());
    setFormCatatan('');
    setSetorOpen(true);
  };

  const openSmartSetoran = () => {
    if (!roadmap?.activeJuz) return;
    if (
      roadmap.activeJuz.status === 'siap_tasmi' ||
      roadmap.activeJuz.status === 'tasmi_perlu_ulang'
    ) {
      openTasmiJuzModal(roadmap.activeJuz.juz);
      return;
    }
    const activeSeg = roadmap.activeJuz.activeSegment;
    if (activeSeg) {
      openSetoranForSegment(
        roadmap.activeJuz.juz,
        activeSeg.segment,
        activeSeg.nextAyatStart,
      );
    }
  };

  const openTasmiJuzModal = (juz: number) => {
    setTasmiMode(true);
    setFormJuz(juz);
    setFormKategori('Tasmi’');
    setFormPredikat('Mumtaz');
    setFormAccDecision('disetujui');
    setFormTanggal(getTodayIso());
    setFormCatatan('');
    setSetorOpen(true);
  };

  const openConfigModal = () => {
    if (!roadmap) return;
    setCfgUrutan(roadmap.config.urutan);
    setCfgJuzAwal(roadmap.config.juzAwal);
    setCfgCatatan(roadmap.config.catatan ?? '');
    setConfigOpen(true);
  };

  const handleSubmitSetoran = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent) return;

    const finalAccStatus: HafalanAccStatus =
      formPredikat === 'Perlu Pengulangan' ? 'perlu_ulang' : formAccDecision;

    if (tasmiMode) {
      addHafalan({
        studentId: activeStudent.id,
        juz: formJuz,
        surah: `Tasmi’ 1 Juz ${formJuz} (${getJuzRangeLabel(formJuz)})`,
        ayat: 'Full Juz',
        kategori: 'Tasmi’',
        predikat: formPredikat,
        tanggal: formTanggal,
        catatan:
          formCatatan.trim() ||
          (finalAccStatus === 'disetujui'
            ? `Lulus ujian Tasmi’ Juz ${formJuz}. Juz berikutnya resmi terbuka.`
            : `Perlu pengulangan Tasmi’ Juz ${formJuz}.`),
        isTasmiJuz: true,
        accStatus: finalAccStatus,
      });
      setSetorOpen(false);
      return;
    }

    if (!selectedFormSegment) return;
    const clampedStart = Math.max(
      selectedFormSegment.ayatMulai,
      Math.min(selectedFormSegment.ayatSelesai, Number(formAyatMulai) || selectedFormSegment.ayatMulai),
    );
    const clampedEnd = Math.max(
      clampedStart,
      Math.min(selectedFormSegment.ayatSelesai, Number(formAyatSelesai) || clampedStart),
    );

    addHafalan({
      studentId: activeStudent.id,
      juz: formJuz,
      surah: selectedFormSegment.namaSurah,
      surahNomor: selectedFormSegment.surahNomor,
      segmentKey: selectedFormSegment.key,
      ayat: clampedStart === clampedEnd ? `${clampedStart}` : `${clampedStart}–${clampedEnd}`,
      ayatMulai: clampedStart,
      ayatSelesai: clampedEnd,
      kategori: formKategori,
      predikat: formPredikat,
      tanggal: formTanggal,
      catatan: formCatatan.trim(),
      accStatus: finalAccStatus,
    });
    setSetorOpen(false);
  };

  // Filter riwayat setoran santri terpilih
  const historyRows = useMemo(() => {
    if (!activeStudent) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.hafalanProgress
      .filter((r) => r.studentId === activeStudent.id)
      .filter((r) => {
        if (!q) return true;
        return (
          r.surah.toLowerCase().includes(q) ||
          r.catatan.toLowerCase().includes(q) ||
          `juz ${r.juz}`.includes(q)
        );
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [activeStudent, data.hafalanProgress, searchQuery]);

  const historyPagination = usePagination(historyRows, {
    initialPageSize: 10,
    resetKey: `${activeStudent?.id ?? ''}|${searchQuery}`,
  });

  const renderJuzBadgeClass = (status: JuzGateStatus, isSelected: boolean) => {
    const ring = isSelected ? 'ring-2 ring-emerald-900 ring-offset-1' : '';
    switch (status) {
      case 'lulus':
      case 'lulus_sebelumnya':
        return `bg-emerald-50 border-emerald-300 text-emerald-900 ${ring}`;
      case 'siap_tasmi':
        return `bg-amber-50 border-amber-400 text-amber-900 ${ring}`;
      case 'tasmi_perlu_ulang':
        return `bg-red-50 border-red-300 text-red-900 ${ring}`;
      case 'aktif':
        return `bg-white border-emerald-700 text-slate-900 ${ring}`;
      default:
        return `bg-slate-50 border-slate-200 text-slate-400 ${ring}`;
    }
  };

  const renderSegmentStatus = (st: SegmentGateStatus) => {
    switch (st) {
      case 'lulus':
        return (
          <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Lulus ACC
          </span>
        );
      case 'menunggu':
        return (
          <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
            <Hourglass className="w-3.5 h-3.5" />
            Menunggu ACC
          </span>
        );
      case 'perlu_ulang':
        return (
          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
            <RotateCcw className="w-3.5 h-3.5" />
            Perlu Ulang
          </span>
        );
      case 'aktif':
        return (
          <span className="inline-flex items-center gap-1 text-emerald-900 font-medium">
            <Clock className="w-3.5 h-3.5" />
            Sedang Dihafal
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Lock className="w-3.5 h-3.5" />
            Terkunci
          </span>
        );
    }
  };

  if (scopedStudents.length === 0 || !activeStudent || !roadmap) {
    return (
      <EmptyState
        title="Belum ada santri program Tahfidz / Pesantren"
        description="Tambahkan atau daftarkan santri pada program Tahfidz untuk mulai melacak hafalan 30 Juz."
      />
    );
  }

  return (
    <div className="space-y-5 p-4 sm:p-5">
      {/* Bar Pilih Santri & Target Aktif */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[230px]">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Santri
            </label>
            <SearchableSelect
              value={selectedStudentId}
              onChange={setSelectedStudentId}
              placeholder="Pilih santri..."
              searchPlaceholder="Cari nama santri, NIS, atau kelas..."
              className="font-medium"
              options={scopedStudents.map((s) => ({
                value: s.id,
                label: s.nama,
                description: `NIS ${s.nis} · Kelas ${s.kelas}`,
                keywords: `${s.nama} ${s.nis} ${s.kelas}`,
              }))}
            />
          </div>

          <div className="text-xs space-y-0.5">
            <p className="text-slate-500 text-[11px]">
              Tahap Aktif ({roadmap.config.urutan === 'pesantren' ? 'Urutan Juz 30→29→28→1–27' : 'Urutan Juz 1→30'})
            </p>
            <p className="font-semibold text-slate-900">
              {roadmap.activeJuz ? (
                roadmap.activeJuz.status === 'siap_tasmi' ||
                roadmap.activeJuz.status === 'tasmi_perlu_ulang' ? (
                  <span className="text-amber-900">
                    Juz {roadmap.activeJuz.juz} · Wajib ACC Tasmi’ 1 Juz untuk buka Juz berikutnya
                  </span>
                ) : roadmap.activeJuz.activeSegment ? (
                  <span>
                    Juz <span className="font-mono">{roadmap.activeJuz.juz}</span> · QS.{' '}
                    {roadmap.activeJuz.activeSegment.segment.namaSurah} (mulai ayat{' '}
                    <span className="font-mono">
                      {roadmap.activeJuz.activeSegment.nextAyatStart}
                    </span>
                    )
                  </span>
                ) : (
                  `Juz ${roadmap.activeJuz.juz}`
                )
              ) : (
                <span className="text-emerald-800">Khatam 30 Juz (Lulus ACC)</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-2 text-xs text-slate-600 font-mono tabular-nums">
            <strong className="text-emerald-900">{roadmap.totalLulusJuz}</strong>/30 Juz ACC
            {roadmap.totalMenungguAcc > 0 && (
              <span className="text-amber-800"> · {roadmap.totalMenungguAcc} menunggu</span>
            )}
          </div>
          {canManage && (
            <>
              <button
                type="button"
                onClick={openConfigModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Settings2 className="w-3.5 h-3.5" />
                Posisi Awal
              </button>
              <button
                type="button"
                disabled={!roadmap.activeJuz}
                onClick={openSmartSetoran}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                {roadmap.activeJuz &&
                (roadmap.activeJuz.status === 'siap_tasmi' ||
                  roadmap.activeJuz.status === 'tasmi_perlu_ulang') ? (
                  <>
                    <Award className="w-3.5 h-3.5" />
                    Input Tasmi’ Juz {roadmap.activeJuz.juz}
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Catat Setoran Aktif
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Peta Visual 30 Juz */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
          <p className="font-medium text-slate-700">
            Peta 30 Juz (Klik nomor Juz untuk melihat daftar Surah & Ayat)
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 text-emerald-800">
              <CheckCircle2 className="w-3 h-3" /> Lulus ACC + Tasmi’
            </span>
            <span className="inline-flex items-center gap-1 text-slate-700">
              <Clock className="w-3 h-3 text-emerald-700" /> Aktif
            </span>
            <span className="inline-flex items-center gap-1 text-amber-800">
              <Award className="w-3 h-3" /> Siap Tasmi’
            </span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Lock className="w-3 h-3" /> Terkunci
            </span>
          </div>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2">
          {roadmap.juzList.map((j) => (
            <button
              key={j.juz}
              type="button"
              onClick={() => setSelectedJuzNo(j.juz)}
              className={`p-2 rounded-lg border text-left transition-colors ${renderJuzBadgeClass(
                j.status,
                selectedJuzSummary?.juz === j.juz,
              )}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold tabular-nums">
                  J{j.juz}
                </span>
                {j.status === 'lulus' || j.status === 'lulus_sebelumnya' ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
                ) : j.status === 'siap_tasmi' ? (
                  <Award className="w-3 h-3 text-amber-700 shrink-0" />
                ) : j.status === 'tasmi_perlu_ulang' ? (
                  <RotateCcw className="w-3 h-3 text-red-700 shrink-0" />
                ) : j.status === 'terkunci' ? (
                  <Lock className="w-3 h-3 text-slate-300 shrink-0" />
                ) : (
                  <Clock className="w-3 h-3 text-emerald-700 shrink-0" />
                )}
              </div>
              <p className="mt-1 font-mono text-[10px] tabular-nums opacity-80">
                {j.pct}%
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Rincian Juz Terpilih + Gerbang Wajib Tasmi' 1 Juz */}
      {selectedJuzSummary && (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Juz {selectedJuzSummary.juz}{' '}
                <span className="font-normal text-slate-500">
                  · {selectedJuzSummary.rangeLabel}
                </span>
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
                {selectedJuzSummary.lulusSegments}/{selectedJuzSummary.totalSegments} surah ACC ·{' '}
                {selectedJuzSummary.lulusAyat}/{selectedJuzSummary.totalAyat} ayat ({selectedJuzSummary.pct}%)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {selectedJuzSummary.status === 'lulus' ||
              selectedJuzSummary.status === 'lulus_sebelumnya' ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-800 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  {selectedJuzSummary.status === 'lulus_sebelumnya'
                    ? 'Lulus Sebelumnya (Posisi Awal)'
                    : 'Lulus Tasmi’ 1 Juz (Juz Berikutnya Terbuka)'}
                </span>
              ) : selectedJuzSummary.status === 'siap_tasmi' ||
                selectedJuzSummary.status === 'tasmi_perlu_ulang' ? (
                <>
                  <span className="text-amber-900 font-medium">
                    {selectedJuzSummary.status === 'tasmi_perlu_ulang'
                      ? 'Tasmi’ perlu ulang sebelum buka Juz berikutnya'
                      : 'Semua surah tuntas · Siap ujian Tasmi’ 1 Juz'}
                  </span>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openTasmiJuzModal(selectedJuzSummary.juz)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 whitespace-nowrap"
                    >
                      <Award className="w-3.5 h-3.5" />
                      ACC Tasmi’ 1 Juz
                    </button>
                  )}
                </>
              ) : selectedJuzSummary.status === 'terkunci' ? (
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <Lock className="w-3.5 h-3.5" />
                  Terkunci — selesaikan & ACC Tasmi’ Juz sebelumnya
                </span>
              ) : (
                <span className="text-slate-600">
                  Syarat naik Juz: semua surah ACC + lulus Tasmi’ 1 Juz
                </span>
              )}
            </div>
          </div>

          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-white border-b border-slate-100 text-[11px] font-medium text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Surah / Segmen</th>
                  <th className="py-2.5 px-4">Rentang Ayat</th>
                  <th className="py-2.5 px-4">Progres ACC</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">ACC Terakhir</th>
                  {canManage && <th className="py-2.5 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedJuzSummary.segments.map((st) => {
                  const seg = st.segment;
                  const canInput =
                    canManage &&
                    (st.status === 'aktif' ||
                      st.status === 'perlu_ulang' ||
                      st.status === 'menunggu' ||
                      st.status === 'lulus');
                  return (
                    <tr key={seg.key} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">
                          <span className="font-mono text-slate-400 mr-1.5">
                            {seg.surahNomor}.
                          </span>
                          {seg.namaSurah}
                        </p>
                        {seg.isPartial && (
                          <p className="text-[10px] text-slate-500">
                            Bagian di Juz {seg.juz} (total {seg.totalAyatSurah} ayat)
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {seg.ayatMulai}–{seg.ayatSelesai}
                      </td>
                      <td className="py-2.5 px-4 min-w-[140px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-800 rounded-full"
                              style={{ width: `${st.pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-slate-600 shrink-0">
                            {st.approvedAyatCount}/{seg.jumlahAyatSegmen}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {renderSegmentStatus(st.status)}
                      </td>
                      <td className="py-2.5 px-4 text-[11px] text-slate-500 whitespace-nowrap">
                        {st.lastApproved?.accTanggal
                          ? `${formatTanggal(st.lastApproved.accTanggal)} · ${(st.lastApproved.accOleh ?? '-').split(',')[0]}`
                          : selectedJuzSummary.status === 'lulus_sebelumnya'
                            ? 'Posisi awal'
                            : '-'}
                      </td>
                      {canManage && (
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          {canInput && st.status !== 'lulus' ? (
                            <button
                              type="button"
                              onClick={() =>
                                openSetoranForSegment(
                                  seg.juz,
                                  seg,
                                  st.nextAyatStart,
                                  'Ziyadah',
                                )
                              }
                              className="px-2.5 py-1 text-[11px] font-medium text-white bg-emerald-900 rounded-md hover:bg-emerald-950"
                            >
                              {st.approvedAyatCount > 0 ? 'Lanjutkan' : 'Setor / ACC'}
                            </button>
                          ) : canInput && st.status === 'lulus' ? (
                            <button
                              type="button"
                              onClick={() =>
                                openSetoranForSegment(
                                  seg.juz,
                                  seg,
                                  seg.ayatMulai,
                                  'Murojaah',
                                )
                              }
                              className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                            >
                              Murojaah
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-300">Terkunci</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Riwayat Setoran & ACC Cepat */}
      <div className="border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <h4 className="text-sm font-semibold text-slate-900">
            Riwayat Setoran & Keputusan ACC — {activeStudent.nama}
          </h4>
        </div>
        {historyRows.length === 0 ? (
          <EmptyState
            title="Belum ada riwayat setoran"
            description="Catat setoran pertama untuk membuka progres hafalan secara bertahap."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  <th className="py-2.5 px-4">Tanggal</th>
                  <th className="py-2.5 px-4">Juz & Surah</th>
                  <th className="py-2.5 px-4">Jenis / Predikat</th>
                  <th className="py-2.5 px-4">Status ACC</th>
                  <th className="py-2.5 px-4">Catatan Ustadz</th>
                  {canManage && <th className="py-2.5 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyPagination.paginatedItems.map((row) => {
                  const acc = getEffectiveAccStatus(row);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatTanggal(row.tanggal)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">
                          {row.isTasmiJuz ? row.surah : `QS. ${row.surah} : ${row.ayat}`}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">
                          Juz {row.juz}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="text-slate-800">{row.kategori}</p>
                        <p className="text-[11px] text-slate-500">{row.predikat}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {acc === 'disetujui' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            ACC
                          </span>
                        ) : acc === 'perlu_ulang' ? (
                          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                            <RotateCcw className="w-3.5 h-3.5" />
                            Perlu Ulang
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                            <Hourglass className="w-3.5 h-3.5" />
                            Menunggu ACC
                          </span>
                        )}
                        {row.accOleh && acc === 'disetujui' && (
                          <p className="text-[10px] text-slate-400">
                            {row.accOleh.split(',')[0]}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs">
                        {row.catatan || '-'}
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {acc !== 'disetujui' && (
                              <button
                                type="button"
                                onClick={() => accHafalan(row.id, 'disetujui')}
                                className="px-2 py-1 text-[11px] font-medium text-white bg-emerald-900 rounded-md hover:bg-emerald-950"
                              >
                                ACC
                              </button>
                            )}
                            {acc === 'menunggu' && (
                              <button
                                type="button"
                                onClick={() => accHafalan(row.id, 'perlu_ulang')}
                                className="px-2 py-1 text-[11px] font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50"
                              >
                                Ulang
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleting(row)}
                              aria-label="Hapus setoran"
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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
          page={historyPagination.page}
          pageSize={historyPagination.pageSize}
          totalItems={historyPagination.totalItems}
          totalPages={historyPagination.totalPages}
          startIndex={historyPagination.startIndex}
          endIndex={historyPagination.endIndex}
          onPageChange={historyPagination.setPage}
          onPageSizeChange={historyPagination.setPageSize}
          itemLabel="setoran"
        />
      </div>

      {/* Modal Input Setoran / ACC Tasmi' 1 Juz */}
      <Modal
        open={setorOpen}
        onClose={() => setSetorOpen(false)}
        title={
          tasmiMode
            ? `Ujian Tasmi’ 1 Juz ${formJuz} — ${activeStudent.nama}`
            : `Setoran Hafalan — ${activeStudent.nama}`
        }
        subtitle={
          tasmiMode
            ? `Syarat wajib untuk membuka Juz berikutnya setelah seluruh surah di Juz ${formJuz} selesai ACC.`
            : 'Pilih surah dan rentang ayat tervalidasi dari Master Al-Qur’an (114 Surah / 30 Juz).'
        }
        size="md"
      >
        <form onSubmit={handleSubmitSetoran} className="space-y-4 text-xs">
          {!tasmiMode && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Juz</label>
                  <SearchableSelect
                    value={String(formJuz)}
                    onChange={(val) => {
                      const nextJuz = Number(val);
                      setFormJuz(nextJuz);
                      const segs = getJuzSegments(nextJuz);
                      if (segs[0]) {
                        setFormSegmentKey(segs[0].key);
                        setFormAyatMulai(segs[0].ayatMulai);
                        setFormAyatSelesai(Math.min(segs[0].ayatSelesai, segs[0].ayatMulai + 19));
                      }
                    }}
                    placeholder="Pilih Juz..."
                    searchPlaceholder="Cari nomor juz..."
                    options={roadmap.order.map((j) => ({
                      value: String(j),
                      label: `Juz ${j}`,
                      description: getJuzRangeLabel(j),
                      keywords: `juz ${j} ${getJuzRangeLabel(j)}`,
                    }))}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">
                    Surah (sesuai segmen Juz {formJuz})
                  </label>
                  <SearchableSelect
                    value={selectedFormSegment?.key ?? ''}
                    onChange={(val) => {
                      const seg = formJuzSegments.find((s) => s.key === val);
                      if (seg) {
                        setFormSegmentKey(seg.key);
                        setFormAyatMulai(seg.ayatMulai);
                        setFormAyatSelesai(seg.ayatSelesai);
                      }
                    }}
                    placeholder="Pilih surah..."
                    searchPlaceholder="Cari nama atau nomor surah..."
                    options={formJuzSegments.map((seg) => ({
                      value: seg.key,
                      label: `${seg.surahNomor}. ${seg.namaSurah}`,
                      description: `Ayat ${seg.ayatMulai}–${seg.ayatSelesai}`,
                      keywords: `${seg.surahNomor} ${seg.namaSurah}`,
                    }))}
                  />
                </div>
              </div>

              {selectedFormSegment && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Ayat Mulai
                    </label>
                    <input
                      type="number"
                      min={selectedFormSegment.ayatMulai}
                      max={selectedFormSegment.ayatSelesai}
                      value={formAyatMulai}
                      onChange={(e) => setFormAyatMulai(Number(e.target.value))}
                      className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Ayat Selesai
                    </label>
                    <input
                      type="number"
                      min={formAyatMulai}
                      max={selectedFormSegment.ayatSelesai}
                      value={formAyatSelesai}
                      onChange={(e) => setFormAyatSelesai(Number(e.target.value))}
                      className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormAyatMulai(selectedFormSegment.ayatMulai);
                      setFormAyatSelesai(selectedFormSegment.ayatSelesai);
                    }}
                    className="px-3 py-2 font-medium text-emerald-900 bg-white border border-emerald-700/40 rounded-lg hover:bg-emerald-50 whitespace-nowrap"
                  >
                    Full ({selectedFormSegment.ayatMulai}–{selectedFormSegment.ayatSelesai})
                  </button>
                </div>
              )}
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {!tasmiMode && (
              <div>
                <label className="block font-medium text-slate-700 mb-1">Kategori</label>
                <select
                  value={formKategori}
                  onChange={(e) => setFormKategori(e.target.value as HafalanKategori)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
                >
                  <option value="Ziyadah">Ziyadah</option>
                  <option value="Murojaah">Murojaah</option>
                  <option value="Tasmi’">Tasmi’</option>
                </select>
              </div>
            )}
            <div>
              <label className="block font-medium text-slate-700 mb-1">Predikat</label>
              <select
                value={formPredikat}
                onChange={(e) => {
                  const val = e.target.value as HafalanPredikat;
                  setFormPredikat(val);
                  if (val === 'Perlu Pengulangan') setFormAccDecision('perlu_ulang');
                }}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              >
                <option value="Mumtaz">Mumtaz</option>
                <option value="Jayyid Jiddan">Jayyid Jiddan</option>
                <option value="Jayyid">Jayyid</option>
                <option value="Perlu Pengulangan">Perlu Pengulangan</option>
              </select>
            </div>
            <div className={tasmiMode ? 'sm:col-span-2' : ''}>
              <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={formTanggal}
                onChange={(e) => setFormTanggal(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Keputusan ACC Ustadz
            </label>
            <select
              value={formPredikat === 'Perlu Pengulangan' ? 'perlu_ulang' : formAccDecision}
              onChange={(e) => setFormAccDecision(e.target.value as HafalanAccStatus)}
              disabled={formPredikat === 'Perlu Pengulangan'}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800 disabled:bg-slate-100"
            >
              <option value="disetujui">
                ACC (Lulus & otomatis buka tahap berikutnya bila tuntas)
              </option>
              <option value="menunggu">
                Simpan sebagai Menunggu ACC
              </option>
              <option value="perlu_ulang">
                Perlu Ulang (tahap berikutnya tetap terkunci)
              </option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Catatan Koreksi Tajwid / Kelancaran
            </label>
            <textarea
              rows={2}
              value={formCatatan}
              onChange={(e) => setFormCatatan(e.target.value)}
              placeholder="Contoh: Bacaan tartil, perhatikan ghunnah di ayat 12..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSetorOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              {formAccDecision === 'disetujui' && formPredikat !== 'Perlu Pengulangan'
                ? 'Simpan & ACC'
                : 'Simpan Setoran'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Pengaturan Posisi Awal (Santri Pindahan) */}
      <Modal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        title={`Posisi Awal & Urutan Hafalan — ${activeStudent.nama}`}
        subtitle="Gunakan untuk santri pindahan yang sudah menyelesaikan beberapa Juz sebelumnya."
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateTahfidzConfig({
              studentId: activeStudent.id,
              urutan: cfgUrutan,
              juzAwal: cfgJuzAwal,
              catatan: cfgCatatan.trim() || undefined,
            });
            setSelectedJuzNo(cfgJuzAwal);
            setConfigOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Urutan Kurikulum Tahfidz
            </label>
            <select
              value={cfgUrutan}
              onChange={(e) => {
                const mode = e.target.value as 'pesantren' | 'mushaf';
                setCfgUrutan(mode);
                setCfgJuzAwal(mode === 'pesantren' ? 30 : 1);
              }}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            >
              <option value="pesantren">Standar Pesantren (Juz 30 → 29 → 28 → 1–27)</option>
              <option value="mushaf">Urut Mushaf (Juz 1 → 30)</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Mulai dari Juz (Juz sebelumnya otomatis dianggap Lulus)
            </label>
            <select
              value={cfgJuzAwal}
              onChange={(e) => setCfgJuzAwal(Number(e.target.value))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            >
              {getJuzOrder(cfgUrutan).map((j, idx) => (
                <option key={j} value={j}>
                  Tahap {idx + 1}: Juz {j} ({getJuzRangeLabel(j)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Catatan (Opsional)</label>
            <input
              type="text"
              value={cfgCatatan}
              onChange={(e) => setCfgCatatan(e.target.value)}
              placeholder="Contoh: Santri pindahan bersertifikat Juz 30."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950"
            >
              Simpan Pengaturan
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteHafalan(deleting.id)}
        title="Hapus Catatan Setoran?"
        description="Status ACC dan penguncian tahap akan dihitung ulang otomatis."
        confirmLabel="Hapus"
      />
    </div>
  );
};
