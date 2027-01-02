import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import type { Session, User } from '@supabase/supabase-js';
import type { AccountType } from './rbac';
import type { ScopedLicenseInfo } from './levelScope';

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  role: string;
  education_level: string;
  organization: string | null;
  license_tier: string;
  account_type: AccountType;
  auth_provider_hint: string;
  school_license_code: string | null;
  classroom_code?: string | null;
  trial_claimed_at?: string | null;
  last_active_at?: string;
  last_seen_path?: string;
  activity_count?: number;
  created_at: string;
}

const activityThrottleMap = new Map<string, number>();

export async function recordUserActivity(path = '/'): Promise<void> {
  const cleanPath = (path || '/').slice(0, 80);
  const now = Date.now();
  const prev = activityThrottleMap.get(cleanPath) ?? 0;
  if (now - prev < 60_000) return;
  activityThrottleMap.set(cleanPath, now);
  try {
    await supabase.rpc('record_user_activity', { p_path: cleanPath });
  } catch {
    // Non-blocking telemetry
  }
}

export async function fetchActiveUserLicense(
  profile: Profile | null,
  userEmail?: string | null,
): Promise<ScopedLicenseInfo | null> {
  if (!profile) return null;
  try {
    if (profile.school_license_code?.trim()) {
      const { data, error } = await supabase
        .from('licenses')
        .select('license_key, holder_name, plan, education_levels, status, expires_at, max_seats, used_seats')
        .ilike('license_key', profile.school_license_code.trim())
        .limit(1)
        .maybeSingle();
      if (!error && data) return data as ScopedLicenseInfo;
    }
    if (userEmail?.trim()) {
      const { data, error } = await supabase
        .from('licenses')
        .select('license_key, holder_name, plan, education_levels, status, expires_at, max_seats, used_seats')
        .eq('holder_email', userEmail.trim())
        .in('status', ['Active', 'Trial'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!error && data) return data as ScopedLicenseInfo;
    }
  } catch {
    // Fallback to profile-level restriction
  }
  return null;
}

export interface LicenseCheckResult {
  valid: boolean;
  reason?: string;
  holder_name?: string;
  plan_tier?: string;
  education_levels?: string[];
  seats_remaining?: number;
  status?: string;
  is_trial?: boolean;
  expires_at?: string;
}

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      } else if (event === 'SIGNED_OUT') {
        setIsRecoveryMode(false);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return {
    session,
    user,
    loading,
    isRecoveryMode,
    clearRecoveryMode: () => setIsRecoveryMode(false),
  };
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) {
    console.warn('fetchProfile error', error.message);
    return null;
  }
  return data as Profile;
}

export async function updateDisplayName(userId: string, name: string) {
  const { error } = await supabase.from('profiles').update({ display_name: name }).eq('id', userId);
  if (error) throw error;
}

export async function updateProfileSettings(
  userId: string,
  patch: {
    display_name?: string;
    role?: string;
    education_level?: string;
    organization?: string;
    account_type?: AccountType;
    school_license_code?: string | null;
    classroom_code?: string | null;
  },
) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw error;
}

export async function joinSchoolClassroom(classCode: string): Promise<{
  joined: boolean;
  reason?: string;
  class_name?: string;
  class_code?: string;
  school_name?: string;
  school_license_code?: string;
  education_level?: string;
}> {
  const clean = classCode.trim().toUpperCase();
  if (!clean) return { joined: false, reason: 'Masukkan kode kelas dari guru Anda.' };
  const { data, error } = await supabase.rpc('join_school_classroom', { p_class_code: clean });
  if (error) return { joined: false, reason: error.message };
  return (data ?? { joined: false, reason: 'Gagal bergabung ke kelas.' }) as {
    joined: boolean;
    reason?: string;
    class_name?: string;
    class_code?: string;
    school_name?: string;
    school_license_code?: string;
    education_level?: string;
  };
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/` : undefined,
  });
  if (error) throw error;
}

export async function updateUserPassword(newPassword: string) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

export async function signInWithGoogleOAuth() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/` : undefined,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
}

export async function verifySchoolLicense(code: string): Promise<LicenseCheckResult> {
  const clean = code.trim().toUpperCase();
  if (clean.length < 6) {
    return { valid: false, reason: 'Kode lisensi minimal 6 karakter.' };
  }
  try {
    const { data, error } = await supabase.rpc('verify_school_license', { p_code: clean });
    if (error) {
      return { valid: false, reason: 'Tidak dapat memverifikasi ke server saat ini.' };
    }
    const res = (data ?? { valid: false, reason: 'Kode tidak dikenali' }) as LicenseCheckResult;
    if (res.valid && res.expires_at) {
      const todayIso = new Date().toISOString().slice(0, 10);
      if (res.expires_at < todayIso) {
        return {
          ...res,
          valid: false,
          reason: `Masa berlangganan lisensi berakhir pada ${res.expires_at}. Silakan perpanjang paket sekolah.`,
        };
      }
    }
    if (res.valid && typeof res.seats_remaining === 'number' && res.seats_remaining <= 0) {
      return {
        ...res,
        valid: false,
        reason: 'Kuota kursi lisensi sekolah ini telah penuh.',
      };
    }
    return res;
  } catch {
    return { valid: false, reason: 'Koneksi verifikasi lisensi gagal.' };
  }
}

export async function claimPersonalTrial(): Promise<{
  claimed: boolean;
  reason?: string;
  license_key?: string;
  license_tier?: string;
  seats?: number;
  expires_at?: string;
}> {
  const { data, error } = await supabase.rpc('claim_personal_trial');
  if (error) return { claimed: false, reason: error.message };
  return (data ?? { claimed: false, reason: 'Gagal mengaktifkan lisensi trial.' }) as {
    claimed: boolean;
    reason?: string;
    license_key?: string;
    license_tier?: string;
    seats?: number;
    expires_at?: string;
  };
}

export interface ProgressRow {
  id: string;
  user_id: string;
  level: string;
  operation: string;
  problem: string;
  given_answer: number | null;
  correct: boolean;
  answer_ms: number | null;
  created_at: string;
}

export async function saveProgress(row: {
  level: string;
  operation: string;
  problem: string;
  given_answer: number | null;
  correct: boolean;
  answer_ms: number | null;
}) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Not authenticated');
  const { error } = await supabase.from('progress').insert({
    user_id: auth.user.id,
    ...row,
  });
  if (error) throw error;
}

export async function fetchProgress(userId: string): Promise<ProgressRow[]> {
  const { data, error } = await supabase
    .from('progress')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) {
    console.warn('fetchProgress error', error.message);
    return [];
  }
  return data as ProgressRow[];
}
