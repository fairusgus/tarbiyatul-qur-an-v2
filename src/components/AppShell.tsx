import React, { useState } from 'react';
import {
  BookOpenCheck,
  CalendarCheck2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Database,
  Globe,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MenuId, ROLE_META, Role } from '../types';
import { getInitials } from '../utils/format';
import { ProgramListText } from './ui/Primitives';
import { ChangePasswordModal } from './ChangePasswordModal';

interface NavConfig {
  id: MenuId;
  label: (role: Role) => string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavConfig[] = [
  {
    id: 'dashboard',
    label: () => 'Dashboard',
    icon: <LayoutDashboard className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'santri',
    label: () => 'Database Siswa',
    icon: <Database className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'guru_pegawai',
    label: () => 'Database Guru',
    icon: <GraduationCap className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'kelas',
    label: () => 'Master Kelas',
    icon: <LayoutGrid className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'akademik_kbm',
    label: (role) => (role === 'wali' ? 'Jadwal, PR & Rapor' : 'Akademik & Jadwal'),
    icon: <CalendarDays className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'pengaturan_rapor',
    label: () => 'Pengaturan Rapor',
    icon: <SlidersHorizontal className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'keuangan',
    label: (role) => (role === 'wali' ? 'Tagihan & Bayar' : 'SPP & Iuran Opsional'),
    icon: <Wallet className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'pengaturan_biaya',
    label: () => 'Pengaturan Biaya',
    icon: <Receipt className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'progres',
    label: (role) =>
      role === 'guru'
        ? 'Progres Akademik'
        : role === 'ustadz'
          ? 'Hafalan & Baca Qur’an'
          : role === 'wali'
            ? 'Progres Anak'
            : 'Progres Perkembangan',
    icon: <BookOpenCheck className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'absensi',
    label: (role) =>
      role === 'wali'
        ? 'Rekap Absensi Anak'
        : role === 'pelatih'
          ? 'Absensi Sepak Bola'
          : 'Absensi Kegiatan',
    icon: <CalendarCheck2 className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'ppdb',
    label: () => 'PPDB & Website',
    icon: <Globe className="w-[18px] h-[18px] shrink-0" />,
  },
  {
    id: 'rbac',
    label: () => 'Akun & Hak Akses',
    icon: <ShieldCheck className="w-[18px] h-[18px] shrink-0" />,
  },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentUser,
    activeMenu,
    setActiveMenu,
    getAllowedMenus,
    logout,
    waliChildren,
    selectedChildId,
    setSelectedChildId,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [changePassOpen, setChangePassOpen] = useState(false);

  if (!currentUser) return null;

  const roleMeta = ROLE_META[currentUser.role];
  const allowedMenus = getAllowedMenus(currentUser.role);
  const visibleNav = NAV_ITEMS.filter((item) => allowedMenus.includes(item.id));
  const currentNavLabel =
    NAV_ITEMS.find((n) => n.id === activeMenu)?.label(currentUser.role) ?? 'Dashboard';

  const handleNavClick = (id: MenuId) => {
    setActiveMenu(id);
    setMobileOpen(false);
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div
        className={`h-14 px-4 flex items-center border-b border-slate-100 shrink-0 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/logo.png"
            alt="Logo Yayasan Tarbiyatul Quran"
            className="w-8 h-8 rounded-full object-contain shrink-0 drop-shadow-xs"
          />
          {!collapsed && (
            <div className="min-w-0">
              <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap truncate block">
                Tarbiyatul Qur'an
              </span>
              <span className="text-[10px] text-slate-500 font-medium whitespace-nowrap truncate block">
                Yayasan Tarbiyatul Quran
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup navigasi"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Role Summary */}
      {!collapsed && (
        <div className="px-4 py-3.5 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-900 truncate">{roleMeta.label}</p>
          <p className="text-[11px] text-slate-500 truncate mt-0.5">{roleMeta.jabatan}</p>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Menu Utama">
        {visibleNav.map((item) => {
          const label = item.label(currentUser.role);
          const isActive = activeMenu === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={collapsed ? label : undefined}
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                collapsed ? 'justify-center px-0' : ''
              } ${
                isActive
                  ? 'bg-emerald-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {item.icon}
              {!collapsed && <span className="truncate">{label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Bottom User & Collapse Controls */}
      <div className="border-t border-slate-100 p-2.5 shrink-0 space-y-1">
        {!collapsed && (
          <div className="flex items-center gap-2.5 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-[11px] font-semibold text-slate-700 shrink-0">
              {getInitials(currentUser.nama)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {currentUser.nama}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setChangePassOpen(true);
            setMobileOpen(false);
          }}
          title={collapsed ? 'Ganti Kata Sandi' : undefined}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-emerald-900 hover:bg-emerald-50 transition-colors whitespace-nowrap ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <KeyRound className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Ganti Kata Sandi</span>}
        </button>
        <button
          type="button"
          onClick={logout}
          title={collapsed ? 'Keluar' : undefined}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Keluar</span>}
        </button>
        <button
          type="button"
          onClick={() => setDesktopCollapsed((v) => !v)}
          className={`hidden lg:flex w-full items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap ${
            collapsed ? 'justify-center px-0' : ''
          }`}
          aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4 shrink-0" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>Ciutkan Menu</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  const selectedChild = waliChildren.find((c) => c.id === selectedChildId);

  return (
    <div className="min-h-screen flex bg-[#F6F7F6] text-slate-900">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen transition-[width] duration-200 ease-out ${
          desktopCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(desktopCollapsed)}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 shadow-lg">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap shrink-0">
                {roleMeta.label}
              </span>
              <span className="hidden sm:inline text-slate-300 shrink-0" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate whitespace-nowrap">
                {currentNavLabel}
              </h1>
            </div>
          </div>

          {/* Active Role Badge (Read-only) */}
          <div className="shrink-0 flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg whitespace-nowrap">
            <UserCheck className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
            <span className="hidden sm:inline text-slate-500 font-normal">Peran:</span>
            <span className="font-semibold text-slate-900">{roleMeta.label}</span>
          </div>
        </header>

        {/* Child Selector Strip khusus Wali Murid (Multi-Anak) */}
        {currentUser.role === 'wali' && waliChildren.length > 0 && (
          <div className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 mr-1 whitespace-nowrap">
                <Users className="w-3.5 h-3.5" />
                Tampilkan Data:
              </span>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
                <button
                  type="button"
                  onClick={() => setSelectedChildId('all')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedChildId === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua Anak ({waliChildren.length})
                </button>
                {waliChildren.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => setSelectedChildId(child.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      selectedChildId === child.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {child.nama.split(' ').slice(0, 2).join(' ')}
                  </button>
                ))}
              </div>
            </div>
            {selectedChild && (
              <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500">
                <span>{selectedChild.kelas}</span>
                <span aria-hidden="true">·</span>
                <ProgramListText programs={selectedChild.programs} />
              </div>
            )}
          </div>
        )}

        {/* Prompt Wajib / Disarankan Ganti Kata Sandi Setelah Reset Super Admin */}
        {currentUser.mustChangePassword && (
          <div className="no-print bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <div className="flex items-center gap-2 min-w-0">
              <KeyRound className="w-4 h-4 text-amber-700 shrink-0" />
              <p>
                Kata sandi akun Anda baru saja direset oleh Super Admin. Demi keamanan, segera ubah dengan kata sandi pilihan Anda sendiri.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChangePassOpen(true)}
              className="px-3 py-1.5 font-medium text-white bg-amber-700 rounded-lg hover:bg-amber-800 whitespace-nowrap shrink-0"
            >
              Ganti Kata Sandi Sekarang
            </button>
          </div>
        )}

        {/* Active Module Content */}
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      <ChangePasswordModal
        open={changePassOpen}
        onClose={() => setChangePassOpen(false)}
      />
    </div>
  );
};
