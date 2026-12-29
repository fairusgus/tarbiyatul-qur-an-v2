import {
  getJuzOrder,
  getJuzRangeLabel,
  getJuzSegments,
  JuzSegment,
  parseAyatRange,
  SURAH_BY_NO,
} from '../data/quran';
import {
  HafalanAccStatus,
  HafalanProgress,
  TahfidzStudentConfig,
} from '../types';

export type SegmentGateStatus =
  | 'terkunci'
  | 'aktif'
  | 'menunggu'
  | 'perlu_ulang'
  | 'lulus';

export type JuzGateStatus =
  | 'terkunci'
  | 'aktif'
  | 'siap_tasmi'
  | 'tasmi_perlu_ulang'
  | 'lulus'
  | 'lulus_sebelumnya';

export interface SegmentProgressState {
  segment: JuzSegment;
  status: SegmentGateStatus;
  approvedAyatCount: number;
  pct: number;
  nextAyatStart: number;
  logs: HafalanProgress[];
  lastApproved?: HafalanProgress;
  latestPendingOrRepeat?: HafalanProgress;
}

export interface JuzProgressSummary {
  juz: number;
  orderIndex: number;
  rangeLabel: string;
  status: JuzGateStatus;
  totalSegments: number;
  lulusSegments: number;
  totalAyat: number;
  lulusAyat: number;
  pct: number;
  segments: SegmentProgressState[];
  tasmiRecord?: HafalanProgress;
  activeSegment?: SegmentProgressState;
}

export function normalizeSurahName(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’'`‘]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function getEffectiveAccStatus(log: HafalanProgress): HafalanAccStatus {
  if (log.accStatus) return log.accStatus;
  return log.predikat === 'Perlu Pengulangan' ? 'perlu_ulang' : 'disetujui';
}

export function getStudentTahfidzConfig(
  studentId: string,
  configs: TahfidzStudentConfig[],
): TahfidzStudentConfig {
  const existing = configs.find((c) => c.studentId === studentId);
  if (existing) return existing;
  return {
    studentId,
    urutan: 'pesantren',
    juzAwal: 30,
  };
}

function logMatchesSegment(log: HafalanProgress, seg: JuzSegment): boolean {
  if (log.isTasmiJuz) return false;
  if (log.segmentKey && log.segmentKey === seg.key) return true;
  if (log.juz !== seg.juz) return false;
  if (log.surahNomor !== undefined) {
    return log.surahNomor === seg.surahNomor;
  }
  const nLog = normalizeSurahName(log.surah);
  const nSeg = normalizeSurahName(seg.namaSurah);
  return nLog === nSeg;
}

function getLogAyatBounds(
  log: HafalanProgress,
  seg: JuzSegment,
): { mulai: number; selesai: number } | null {
  if (
    typeof log.ayatMulai === 'number' &&
    typeof log.ayatSelesai === 'number' &&
    log.ayatMulai > 0 &&
    log.ayatSelesai >= log.ayatMulai
  ) {
    const start = Math.max(seg.ayatMulai, log.ayatMulai);
    const end = Math.min(seg.ayatSelesai, log.ayatSelesai);
    return start <= end ? { mulai: start, selesai: end } : null;
  }
  const parsed = parseAyatRange(log.ayat);
  if (!parsed) return null;
  const start = Math.max(seg.ayatMulai, parsed.mulai);
  const end = Math.min(seg.ayatSelesai, parsed.selesai);
  return start <= end ? { mulai: start, selesai: end } : null;
}

/** Menghitung status lengkap 30 Juz beserta penguncian berurutan dan syarat wajib Tasmi' 1 Juz */
export function computeTahfidzRoadmap(
  studentId: string,
  allLogs: HafalanProgress[],
  configs: TahfidzStudentConfig[],
): {
  config: TahfidzStudentConfig;
  order: number[];
  juzList: JuzProgressSummary[];
  activeJuz?: JuzProgressSummary;
  totalLulusJuz: number;
  totalMenungguAcc: number;
} {
  const config = getStudentTahfidzConfig(studentId, configs);
  const order = getJuzOrder(config.urutan);
  const startIdx = Math.max(0, order.indexOf(config.juzAwal));
  const studentLogs = allLogs.filter((l) => l.studentId === studentId);

  const totalMenungguAcc = studentLogs.filter(
    (l) => getEffectiveAccStatus(l) === 'menunggu',
  ).length;

  let prevJuzCompleted = true;
  const juzList: JuzProgressSummary[] = [];

  for (let i = 0; i < order.length; i++) {
    const juz = order[i];
    const segDefs = getJuzSegments(juz);
    const isPreCompleted = i < startIdx;

    // Cari catatan ujian Tasmi' 1 Juz untuk juz ini
    const tasmiLogs = studentLogs
      .filter((l) => l.juz === juz && l.isTasmiJuz)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    const approvedTasmi = tasmiLogs.find(
      (l) => getEffectiveAccStatus(l) === 'disetujui',
    );
    const latestTasmi = approvedTasmi ?? tasmiLogs[0];

    const segments: SegmentProgressState[] = [];
    let prevSegLulus = true;
    let totalAyat = 0;
    let lulusAyat = 0;
    let lulusSegments = 0;

    for (const seg of segDefs) {
      totalAyat += seg.jumlahAyatSegmen;
      const segLogs = studentLogs
        .filter((l) => logMatchesSegment(l, seg))
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

      const approvedSet = new Set<number>();
      let lastApproved: HafalanProgress | undefined;

      for (const l of segLogs) {
        if (getEffectiveAccStatus(l) === 'disetujui') {
          if (!lastApproved) lastApproved = l;
          const bounds = getLogAyatBounds(l, seg);
          if (bounds) {
            for (let a = bounds.mulai; a <= bounds.selesai; a++) {
              approvedSet.add(a);
            }
          }
        }
      }

      if (isPreCompleted) {
        for (let a = seg.ayatMulai; a <= seg.ayatSelesai; a++) {
          approvedSet.add(a);
        }
      }

      const approvedAyatCount = approvedSet.size;
      const pct =
        seg.jumlahAyatSegmen > 0
          ? Math.round((approvedAyatCount / seg.jumlahAyatSegmen) * 100)
          : 0;
      const isSegComplete = approvedAyatCount >= seg.jumlahAyatSegmen;

      let nextAyatStart = seg.ayatMulai;
      for (let a = seg.ayatMulai; a <= seg.ayatSelesai; a++) {
        if (!approvedSet.has(a)) {
          nextAyatStart = a;
          break;
        }
      }

      const latestPending = segLogs.find(
        (l) => getEffectiveAccStatus(l) === 'menunggu',
      );
      const latestRepeat = segLogs.find(
        (l) => getEffectiveAccStatus(l) === 'perlu_ulang',
      );

      let status: SegmentGateStatus;
      if (isPreCompleted || isSegComplete) {
        status = 'lulus';
        lulusSegments += 1;
      } else if (!prevJuzCompleted || !prevSegLulus) {
        status = 'terkunci';
      } else if (latestPending) {
        status = 'menunggu';
      } else if (latestRepeat && segLogs[0]?.id === latestRepeat.id) {
        status = 'perlu_ulang';
      } else {
        status = 'aktif';
      }

      lulusAyat += approvedAyatCount;
      prevSegLulus = status === 'lulus';

      segments.push({
        segment: seg,
        status,
        approvedAyatCount,
        pct,
        nextAyatStart,
        logs: segLogs,
        lastApproved,
        latestPendingOrRepeat: latestPending ?? latestRepeat,
      });
    }

    const allSegmentsLulus =
      segDefs.length > 0 && lulusSegments === segDefs.length;
    const pct = totalAyat > 0 ? Math.round((lulusAyat / totalAyat) * 100) : 0;

    let status: JuzGateStatus;
    if (isPreCompleted) {
      status = 'lulus_sebelumnya';
    } else if (!prevJuzCompleted) {
      status = 'terkunci';
    } else if (allSegmentsLulus && approvedTasmi) {
      status = 'lulus';
    } else if (allSegmentsLulus) {
      const latestStatus = latestTasmi ? getEffectiveAccStatus(latestTasmi) : null;
      status =
        latestStatus === 'perlu_ulang' ? 'tasmi_perlu_ulang' : 'siap_tasmi';
    } else {
      status = 'aktif';
    }

    const activeSegment = segments.find((s) => s.status !== 'lulus');

    juzList.push({
      juz,
      orderIndex: i + 1,
      rangeLabel: getJuzRangeLabel(juz),
      status,
      totalSegments: segDefs.length,
      lulusSegments,
      totalAyat,
      lulusAyat,
      pct,
      segments,
      tasmiRecord: latestTasmi,
      activeSegment,
    });

    prevJuzCompleted = status === 'lulus' || status === 'lulus_sebelumnya';
  }

  const activeJuz = juzList.find(
    (j) =>
      j.status === 'aktif' ||
      j.status === 'siap_tasmi' ||
      j.status === 'tasmi_perlu_ulang',
  );
  const totalLulusJuz = juzList.filter(
    (j) => j.status === 'lulus' || j.status === 'lulus_sebelumnya',
  ).length;

  return {
    config,
    order,
    juzList,
    activeJuz,
    totalLulusJuz,
    totalMenungguAcc,
  };
}

export function getSurahMeta(surahNomor: number) {
  return SURAH_BY_NO.get(surahNomor);
}
