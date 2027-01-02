import { supabase } from './supabaseClient';
import { LEVELS, getOperationValidation, type OperationValidationMeta } from './levels';
import type { SchoolCurriculumUnitOverride } from './structuredCurriculum';

export interface SchoolSettings {
  id?: string;
  school_license_code: string;
  institution_foundation: string;
  school_name: string;
  npsn: string;
  accreditation: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  logo_data_url: string;
  principal_name: string;
  principal_nip: string;
  report_city: string;
  academic_year: string;
  semester: 'Ganjil' | 'Genap';
  kkm_threshold: number;
  footer_note: string;
  updated_at?: string;
}

export function defaultSchoolSettings(license?: Partial<SchoolLicenseInfo>): SchoolSettings {
  return {
    school_license_code: license?.license_key ?? '',
    institution_foundation: 'DINAS PENDIDIKAN / YAYASAN PENYELENGGARA PENDIDIKAN',
    school_name: license?.holder_name ?? 'Sekolah Mitra Jarimatika 3D',
    npsn: '',
    accreditation: 'A',
    address: '',
    phone: '',
    email: '',
    website: '',
    logo_data_url: '',
    principal_name: '',
    principal_nip: '',
    report_city: 'Indonesia',
    academic_year: '2026/2027',
    semester: 'Genap',
    kkm_threshold: 75,
    footer_note:
      'Dokumen ini diterbitkan melalui Sistem Informasi Manajemen Pembelajaran Jarimatika 3D.',
  };
}

export interface SchoolLicenseInfo {
  license_key: string;
  holder_name: string;
  plan: string;
  education_levels: string[];
  entitlements?: string[];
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

export interface SchoolGuardian {
  id: string;
  school_license_code: string;
  full_name: string;
  relationship: string;
  phone: string;
  email: string;
  occupation: string;
  address: string;
  status: 'active' | 'inactive';
  created_at: string;
}

export interface SchoolRosterEntry {
  id: string;
  school_license_code: string;
  member_type: 'teacher' | 'student';
  full_name: string;
  identity_number: string;
  education_level: string;
  classroom_code: string;
  subject_focus: string;
  gender: 'L' | 'P';
  guardian_id?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  guardian_relationship?: string | null;
  profile_id?: string | null;
  status: 'active' | 'inactive' | 'graduated';
  notes: string;
  created_at: string;
  total_attempts?: number;
  correct_attempts?: number;
  avg_ms?: number;
}

export interface SchoolModuleAllocation {
  id: string;
  school_license_code: string;
  operation_id: string;
  education_level: string;
  is_enabled: boolean;
  assigned_classes: string[];
}

export interface SubscribedModuleItem {
  operationId: string;
  label: string;
  symbol: string;
  levelId: string;
  levelName: string;
  fase: string;
  category: string;
  hint: string;
  validation: OperationValidationMeta;
  unlocked: boolean;
  lockReason?: string;
}

export interface SchoolPanelOverview {
  has_license: boolean;
  reason?: string;
  license?: SchoolLicenseInfo;
  classrooms?: SchoolClassroom[];
  members?: SchoolMemberProgress[];
  operation_stats?: SchoolOperationStat[];
  guardians?: SchoolGuardian[];
  roster_entries?: SchoolRosterEntry[];
  module_allocations?: SchoolModuleAllocation[];
  settings?: SchoolSettings | null;
  curriculum_units?: SchoolCurriculumUnitOverride[];
}

export function getSubscribedJarimatikaModules(
  educationLevels: string[] = ['sd'],
  entitlements: string[] = ['3d_hands', 'ai_companion'],
): SubscribedModuleItem[] {
  const allowedLevels = new Set(educationLevels.map((l) => l.toLowerCase()));
  const entSet = new Set((entitlements || []).map((e) => e.toLowerCase()));
  const hasAllAccess =
    entSet.has('curriculum_pro') ||
    entSet.has('all_levels') ||
    entSet.size === 0;
  const hasTrigCalc = entSet.has('trigonometry_calc') || hasAllAccess;

  const list: SubscribedModuleItem[] = [];
  for (const lvl of LEVELS) {
    const levelIncluded = allowedLevels.has(lvl.id.toLowerCase());
    for (const op of lvl.operations) {
      const requiresTrigEntitlement =
        op.id === 'trig_finger' ||
        op.id === 'calculus_derivative' ||
        op.id === 'calculus_integral';
      let unlocked = levelIncluded;
      let lockReason: string | undefined;
      if (!levelIncluded) {
        lockReason = `Jenjang ${lvl.name} tidak termasuk dalam paket langganan sekolah ini.`;
      } else if (requiresTrigEntitlement && !hasTrigCalc) {
        unlocked = false;
        lockReason = 'Memerlukan add-on entitlement trigonometry_calc / curriculum_pro.';
      }
      list.push({
        operationId: op.id,
        label: op.label,
        symbol: op.symbol,
        levelId: lvl.id,
        levelName: lvl.name,
        fase: op.fase,
        category: op.category,
        hint: op.hint,
        validation: getOperationValidation(op.id, op.templateKind),
        unlocked,
        lockReason,
      });
    }
  }
  return list;
}

export async function fetchSchoolPanelOverview(
  licenseCode?: string,
): Promise<SchoolPanelOverview> {
  const { data, error } = await supabase.rpc('get_school_panel_overview', {
    p_license_code: licenseCode?.trim() ? licenseCode.trim().toUpperCase() : null,
  });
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

export async function upsertSchoolGuardian(input: {
  id?: string;
  school_license_code?: string;
  full_name: string;
  relationship: string;
  phone: string;
  email: string;
  occupation: string;
  address: string;
  status?: 'active' | 'inactive';
}): Promise<SchoolGuardian> {
  const { data, error } = await supabase.rpc('upsert_school_guardian', {
    p_id: input.id ?? null,
    p_school_license_code: input.school_license_code ?? null,
    p_full_name: input.full_name,
    p_relationship: input.relationship,
    p_phone: input.phone,
    p_email: input.email,
    p_occupation: input.occupation,
    p_address: input.address,
    p_status: input.status ?? 'active',
  });
  if (error) throw error;
  return data as SchoolGuardian;
}

export async function deleteSchoolGuardian(
  id: string,
  schoolLicenseCode?: string,
): Promise<void> {
  const { error } = await supabase.rpc('delete_school_guardian', {
    p_id: id,
    p_school_license_code: schoolLicenseCode ?? null,
  });
  if (error) throw error;
}

export async function upsertSchoolRosterEntry(input: {
  id?: string;
  school_license_code?: string;
  member_type: 'teacher' | 'student';
  full_name: string;
  identity_number: string;
  education_level: string;
  classroom_code: string;
  subject_focus: string;
  gender: 'L' | 'P';
  guardian_id?: string | null;
  status?: 'active' | 'inactive' | 'graduated';
  notes?: string;
}): Promise<SchoolRosterEntry> {
  const { data, error } = await supabase.rpc('upsert_school_roster_entry', {
    p_id: input.id ?? null,
    p_school_license_code: input.school_license_code ?? null,
    p_member_type: input.member_type,
    p_full_name: input.full_name,
    p_identity_number: input.identity_number,
    p_education_level: input.education_level,
    p_classroom_code: input.classroom_code,
    p_subject_focus: input.subject_focus,
    p_gender: input.gender,
    p_guardian_id: input.guardian_id || null,
    p_status: input.status ?? 'active',
    p_notes: input.notes ?? '',
  });
  if (error) throw error;
  return data as SchoolRosterEntry;
}

export async function deleteSchoolRosterEntry(
  id: string,
  schoolLicenseCode?: string,
): Promise<void> {
  const { error } = await supabase.rpc('delete_school_roster_entry', {
    p_id: id,
    p_school_license_code: schoolLicenseCode ?? null,
  });
  if (error) throw error;
}

export async function upsertSchoolSettings(
  input: SchoolSettings,
): Promise<SchoolSettings> {
  const { data, error } = await supabase.rpc('upsert_school_settings', {
    p_school_license_code: input.school_license_code || null,
    p_institution_foundation: input.institution_foundation,
    p_school_name: input.school_name,
    p_npsn: input.npsn,
    p_accreditation: input.accreditation,
    p_address: input.address,
    p_phone: input.phone,
    p_email: input.email,
    p_website: input.website,
    p_logo_data_url: input.logo_data_url,
    p_principal_name: input.principal_name,
    p_principal_nip: input.principal_nip,
    p_report_city: input.report_city,
    p_academic_year: input.academic_year,
    p_semester: input.semester,
    p_kkm_threshold: input.kkm_threshold,
    p_footer_note: input.footer_note,
  });
  if (error) throw error;
  return data as SchoolSettings;
}

export async function upsertSchoolCurriculumUnit(
  input: SchoolCurriculumUnitOverride & { school_license_code?: string },
): Promise<SchoolCurriculumUnitOverride> {
  const { data, error } = await supabase.rpc('upsert_school_curriculum_unit', {
    p_school_license_code: input.school_license_code || null,
    p_unit_code: input.unit_code,
    p_education_level: input.education_level,
    p_fase_label: input.fase_label,
    p_grade_label: input.grade_label,
    p_order_index: input.order_index,
    p_title: input.title,
    p_operation_id: input.operation_id,
    p_problem_variant: input.problem_variant,
    p_prerequisite_unit_code: input.prerequisite_unit_code,
    p_target_accuracy: input.target_accuracy,
    p_min_practice_count: input.min_practice_count,
    p_teacher_notes: input.teacher_notes,
    p_is_enabled: input.is_enabled,
  });
  if (error) throw error;
  return data as SchoolCurriculumUnitOverride;
}

export interface StudentSchoolCurriculumResponse {
  linked: boolean;
  license?: Partial<SchoolLicenseInfo>;
  settings?: SchoolSettings | null;
  curriculum_units?: SchoolCurriculumUnitOverride[];
}

export async function fetchStudentSchoolCurriculum(): Promise<StudentSchoolCurriculumResponse> {
  try {
    const { data, error } = await supabase.rpc('get_student_school_curriculum');
    if (error || !data) return { linked: false };
    return data as StudentSchoolCurriculumResponse;
  } catch {
    return { linked: false };
  }
}
