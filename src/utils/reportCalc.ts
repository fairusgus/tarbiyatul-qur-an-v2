import {
  Assessment,
  AssessmentType,
  Homework,
  ReportPredicateRule,
  ReportSettings,
  Subject,
} from '../types';

export interface SubjectReportRow {
  subject: Subject;
  kkm: number;
  komponen: Record<AssessmentType, number | null>;
  nilaiAkhir: number | null;
  predikatHuruf: 'A' | 'B' | 'C' | 'D' | '-';
  predikatKet: string;
  tuntas: boolean | null;
}

export function getPredicateFromSettings(
  score: number | null,
  predicates: ReportPredicateRule[],
): { huruf: 'A' | 'B' | 'C' | 'D' | '-'; keterangan: string } {
  if (score === null || Number.isNaN(score)) {
    return { huruf: '-', keterangan: 'Belum ada nilai' };
  }
  const sorted = [...predicates].sort((a, b) => b.minNilai - a.minNilai);
  for (const rule of sorted) {
    if (score >= rule.minNilai) {
      return { huruf: rule.huruf, keterangan: rule.keterangan };
    }
  }
  return { huruf: 'D', keterangan: 'Perlu Bimbingan' };
}

export function getTotalWeight(settings: ReportSettings): number {
  const { pr, ulangan_harian, pts, pas, praktik } = settings.weights;
  return pr + ulangan_harian + pts + pas + praktik;
}

export function calculateWeightedScore(
  komponen: Record<AssessmentType, number | null>,
  settings: ReportSettings,
): number | null {
  const types: AssessmentType[] = [
    'pr',
    'ulangan_harian',
    'pts',
    'pas',
    'praktik',
  ];

  let activeWeightSum = 0;
  let weightedTotal = 0;
  let hasAnyScore = false;

  for (const t of types) {
    const w = settings.weights[t];
    const v = komponen[t];
    if (w <= 0) continue;
    if (v !== null && Number.isFinite(v)) {
      hasAnyScore = true;
      activeWeightSum += w;
      weightedTotal += v * w;
    } else if (!settings.normalisasiBobotKosong) {
      // Komponen kosong dianggap 0 pada mode ketat
      activeWeightSum += w;
    }
  }

  if (!hasAnyScore || activeWeightSum === 0) return null;

  if (settings.normalisasiBobotKosong) {
    return Math.round((weightedTotal / activeWeightSum) * 10) / 10;
  }
  return Math.round((weightedTotal / 100) * 10) / 10;
}

export function buildStudentReport(params: {
  studentId: string;
  kelas: string;
  subjects: Subject[];
  assessments: Assessment[];
  homeworks: Homework[];
  settings: ReportSettings;
  onlyPublished?: boolean;
}): {
  rows: SubjectReportRow[];
  rataRata: number | null;
  tuntasCount: number;
  dinilaiCount: number;
} {
  const {
    studentId,
    kelas,
    subjects,
    assessments,
    homeworks,
    settings,
    onlyPublished = false,
  } = params;

  const avg = (nums: number[]): number | null => {
    if (nums.length === 0) return null;
    const total = nums.reduce((s, n) => s + n, 0);
    return Math.round((total / nums.length) * 10) / 10;
  };

  const rows: SubjectReportRow[] = subjects.map((subject) => {
    const byType: Record<AssessmentType, number[]> = {
      pr: [],
      ulangan_harian: [],
      pts: [],
      pas: [],
      praktik: [],
    };

    for (const a of assessments) {
      if (a.subjectId !== subject.id) continue;
      if (onlyPublished && !a.published) continue;
      const val = a.scores[studentId];
      if (typeof val === 'number' && Number.isFinite(val)) {
        byType[a.tipe].push(val);
      }
    }

    if (settings.gabungNilaiPrOtomatis) {
      for (const hw of homeworks) {
        if (hw.subjectId !== subject.id || hw.kelas !== kelas) continue;
        if (onlyPublished && !hw.published) continue;
        const sub = hw.submissions.find((s) => s.studentId === studentId);
        if (sub && typeof sub.nilai === 'number' && Number.isFinite(sub.nilai)) {
          byType.pr.push(sub.nilai);
        }
      }
    }

    const komponen: Record<AssessmentType, number | null> = {
      pr: avg(byType.pr),
      ulangan_harian: avg(byType.ulangan_harian),
      pts: avg(byType.pts),
      pas: avg(byType.pas),
      praktik: avg(byType.praktik),
    };

    const nilaiAkhir = calculateWeightedScore(komponen, settings);
    const pred = getPredicateFromSettings(nilaiAkhir, settings.predicates);
    const kkm = subject.kkm || settings.kkmDefault;
    const tuntas = nilaiAkhir === null ? null : nilaiAkhir >= kkm;

    return {
      subject,
      kkm,
      komponen,
      nilaiAkhir,
      predikatHuruf: pred.huruf,
      predikatKet: pred.keterangan,
      tuntas,
    };
  });

  const scored = rows.filter((r) => r.nilaiAkhir !== null);
  const rataRata =
    scored.length > 0
      ? Math.round(
          (scored.reduce((s, r) => s + (r.nilaiAkhir ?? 0), 0) / scored.length) * 10,
        ) / 10
      : null;
  const tuntasCount = scored.filter((r) => r.tuntas).length;

  return {
    rows,
    rataRata,
    tuntasCount,
    dinilaiCount: scored.length,
  };
}
