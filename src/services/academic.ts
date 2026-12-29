import { supabase } from '../lib/supabase';
import { ProgramId, StudentStatus } from '../types';

// Fetch all slots for a specific program
export async function getSlots(programId: ProgramId) {
  const { data, error } = await supabase
    .from('academic_slots')
    .select('*')
    .eq('program_id', programId)
    .order('jam_ke', { ascending: true });
  return { data, error };
}

// Create or update a slot
export async function upsertSlot(slot: {
  id?: string;
  program_id: ProgramId;
  jam_ke: number;
  nama_label: string;
  jam_mulai: string;
  jam_selesai: string;
  is_istirahat?: boolean;
}) {
  const { data, error } = await supabase.from('academic_slots').upsert({
    id: slot.id,
    program_id: slot.program_id,
    jam_ke: slot.jam_ke,
    nama_label: slot.nama_label,
    jam_mulai: slot.jam_mulai,
    jam_selesai: slot.jam_selesai,
    is_istirahat: slot.is_istirahat || false,
  }).select().single();
  return { data, error };
}

// Delete a slot
export async function deleteSlot(slotId: string) {
  const { error } = await supabase
    .from('academic_slots')
    .delete()
    .eq('id', slotId);
  return { error };
}

// Check if a date is a school day
export function isSchoolDay(date: string, calendar: { tanggal: string; is_libur: boolean }[]) {
  const dayInfo = calendar.find(c => c.tanggal === date);
  return !dayInfo?.is_libur;
}


// ScheduleAssignment interface
export interface ScheduleAssignment {
  id?: string;
  classroom_id: string;
  subject_id: string;
  teacher_id: string;
  hari_id: number;
  jam_mulai: string;
  jam_selesai: string;
  program_id?: string;
  created_at?: string;
}

// Tambahkan fungsi CRUD untuk ScheduleAssignment
export async function getSchedules(programId?: string, classroomId?: string) {
  let query = supabase.from('schedule_assignments').select('*');
  if (programId) query = query.eq('program_id', programId);
  if (classroomId) query = query.eq('classroom_id', classroomId);
  return await query;
}

export async function saveScheduleAssignment(assignment: ScheduleAssignment) {
  return await supabase.from('schedule_assignments').upsert(assignment).select().single();
}

export async function deleteScheduleAssignment(id: string) {
  return await supabase.from('schedule_assignments').delete().eq('id', id);
}
