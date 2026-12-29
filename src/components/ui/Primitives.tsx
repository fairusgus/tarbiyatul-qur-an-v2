import React, { useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import {
  AttendanceStatus,
  InvoiceStatus,
  ProgramId,
  PROGRAMS,
} from '../../types';
import { ToastItem } from '../../context/AppContext';

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'md', children }) => {
  const [isDragging, setIsDragging] = React.useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isDragging) onClose();
      }
    };
    const onMouseDown = () => setIsDragging(true);
    const onMouseUp = () => setIsDragging(false);

    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [open, onClose, isDragging]);

  if (!open) return null;

  const widthClass =
    size === 'sm'
      ? 'max-w-md'
      : size === 'lg'
        ? 'max-w-2xl'
        : size === 'xl'
          ? 'max-w-4xl'
          : 'max-w-lg';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-[1px]"
      onMouseDown={() => setIsDragging(false)} // Reset drag state saat klik overlay
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDragging) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${widthClass} bg-white rounded-t-2xl sm:rounded-xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 truncate">{title}</h2>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Ya, Lanjutkan',
  danger = true,
}) => (
  <Modal open={open} onClose={onClose} title={title} size="sm">
    <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
    <div className="mt-6 flex items-center justify-end gap-2.5">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
      >
        Batal
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          onClose();
        }}
        className={`px-4 py-2 text-xs font-medium text-white rounded-lg transition-colors whitespace-nowrap ${
          danger
            ? 'bg-red-700 hover:bg-red-800'
            : 'bg-emerald-800 hover:bg-emerald-900'
        }`}
      >
        {confirmLabel}
      </button>
    </div>
  </Modal>
);

export const InvoiceStatusText: React.FC<{ status: InvoiceStatus }> = ({ status }) => {
  switch (status) {
    case 'lunas':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Lunas
        </span>
      );
    case 'sebagian':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-800 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Cicilan / Sebagian
        </span>
      );
    case 'menunggu_verifikasi':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Menunggu Verifikasi
        </span>
      );
    case 'ditolak':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Ditolak
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          Belum Bayar
        </span>
      );
  }
};

export const AttendanceStatusText: React.FC<{ status: AttendanceStatus }> = ({ status }) => {
  switch (status) {
    case 'hadir':
      return <span className="text-xs font-medium text-emerald-800">Hadir</span>;
    case 'izin':
      return <span className="text-xs font-medium text-sky-800">Izin</span>;
    case 'sakit':
      return <span className="text-xs font-medium text-amber-800">Sakit</span>;
    default:
      return <span className="text-xs font-medium text-red-700">Alpa</span>;
  }
};

/** Metadata program bersih tanpa kapsul pill, memakai pemisah tipografi `·` */
export const ProgramListText: React.FC<{ programs: ProgramId[]; short?: boolean }> = ({
  programs,
  short = true,
}) => {
  if (programs.length === 0) {
    return <span className="text-xs text-slate-400">Belum ada program</span>;
  }
  return (
    <span className="text-xs text-slate-600">
      {programs.map((pid, idx) => (
        <React.Fragment key={pid}>
          {idx > 0 && (
            <span aria-hidden="true" className="mx-1.5 text-slate-300">
              ·
            </span>
          )}
          <span>{short ? PROGRAMS[pid].singkat : PROGRAMS[pid].nama}</span>
        </React.Fragment>
      ))}
    </span>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="py-12 px-6 text-center">
    <p className="text-sm font-medium text-slate-800">{title}</p>
    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const ToastContainer: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const icon =
          t.tipe === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          ) : t.tipe === 'info' ? (
            <Info className="w-4 h-4 text-slate-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          );
        return (
          <div
            key={t.id}
            className="flex items-start gap-2.5 px-4 py-3 bg-white border border-slate-200 rounded-xl shadow-sm text-xs text-slate-800"
          >
            {icon}
            <span className="flex-1 leading-relaxed">{t.pesan}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-slate-400 hover:text-slate-700 shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
