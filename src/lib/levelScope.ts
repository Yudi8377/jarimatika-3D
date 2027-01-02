import type { Profile } from './auth';
import type { EducationLevelId } from './rbac';

export const ALL_EDUCATION_LEVELS: EducationLevelId[] = ['paud', 'sd', 'smp', 'sma', 'umum'];

export interface ScopedLicenseInfo {
  license_key: string;
  holder_name?: string;
  plan?: string;
  education_levels: string[];
  status: string;
  expires_at?: string | null;
  max_seats?: number;
  used_seats?: number;
}

export interface ApkLevelScope {
  mode: 'public' | 'admin' | 'school' | 'personal';
  allowedLevels: EducationLevelId[];
  primaryLevel: EducationLevelId;
  isLockedToSingleLevel: boolean;
  subscriptionExpired: boolean;
  subscriptionReason?: string;
  scopeLabel: string;
}

export function isValidEducationLevel(lvl: unknown): lvl is EducationLevelId {
  return typeof lvl === 'string' && (ALL_EDUCATION_LEVELS as string[]).includes(lvl);
}

export function normalizeEducationLevel(lvl: unknown): EducationLevelId {
  if (isValidEducationLevel(lvl)) return lvl;
  return 'sd';
}

export function isLicenseSubscriptionActive(lic?: ScopedLicenseInfo | null): {
  active: boolean;
  reason?: string;
} {
  if (!lic) {
    return { active: false, reason: 'Lisensi sekolah tidak ditemukan.' };
  }
  const st = (lic.status || '').trim();
  if (st !== 'Active' && st !== 'Trial') {
    return {
      active: false,
      reason: `Status lisensi "${st}". Hubungi pengelola untuk mengaktifkan kembali langganan.`,
    };
  }
  if (lic.expires_at) {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (lic.expires_at < todayIso) {
      return {
        active: false,
        reason: `Masa aktif lisensi ${lic.license_key} telah berakhir pada ${lic.expires_at}. Silakan perpanjang langganan.`,
      };
    }
  }
  return { active: true };
}

export function resolveApkLevelScope(
  profile: Profile | null,
  activeLicense?: ScopedLicenseInfo | null,
): ApkLevelScope {
  if (!profile) {
    return {
      mode: 'public',
      allowedLevels: [],
      primaryLevel: 'sd',
      isLockedToSingleLevel: true,
      subscriptionExpired: false,
      scopeLabel: 'Pengunjung Umum (4 Materi Dasar)',
    };
  }

  const profileLevel = normalizeEducationLevel(profile.education_level);
  const isAdmin = profile.role === 'enterprise_admin' || profile.role === 'admin';
  if (isAdmin) {
    return {
      mode: 'admin',
      allowedLevels: [...ALL_EDUCATION_LEVELS],
      primaryLevel: profileLevel,
      isLockedToSingleLevel: false,
      subscriptionExpired: false,
      scopeLabel: 'Enterprise / Developer Admin (Semua Jenjang)',
    };
  }

  const isSchoolBound =
    profile.account_type === 'school' || Boolean(profile.school_license_code?.trim());

  if (isSchoolBound) {
    const subCheck = activeLicense
      ? isLicenseSubscriptionActive(activeLicense)
      : { active: true, reason: undefined };

    const rawLicLevels = (activeLicense?.education_levels ?? []).filter(isValidEducationLevel);
    const schoolAllowed = rawLicLevels.length > 0 ? rawLicLevels : [profileLevel];
    const clampedPrimary = schoolAllowed.includes(profileLevel)
      ? profileLevel
      : schoolAllowed[0];

    const canSwitchWithinSchool =
      (profile.role === 'teacher' || profile.role === 'school_admin' || profile.role === 'parent') &&
      schoolAllowed.length > 1;

    const allowedLevels = canSwitchWithinSchool ? schoolAllowed : [clampedPrimary];

    return {
      mode: 'school',
      allowedLevels,
      primaryLevel: clampedPrimary,
      isLockedToSingleLevel: allowedLevels.length <= 1,
      subscriptionExpired: !subCheck.active,
      subscriptionReason: subCheck.reason,
      scopeLabel: `Sekolah · ${allowedLevels.map((l) => l.toUpperCase()).join(' / ')}`,
    };
  }

  // Personal User (student / parent / general): strictly focused on their registered education level
  // unless they hold an active multi-level Pro / Family license.
  const licSubCheck = activeLicense ? isLicenseSubscriptionActive(activeLicense) : { active: false };
  const licLevels = licSubCheck.active
    ? (activeLicense?.education_levels ?? []).filter(isValidEducationLevel)
    : [];

  if (licLevels.length > 1 && (profile.license_tier === 'pro' || profile.role === 'parent')) {
    const primary = licLevels.includes(profileLevel) ? profileLevel : licLevels[0];
    return {
      mode: 'personal',
      allowedLevels: licLevels,
      primaryLevel: primary,
      isLockedToSingleLevel: false,
      subscriptionExpired: false,
      scopeLabel: `Personal Pro (${licLevels.map((l) => l.toUpperCase()).join(' / ')})`,
    };
  }

  return {
    mode: 'personal',
    allowedLevels: [profileLevel],
    primaryLevel: profileLevel,
    isLockedToSingleLevel: true,
    subscriptionExpired: false,
    scopeLabel: `Fokus Jenjang ${profileLevel.toUpperCase()}`,
  };
}
