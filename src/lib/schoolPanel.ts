import { supabase } from './supabaseClient';

export interface SchoolLicenseInfo {
  license_key: string;
  holder_name: string;
  plan: string;
  education_levels: string[];
  max_seats: number;
  used_seats: number;
  status: string;
  expires_at: string;
}

export interface SchoolClassroom {
  id: string;
  school_license_code: string;
  teacher_id?: string | null;
  teacher_name: string;
  class_name: string;
  class_code: string;
  education_level: string;
  is_active: boolean;
  created_at: string;
}

export interface SchoolMemberProgress {
  id: string;
  display_name: string;
  role: 'student' | 'teacher' | 'school_admin' | string;
  education_level: string;
  classroom_code: string | null;
  created_at: string;
  total_attempts: number;
  correct_attempts: number;
  avg_ms: number;
}

export interface SchoolOperationStat {
  operation: string;
  total: number;
  correct: number;
  avg_ms: number;
}

export interface SchoolPanelOverview {
  has_license: boolean;
  reason?: string;
  license?: SchoolLicenseInfo;
  classrooms?: SchoolClassroom[];
  members?: SchoolMemberProgress[];
  operation_stats?: SchoolOperationStat[];
}

export async function fetchSchoolPanelOverview(): Promise<SchoolPanelOverview> {
  const { data, error } = await supabase.rpc('get_school_panel_overview');
  if (error) {
    return { has_license: false, reason: error.message };
  }
  return (data ?? { has_license: false, reason: 'Data sekolah tidak tersedia.' }) as SchoolPanelOverview;
}

export async function createSchoolClassroom(
  className: string,
  educationLevel: string,
): Promise<SchoolClassroom> {
  const { data, error } = await supabase.rpc('create_school_classroom', {
    p_class_name: className.trim(),
    p_education_level: educationLevel,
  });
  if (error) throw error;
  return data as SchoolClassroom;
}

export async function releaseSchoolMember(memberId: string): Promise<void> {
  const { error } = await supabase.rpc('release_school_member', {
    p_member_id: memberId,
  });
  if (error) throw error;
}
