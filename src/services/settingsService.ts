import { supabase } from '../lib/supabase';

export interface CrudsSettings {
  allowStaffCrud: boolean;
  allowStudentCrud: boolean;
  allowRbacAccess: boolean;
}

const SETTINGS_KEY = 'cruds_access';

export async function getCrudsSettings(): Promise<CrudsSettings> {
  const { data, error } = await supabase
    .from('settings')
    .select('allow_staff_crud, allow_student_crud, allow_rbac_access')
    .eq('id', SETTINGS_KEY)
    .single();

  if (error) {
    console.error('Failed to fetch settings:', error);
    return {
      allowStaffCrud: false,
      allowStudentCrud: false,
      allowRbacAccess: false,
    };
  }

  return {
    allowStaffCrud: data?.allow_staff_crud ?? false,
    allowStudentCrud: data?.allow_student_crud ?? false,
    allowRbacAccess: data?.allow_rbac_access ?? false,
  };
}

export async function updateCrudsSettings(
  settings: Partial<CrudsSettings>
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from('settings')
    .update({
      allow_staff_crud: settings.allowStaffCrud,
      allow_student_crud: settings.allowStudentCrud,
      allow_rbac_access: settings.allowRbacAccess,
      updated_at: new Date().toISOString(),
    })
    .eq('id', SETTINGS_KEY);

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}