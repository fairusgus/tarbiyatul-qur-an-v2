import React, { useState, useMemo } from 'react';
import { Users, Save } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Modal } from '../../ui/Primitives';

export const SubjectTeacherAssignmentTab: React.FC = () => {
  const { data, syncSubjectTeachers } = useApp();
  const subjects = data?.subjects ?? [];
  const subjectTeachers = data?.subjectTeachers ?? [];
  const users = data?.users ?? [];
  
  // Filter guru aktif
  const activeTeachers = useMemo(() => 
    users.filter(u => u.role === 'guru' && u.aktif), 
  [users]);

  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedTeachers, setSelectedTeachers] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredTeachers = useMemo(() => 
    activeTeachers.filter(t => t.nama.toLowerCase().includes(searchTerm.toLowerCase())),
  [activeTeachers, searchTerm]);

  const openAssignment = (subjectId: string) => {
    const currentTeachers = subjectTeachers
      .filter(st => st.subjectId === subjectId)
      .map(st => st.teacherId);
    
    setSelectedSubject(subjectId);
    setSelectedTeachers(currentTeachers);
    setSearchTerm('');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!selectedSubject) return;
    await syncSubjectTeachers(selectedSubject, selectedTeachers);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
              <th className="py-3 px-5">Nama Mapel</th>
              <th className="py-3 px-4">Guru Terpilih</th>
              <th className="py-3 px-5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map(sb => {
              const teachers = subjectTeachers
                .filter(st => st.subjectId === sb.id)
                .map(st => users.find(u => u.id === st.teacherId)?.nama)
                .filter(Boolean);

              return (
                <tr key={sb.id} className="border-b border-slate-100">
                  <td className="py-3.5 px-5 text-slate-900 font-medium">{sb.nama}</td>
                  <td className="py-3.5 px-4 text-slate-600">
                    {teachers.length > 0 ? teachers.join(', ') : <span className="text-slate-400">Belum ada guru</span>}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      onClick={() => openAssignment(sb.id)}
                      className="px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded hover:bg-emerald-100 text-xs font-medium"
                    >
                      Kelola Guru
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Pilih Guru Pengampu" size="md">
        <div className="space-y-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Cari guru..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-3 pr-10 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-800"
            />
            <svg 
              className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.354-4.354A7 7 0 1010.5 3a7 7 0 0010.146 13.646z" />
            </svg>
          </div>
          {filteredTeachers.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">Tidak ada guru yang cocok</p>
          ) : (
            <div className="max-h-60 overflow-y-auto space-y-2">
              {filteredTeachers.map(t => (
                <label key={t.id} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedTeachers.includes(t.id)}
                    onChange={e => {
                      setSelectedTeachers(prev => 
                        e.target.checked 
                          ? [...prev, t.id]
                          : prev.filter(id => id !== t.id)
                      );
                    }}
                    className="rounded border-slate-300 text-emerald-800"
                  />
                  <span className="text-xs text-slate-700">{t.nama}</span>
                </label>
              ))}
             </div>
           )}
           <div className="flex justify-end pt-4 border-t">
             <button
               type="button"
               onClick={handleSave}
               className="flex items-center gap-2 px-4 py-2 bg-emerald-800 text-white rounded text-xs hover:bg-emerald-900"
             >
               <Save className="w-3.5 h-3.5" /> Simpan Perubahan
             </button>
           </div>
         </div>
       </Modal>
    </div>
  );
};
