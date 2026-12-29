import React, { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isAdminRole } from '../../types';
import { ScheduleTab } from './kbm/ScheduleTab';
import { SubstituteTab } from './kbm/SubstituteTab';
import { SubjectsTab } from './kbm/SubjectsTab';
import { SubjectTeacherAssignmentTab } from './kbm/SubjectTeacherAssignmentTab';
import { SyllabusTab } from './kbm/SyllabusTab';
import { HomeworkTab } from './kbm/HomeworkTab';
import { AssessmentsTab, ReportCardTab } from './kbm/AssessmentReportTab';
import { TeachingLogTab } from './kbm/TeachingLogTab';

type KbmTabId =
  | 'jadwal'
  | 'pengganti'
  | 'guru'
  | 'jurnal'
  | 'mapel'
  | 'silabus'
  | 'pr'
  | 'ujian'
  | 'rapor';

export const AcademicKbmView: React.FC = () => {
  const { data, currentUser, waliChildren, selectedChildId, setActiveMenu } =
    useApp();

  if (!currentUser) return null;
  const role = currentUser.role;
  const isWali = role === 'wali';

  const pendingSubCount = useMemo(
    () => data.substitutes.filter((sb) => sb.status === 'menunggu').length,
    [data.substitutes],
  );

  const tabs: { id: KbmTabId; label: string }[] = useMemo(() => {
    if (isWali) {
      return [
        { id: 'jadwal', label: 'Jadwal Anak' },
        { id: 'pr', label: 'Pekerjaan Rumah' },
        { id: 'silabus', label: 'Silabus Kelas' },
        { id: 'ujian', label: 'Ulangan & Nilai' },
        { id: 'rapor', label: 'Laporan Rapor' },
      ];
    }
    if (role === 'guru') {
      return [
        { id: 'jadwal', label: 'Jadwal Pribadi' },
        { id: 'pengganti', label: 'Guru Pengganti' },
        { id: 'jurnal', label: 'Laporan Mengajar' },
        { id: 'silabus', label: 'Silabus' },
        { id: 'pr', label: 'Pekerjaan Rumah' },
        { id: 'ujian', label: 'Ulangan & Ujian' },
        { id: 'rapor', label: 'Laporan Rapor' },
      ];
    }
    return [
      { id: 'jadwal', label: 'Jadwal & JP' },
      {
        id: 'pengganti',
        label:
          pendingSubCount > 0
            ? `Guru Pengganti (${pendingSubCount})`
            : 'Guru Pengganti',
      },
      { id: 'jurnal', label: 'Laporan Mengajar' },
      { id: 'mapel', label: 'Mapel & Guru' },
      { id: 'guru', label: 'Guru Pengampu' },
      { id: 'silabus', label: 'Silabus' },
      { id: 'pr', label: 'Pekerjaan Rumah' },
      { id: 'ujian', label: 'Ulangan & Ujian' },
      { id: 'rapor', label: 'Laporan Rapor' },
    ];
  }, [role, isWali, pendingSubCount]);

  const [activeTab, setActiveTab] = useState<KbmTabId>(tabs[0].id);

  useEffect(() => {
    if (!tabs.some((t) => t.id === activeTab)) {
      setActiveTab(tabs[0].id);
    }
  }, [tabs, activeTab]);

  // Scope siswa formal untuk Wali Murid vs Admin/Guru
  const scopedFormalStudents = useMemo(() => {
    if (isWali) {
      const target =
        selectedChildId === 'all'
          ? waliChildren
          : waliChildren.filter((c) => c.id === selectedChildId);
      return target.filter((s) => s.programs.includes('formal'));
    }
    return data.students.filter((s) => s.programs.includes('formal'));
  }, [isWali, selectedChildId, waliChildren, data.students]);

  const targetStudentIds = useMemo(
    () => (isWali ? new Set(scopedFormalStudents.map((s) => s.id)) : undefined),
    [isWali, scopedFormalStudents],
  );

  const targetKelasSet = useMemo(
    () => (isWali ? new Set(scopedFormalStudents.map((s) => s.kelas)) : undefined),
    [isWali, scopedFormalStudents],
  );

  const singleChildKelas =
    isWali && scopedFormalStudents.length === 1
      ? scopedFormalStudents[0].kelas
      : undefined;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            {isWali
              ? 'Jadwal, PR, Nilai & Rapor Anak'
              : 'Akademik & Jadwal Sekolah Formal'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isWali
              ? 'Pantau jadwal pelajaran, tenggat PR, silabus, nilai ulangan/ujian, dan rapor Sekolah Formal.'
              : 'Kelola jadwal pelajaran anti-bentrok, jam mengajar (JP), guru pengganti, silabus, PR, ujian, dan rapor.'}
          </p>
        </div>

        {(isAdminRole(role) || role === 'guru') && (
          <button
            type="button"
            onClick={() => setActiveMenu('pengaturan_rapor')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap self-start sm:self-auto"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Pengaturan Rapor
          </button>
        )}
      </div>

      {/* Sub-Menu Tabs */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-1.5 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-emerald-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'jadwal' && (
        <ScheduleTab targetKelasOverride={singleChildKelas} />
      )}
      {activeTab === 'pengganti' && <SubstituteTab />}
      {activeTab === 'jurnal' && <TeachingLogTab />}
      {activeTab === 'mapel' && <SubjectsTab />}
      {activeTab === 'guru' && <SubjectTeacherAssignmentTab />}
      {activeTab === 'silabus' && (
        <SyllabusTab targetKelasOverride={singleChildKelas} />
      )}
      {activeTab === 'pr' && (
        <HomeworkTab
          targetStudentIds={targetStudentIds}
          targetKelasSet={targetKelasSet}
        />
      )}
      {activeTab === 'ujian' && (
        <AssessmentsTab
          targetStudentIds={targetStudentIds}
          targetKelasSet={targetKelasSet}
        />
      )}
      {activeTab === 'rapor' && (
        <ReportCardTab
          allowedStudents={scopedFormalStudents}
          defaultStudentId={selectedChildId !== 'all' ? selectedChildId : undefined}
        />
      )}
    </div>
  );
};
