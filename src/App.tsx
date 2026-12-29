/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginScreen } from './components/LoginScreen';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/modules/DashboardView';
import { StudentsView } from './components/modules/StudentsView';
import { TeachersView } from './components/modules/TeachersView';
import { ClassroomsView } from './components/modules/ClassroomsView';
import { AcademicKbmView } from './components/modules/AcademicKbmView';
import { ReportSettingsView } from './components/modules/ReportSettingsView';
import { FinanceView } from './components/modules/FinanceView';
import { FeeSettingsView } from './components/modules/FeeSettingsView';
import { ProgressView } from './components/modules/ProgressView';
import { AttendanceView } from './components/modules/AttendanceView';
import { PpdbAdminView } from './components/modules/PpdbAdminView';
import { PpdbPublicView } from './components/modules/PpdbPublicView';
import { RbacView } from './components/modules/RbacView';
import { ToastContainer } from './components/ui/Primitives';

function readPpdbSlugFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('ppdb');
  return slug ? slug.trim() : null;
}

const AppContent: React.FC = () => {
  const { currentUser, authLoading, activeMenu, toasts, dismissToast } = useApp();
  const [publicPpdbSlug, setPublicPpdbSlug] = useState<string | null>(() =>
    readPpdbSlugFromUrl(),
  );

  useEffect(() => {
    const onPopState = () => setPublicPpdbSlug(readPpdbSlugFromUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openPublicPpdb = useCallback((slug: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('ppdb', slug);
    window.history.pushState({}, '', url.toString());
    setPublicPpdbSlug(slug);
  }, []);

  const closePublicPpdb = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('ppdb');
    window.history.pushState({}, '', url.toString());
    setPublicPpdbSlug(null);
  }, []);

  if (publicPpdbSlug) {
    return (
      <>
        <PpdbPublicView
          slug={publicPpdbSlug}
          onBackToPortal={closePublicPpdb}
          onSwitchSlug={openPublicPpdb}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!currentUser && authLoading) {
    return (
      <>
        <div className="min-h-screen bg-[#F6F7F6] flex items-center justify-center p-6">
          <div className="bg-white border border-slate-200 rounded-2xl px-6 py-5 flex items-center gap-3.5 shadow-xs">
            <img
              src="/logo.png"
              alt="Logo Yayasan Tarbiyatul Quran"
              className="w-10 h-10 rounded-full object-contain shrink-0"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">Tarbiyatul Qur'an</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Memuat sesi & data dari Supabase...
              </p>
            </div>
          </div>
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen onOpenPpdb={openPublicPpdb} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  let view: React.ReactNode = <DashboardView />;
  switch (activeMenu) {
    case 'santri':
      view = <StudentsView />;
      break;
    case 'guru_pegawai':
      view = <TeachersView />;
      break;
    case 'kelas':
      view = <ClassroomsView />;
      break;
    case 'akademik_kbm':
      view = <AcademicKbmView />;
      break;
    case 'pengaturan_rapor':
      view = <ReportSettingsView />;
      break;
    case 'keuangan':
      view = <FinanceView />;
      break;
    case 'pengaturan_biaya':
      view = <FeeSettingsView />;
      break;
    case 'progres':
      view = <ProgressView />;
      break;
    case 'absensi':
      view = <AttendanceView />;
      break;
    case 'ppdb':
      view = <PpdbAdminView onOpenPublicSlug={openPublicPpdb} />;
      break;
    case 'rbac':
      view = <RbacView />;
      break;
    default:
      view = <DashboardView />;
  }

  return (
    <>
      <AppShell>{view}</AppShell>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
