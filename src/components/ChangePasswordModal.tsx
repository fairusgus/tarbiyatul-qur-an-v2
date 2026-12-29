import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_META } from '../types';
import { Modal } from './ui/Primitives';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  open,
  onClose,
}) => {
  const { currentUser, changeOwnPassword } = useApp();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setError(null);
    }
  }, [open]);

  if (!currentUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.trim().length < 6) {
      setError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await changeOwnPassword(currentPassword, newPassword);
      if (!res.ok) {
        setError(res.error ?? 'Gagal memperbarui kata sandi.');
        return;
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ganti Kata Sandi Akun"
      subtitle={`Perbarui kata sandi untuk ${currentUser.nama} (${ROLE_META[currentUser.role].label}).`}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
          <p className="font-semibold text-slate-900">{currentUser.nama}</p>
          <p className="text-slate-600">
            {currentUser.email}
            {currentUser.nik ? ` · NIK ${currentUser.nik}` : ''}
          </p>
          {currentUser.mustChangePassword && (
            <p className="text-[11px] font-medium text-amber-800 pt-1">
              Kata sandi Anda baru direset oleh Super Admin. Silakan buat kata sandi baru pribadi Anda.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="cp-current"
            className="block font-medium text-slate-700 mb-1"
          >
            Kata Sandi Saat Ini
          </label>
          <div className="relative">
            <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="cp-current"
              type={showCurrent ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Masukkan kata sandi saat ini"
              className="w-full pl-9 pr-9 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              aria-label={showCurrent ? 'Sembunyikan sandi' : 'Lihat sandi'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="cp-new"
            className="block font-medium text-slate-700 mb-1"
          >
            Kata Sandi Baru
          </label>
          <div className="relative">
            <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="cp-new"
              type={showNew ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full pl-9 pr-9 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? 'Sembunyikan sandi' : 'Lihat sandi'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="cp-confirm"
            className="block font-medium text-slate-700 mb-1"
          >
            Konfirmasi Kata Sandi Baru
          </label>
          <div className="relative">
            <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="cp-confirm"
              type={showConfirm ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi kata sandi baru"
              className="w-full pl-9 pr-9 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? 'Sembunyikan sandi' : 'Lihat sandi'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-60"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {submitting ? 'Menyimpan...' : 'Simpan Kata Sandi'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
