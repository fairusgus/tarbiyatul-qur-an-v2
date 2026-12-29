import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { isAdminRole } from '../../../types';
import { ConfirmDialog, Modal } from '../../ui/Primitives';
import { TablePagination, usePagination } from '../../ui/Pagination';
import { generateId } from '../../../utils/format';

type SubjectForm = Omit<Subject, 'id'> & {};

export const SubjectsTab: React.FC = () => {
  const { data, currentUser, addSubject, updateSubject, deleteSubject } = useApp();
  
  if (!data) return null;

  const isAdmin = isAdminRole(currentUser?.role);

  // Fallback data for first render
  const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
  const classrooms = Array.isArray(data?.classrooms) ? data.classrooms : [];
  const feeItems = Array.isArray(data?.feeItems) ? data.feeItems : [];
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState<Subject | null>(null);

  // Form state
  const getInitialForm = (): SubjectForm => ({
    kode: '',
    nama: '',
    targetJpMinggu: 3,
    kkm: data?.reportSettings?.kkmDefault ?? 75,
    kelompok: 'Wajib',
    kelas: [],
    program: [],
  });

  const [form, setForm] = useState<SubjectForm>(getInitialForm());

  const openAdd = () => {
    setEditing(null);
    setForm(getInitialForm());
    setModalOpen(true);
  };

  const openEdit = (sb: Subject) => {
    setEditing(sb);
    setForm({
      kode: sb.kode,
      nama: sb.nama,
      targetJpMinggu: sb.targetJpMinggu,
      kkm: sb.kkm,
      kelompok: sb.kelompok,
      kelas: sb.kelas ?? [],
      program: sb.program ?? [],
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newSubject: Subject = {
      id: editing?.id ?? generateId('sb'),
      kode: form.kode,
      nama: form.nama,
      targetJpMinggu: form.targetJpMinggu,
      kkm: form.kkm,
      kelompok: form.kelompok,
      kelas: form.kelas,
      program: form.program,
    };

    if (editing) {
      updateSubject(editing.id, newSubject);
    } else {
      addSubject(newSubject);
    }
    setModalOpen(false);
  };

  // Guard: disable button jika tidak ada nama
  const canSubmit = !!form.nama.trim();

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Daftar mata pelajaran Sekolah Formal (kode, nama, KKM, target JP/minggu).
        </p>
        {isAdmin && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-900 rounded hover:bg-emerald-950"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Mapel
          </button>
        )}
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
              <th className="py-3 px-5">Kode</th>
              <th className="py-3 px-4">Nama</th>
              <th className="py-3 px-4">Kelas</th>
              <th className="py-3 px-4">Program</th>
              <th className="py-3 px-4 text-right">Target JP</th>
              <th className="py-3 px-4 text-right">KKM</th>
              {isAdmin && <th className="py-3 px-5">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {subjects.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 7 : 6} className="py-8 text-center text-slate-500">
                  Tidak ada mata pelajaran
                </td>
              </tr>
            ) : (
              subjects.map((sb) => (
                <tr key={sb.id} className="border-b border-slate-100">
                  <td className="py-3.5 px-5 font-mono text-slate-700">{sb.kode ?? '-'}</td>
                  <td className="py-3.5 px-4 text-slate-900">{sb.nama ?? '-'}</td>
                  <td className="py-3.5 px-4 text-slate-600">{(sb.kelas ?? []).join(', ')}</td>
                  <td className="py-3.5 px-4 text-slate-600">{(sb.program ?? []).join(', ')}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-700">{sb.targetJpMinggu ?? 0} JP</td>
                  <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900">{sb.kkm ?? 0}</td>
                  {isAdmin && (
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => { setDeleting(sb); setEditing(null); }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* Modal Tambah/Ubah */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Ubah Mapel" : "Tambah Mapel"} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kode Mapel (opsional)</label>
              <input
                type="text"
                value={form.kode}
                onChange={e => setForm({ ...form, kode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded focus:border-emerald-800 font-mono"
                placeholder="contoh: MAT IPA"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Nama Mapel</label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={e => setForm({ ...form, nama: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded focus:border-emerald-800"
                placeholder="contoh: Matematika"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-2">Kelas (pilih semua yang relevan)</label>
            <div className="grid grid-cols-3 gap-2 border border-slate-200 p-2 rounded max-h-32 overflow-y-auto">
              {classrooms.map(c => (
                <label key={c.id} className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={form.kelas.includes(c.nama)}
                    onChange={e => {
                      const kls = e.target.checked
                        ? [...form.kelas, c.nama]
                        : form.kelas.filter(k => k !== c.nama);
                      setForm({ ...form, kelas: kls });
                    }}
                    className="rounded border-slate-300 text-emerald-800"
                  />
                  {c.nama}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-2">Program (opsional)</label>
            <div className="grid grid-cols-2 gap-2 border border-slate-200 p-2 rounded max-h-32 overflow-y-auto">
              {feeItems.map(f => (
                <label key={f.id} className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={form.program.includes(f.nama)}
                    onChange={e => {
                      const prog = e.target.checked
                        ? [...form.program, f.nama]
                        : form.program.filter(p => p !== f.nama);
                      setForm({ ...form, program: prog });
                    }}
                    className="rounded border-slate-300 text-emerald-800"
                  />
                  {f.nama}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Target JP / Minggu</label>
              <input
                type="number"
                min={1}
                max={12}
                required
                value={form.targetJpMinggu}
                onChange={e => setForm({ ...form, targetJpMinggu: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded focus:border-emerald-800 font-mono text-right"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">KKM Mapel</label>
              <input
                type="number"
                min={50}
                max={100}
                required
                value={form.kkm}
                onChange={e => setForm({ ...form, kkm: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded focus:border-emerald-800 font-mono text-right"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Kelompok</label>
            <select
              value={form.kelompok}
              onChange={e => setForm({ ...form, kelompok: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded focus:border-emerald-800"
            >
              <option value="Wajib">Wajib</option>
              <option value="Bahasa">Bahasa</option>
              <option value="Muatan Pesantren">Muatan Pesantren</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50">
              Batal
            </button>
            <button type="submit" disabled={!canSubmit} className="flex items-center gap-1.5 px-4 py-2 text-xs text-white bg-emerald-600 rounded hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed">
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Hapus */}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteSubject(deleting.id)}
        title="Hapus Mapel?"
        description={`Mapel "${deleting?.nama}" akan dihapus beserta semua data terkait.`}
        confirmLabel="Hapus"
        cancelLabel="Batal"
      />
    </div>
  );
};

interface Subject {
  id: string;
  kode: string;
  nama: string;
  targetJpMinggu: number;
  kkm: number;
  kelompok: 'Wajib' | 'Muatan Pesantren' | 'Bahasa';
  kelas?: string[];
  program?: string[];
}