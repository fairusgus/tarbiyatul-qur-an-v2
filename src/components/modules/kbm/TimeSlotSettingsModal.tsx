import React, { useState, useMemo } from 'react';
import { Plus, Trash2, Save, RefreshCw, Clock } from 'lucide-react';
import { JamSlot, PROGRAMS, ProgramId } from '../../../types';
import { useApp } from '../../../context/AppContext';
import { Modal, ConfirmDialog } from '../../ui/Primitives';
import TimePicker from '../../ui/TimePicker';

interface TimeSlotSettingsModalProps {
  open: boolean;
  onClose: () => void;
  initialSlots: JamSlot[];
  onSave: (slots: JamSlot[]) => Promise<void>;
}

export const TimeSlotSettingsModal: React.FC<TimeSlotSettingsModalProps> = ({
  open,
  onClose,
  initialSlots,
  onSave,
}) => {
  const [slots, setSlots] = useState<JamSlot[]>(() => initialSlots || defaultJamSlots());
  const [saving, setSaving] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState<JamSlot | null>(null);
  const { showToast } = useApp();

  // Generate default jam slots jika tidak ada
  const hasSlots = slots && slots.length > 0;

  React.useEffect(() => {
    if (open) {
      setSlots(initialSlots || defaultJamSlots());
    }
  }, [open, initialSlots]);

  const handleAddSlot = () => {
    const maxJam = Math.max(...slots.map(s => s.jamKe), 0);
    const newSlot: JamSlot = {
      id: `new-${Date.now()}`,
      jamKe: maxJam + 1,
      mulai: '08:00',
      selesai: '08:40',
      label: `Jam ${maxJam + 1}`,
      isBreak: false,
      programId: 'semua',
    };
    setSlots([...slots, newSlot]);
  };

  const handleUpdateSlot = (id: string, field: keyof JamSlot, value: any) => {
    setSlots(slots.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleDeleteSlot = (slot: JamSlot) => {
    setShowDeleteDialog(slot);
  };

  const handleSave = async () => {
    // Urutkan slots berdasarkan jamKe
    const sorted = [...slots].sort((a, b) => a.jamKe - b.jamKe);
    // Reassign jamKe setelah penghapusan
    sorted.forEach((s, i) => s.jamKe = i + 1);
    
    setSaving(true);
    try {
      await onSave(sorted);
      showToast('Jam pelajaran berhasil disimpan', 'success');
      onClose();
    } catch (e) {
      showToast('Gagal menyimpan: ' + (e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setSlots(defaultJamSlots());
  };

  const totalSlots = slots.length;
  const breakSlots = slots.filter(s => s.isBreak).length;
  const lessonSlots = totalSlots - breakSlots;

  return (
    <>
      <ConfirmDialog
        open={!!showDeleteDialog}
        onClose={() => setShowDeleteDialog(null)}
        onConfirm={() => {
          if (showDeleteDialog) {
            setSlots(slots.filter(s => s.id !== showDeleteDialog.id));
          }
          setShowDeleteDialog(null);
        }}
        title="Hapus Slot Jam?"
        description={`Slot "${showDeleteDialog?.label}" akan dihapus permanen.`}
        confirmLabel="Hapus"
        cancelLabel="Batal"
      />

      <Modal
        open={open}
        onClose={onClose}
        title="Pengaturan Jam Pelajaran & Slot Waktu"
        subtitle="Susun urutan jam ke-1, istirahat, dan jam ke-X untuk semua kelas."
        size="xl"
      >
        <div className="space-y-4">
          {/* Ringkasan cepat */}
          <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
            <div className="flex items-center gap-4 text-sm">
              <span className="font-medium text-slate-700">Jumlah Slot:</span>
              <span>{totalSlots} total • {lessonSlots} pelajaran • {breakSlots} istirahat</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded hover:bg-slate-50"
              >
                <RefreshCw className="w-3 h-3" />
                Reset Default
              </button>
            </div>
          </div>

          {/* Drag-and-drop area untuk urutan slot */}
          <div className="space-y-2 max-h-96 overflow-y-auto border border-slate-200 rounded-lg p-3">
            {hasSlots ? (
              slots.map((slot, index) => (
                <div
                  key={slot.id}
                  className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-lg hover:shadow-sm"
                >
                  {/* Drag handle */}
                  <div className="flex-shrink-0 text-xs text-slate-400">
                    #{index + 1}
                  </div>

                  {/* Jam Ke */}
                  <div className="flex-shrink-0 w-10">
                    <input
                      type="number"
                      min="1"
                      value={slot.jamKe}
                      onChange={(e) => handleUpdateSlot(slot.id!, 'jamKe', parseInt(e.target.value))}
                      className="w-full text-center p-1 border border-slate-200 rounded text-sm"
                    />
                  </div>

                  {/* Label */}
                  <div className="flex-1">
                    <input
                      type="text"
                      value={slot.label}
                      onChange={(e) => handleUpdateSlot(slot.id!, 'label', e.target.value)}
                      className="w-full p-1 border border-slate-200 rounded text-sm"
                      placeholder="Nama slot"
                    />
                  </div>

                  {/* Waktu Mulai */}
                  <TimePicker
                    value={slot.mulai}
                    onChange={(time) => handleUpdateSlot(slot.id!, 'mulai', time)}
                    onClear={() => handleUpdateSlot(slot.id!, 'mulai', '')}
                  />

                  {/* Waktu Berakhir */}
                  <TimePicker
                    value={slot.selesai}
                    onChange={(time) => handleUpdateSlot(slot.id!, 'selesai', time)}
                    onClear={() => handleUpdateSlot(slot.id!, 'selesai', '')}
                  />

                  {/* Is Break toggle */}
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={slot.isBreak || false}
                        onChange={(e) => handleUpdateSlot(slot.id!, 'isBreak', e.target.checked)}
                        className="h-4 w-4"
                      />
                      <span>Istirahat</span>
                    </label>
                  </div>

                  {/* Delete button */}
                  <button
                    onClick={() => handleDeleteSlot(slot)}
                    className="p-1 text-red-500 hover:text-red-700 rounded"
                    title="Hapus slot"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-slate-500">
                <Clock className="w-12 h-12 mx-auto mb-2" />
                <p>Belum ada slot jam. Klik "Tambah Slot" untuk mulai.</p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
              disabled={saving}
            >
              Tutup
            </button>
            <button
              onClick={handleAddSlot}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 rounded hover:bg-emerald-700"
              disabled={saving}
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Slot
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700"
              disabled={saving}
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
};

function defaultJamSlots(): JamSlot[] {
  return [
    { jamKe: 1, mulai: '07:15', selesai: '07:55', label: 'Jam 1', isBreak: false, programId: 'semua' },
    { jamKe: 2, mulai: '07:55', selesai: '08:35', label: 'Jam 2', isBreak: false, programId: 'semua' },
    { jamKe: 3, mulai: '08:35', selesai: '09:15', label: 'Jam 3', isBreak: false, programId: 'semua' },
    { jamKe: 4, mulai: '09:35', selesai: '10:15', label: 'Jam 4', isBreak: false, programId: 'semua' },
    { jamKe: 5, mulai: '10:15', selesai: '10:55', label: 'Jam 5', isBreak: false, programId: 'semua' },
    { jamKe: 6, mulai: '10:55', selesai: '11:15', label: 'Istirahat 1', isBreak: true, programId: 'semua' },
    { jamKe: 7, mulai: '11:15', selesai: '11:55', label: 'Jam 6', isBreak: false, programId: 'semua' },
    { jamKe: 8, mulai: '11:55', selesai: '12:35', label: 'Jam 7', isBreak: false, programId: 'semua' },
    { jamKe: 9, mulai: '12:35', selesai: '13:15', label: 'Jam 8', isBreak: false, programId: 'semua' },
  ];
}