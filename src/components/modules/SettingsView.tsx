import React, { useState, useEffect } from 'react';
import { Save, RefreshCw, Users, BookOpen, Shield } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface CrudsSettings {
  allowStaffCrud: boolean;
  allowStudentCrud: boolean;
  allowRbacAccess: boolean;
}

export const SettingsView: React.FC = () => {
  const [settings, setSettings] = useState<CrudsSettings>({
    allowStaffCrud: true,
    allowStudentCrud: true,
    allowRbacAccess: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingMessage, setSavingMessage] = useState<string | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('settings')
      .select('allow_staff_crud, allow_student_crud, allow_rbac_access')
      .eq('id', 'cruds_access')
      .single();

    if (!error && data) {
      setSettings({
        allowStaffCrud: data.allow_staff_crud,
        allowStudentCrud: data.allow_student_crud,
        allowRbacAccess: data.allow_rbac_access,
      });
    }
    setLoading(false);
  };

  const updateSetting = (key: keyof CrudsSettings) => {
    setSettings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setSavingMessage(null);

    const { error } = await supabase
      .from('settings')
      .update({
        allow_staff_crud: settings.allowStaffCrud,
        allow_student_crud: settings.allowStudentCrud,
        allow_rbac_access: settings.allowRbacAccess,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 'cruds_access');

    if (error) {
      setSavingMessage(`Gagal menyimpan: ${error.message}`);
    } else {
      setSavingMessage('Pengaturan berhasil disimpan!');
    }

    setSaving(false);
    setTimeout(() => setSavingMessage(null), 3000);
  };

  if (loading) {
    return (
      <div className="p-4 flex justify-center items-center">
        <RefreshCw className="w-4 h-4 animate-spin text-emerald-800" />
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
        <Shield className="w-4 h-4 text-emerald-800" />
        Pengaturan Akses CRUD
      </h3>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.allowStaffCrud}
              onChange={() => updateSetting('allowStaffCrud')}
              className="mt-0.5 accent-emerald-800"
            />
            <div>
              <p className="font-medium text-slate-900">Kelola Guru/Staf</p>
              <p className="text-[11px] text-slate-500">CRUD data guru, staf, pegawai</p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.allowStudentCrud}
              onChange={() => updateSetting('allowStudentCrud')}
              className="mt-0.5 accent-emerald-800"
            />
            <div>
              <p className="font-medium text-slate-900">Kelola Murid</p>
              <p className="text-[11px] text-slate-500">CRUD data siswa & import data</p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.allowRbacAccess}
              onChange={() => updateSetting('allowRbacAccess')}
              className="mt-0.5 accent-emerald-800"
            />
            <div>
              <p className="font-medium text-slate-900">Kelola User</p>
              <p className="text-[11px] text-slate-500">Manajemen akun pengguna & role</p>
            </div>
          </label>
        </div>
      </div>

      {savingMessage && (
        <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
          {savingMessage}
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={saving}
        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-900 rounded-lg hover:bg-emerald-950 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
      >
        {saving ? (
          <>
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            Menyimpan...
          </>
        ) : (
          <>
            <Save className="w-3.5 h-3.5" />
            Simpan Pengaturan
          </>
        )}
      </button>
    </div>
  );
};