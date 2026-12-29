import React, { useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { HARI_SEKOLAH, HariSekolah, JAM_SLOTS, isAdminRole } from '../../../types';
import { Modal } from '../../ui/Primitives';
import SearchableSelect from '../../ui/SearchableSelect';

interface BulkModalProps {
  open: boolean;
  onClose: () => void;
}

export const BulkScheduleModal: React.FC<BulkModalProps> = ({ open, onClose }) => {
  const { data, importSchedules, showToast } = useApp();
  const users = data?.users ?? [];
  const teachers = users.filter((u) => u.role === 'guru');
  
  const [form, setForm] = useState({
    kelasList: [] as string[],
    subjectId: data.subjects[0]?.id ?? '',
    hari: 'Senin' as HariSekolah,
    jamKe: 1,
    guruId: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.kelasList.length === 0) return;
    
    const newSchedules = form.kelasList.map(kelas => ({
      kelas,
      hari: form.hari,
      jamKe: form.jamKe,
      subjectId: form.subjectId,
      guruId: form.guruId || data.subjects.find(s => s.id === form.subjectId)?.guruId || teachers[0]?.id || '',
      ruang: undefined
    }));
    
    importSchedules(newSchedules);
    showToast(`${newSchedules.length} jadwal berhasil ditambahkan.`);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Bulk Assign Jadwal" size="md">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div>
          <label className="block font-medium mb-1">Pilih Kelas (Bisa banyak)</label>
          <div className="max-h-40 overflow-y-auto border rounded-lg p-2 space-y-1">
            {data.classrooms.map(c => (
              <label key={c.id} className="flex items-center gap-2">
                <input type="checkbox" onChange={(e) => {
                  if (e.target.checked) setForm(p => ({...p, kelasList: [...p.kelasList, c.nama]}));
                  else setForm(p => ({...p, kelasList: p.kelasList.filter(k => k !== c.nama)}));
                }} />
                {c.nama}
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-medium mb-1">Mata Pelajaran</label>
            <SearchableSelect value={form.subjectId} onChange={(val) => setForm(p => ({...p, subjectId: val}))} options={data.subjects.map(s => ({ value: s.id, label: s.nama }))} />
          </div>
          <div>
            <label className="block font-medium mb-1">Guru</label>
            <SearchableSelect value={form.guruId} onChange={(val) => setForm(p => ({...p, guruId: val}))} options={teachers.map(t => ({ value: t.id, label: t.nama }))} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
           <select value={form.hari} onChange={e => setForm(p => ({...p, hari: e.target.value as HariSekolah}))} className="border p-2 rounded-lg">
             {HARI_SEKOLAH.map(h => <option key={h} value={h}>{h}</option>)}
           </select>
           <select value={form.jamKe} onChange={e => setForm(p => ({...p, jamKe: Number(e.target.value)}))} className="border p-2 rounded-lg">
             {JAM_SLOTS.map(s => <option key={s.jamKe} value={s.jamKe}>{s.label}</option>)}
           </select>
        </div>

        <button type="submit" className="w-full bg-emerald-900 text-white py-2 rounded-lg">Simpan Jadwal</button>
      </form>
    </Modal>
  );
};
