import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useSession, fetchProfile, type Profile } from '../lib/auth';
import { useAppStore } from '../store/useAppStore';
import { getRoleMeta } from '../lib/rbac';

export function NavBar() {
  const { user } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const location = useLocation();

  const levelId = useAppStore((s) => s.levelId);
  const cmsMenus = useAppStore((s) => s.cmsMenus);
  const releases = useAppStore((s) => s.releases);
  const syncCmsConfig = useAppStore((s) => s.syncCmsConfig);

  useEffect(() => {
    syncCmsConfig();
  }, [syncCmsConfig]);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let active = true;
    fetchProfile(user.id).then((p) => {
      if (active) setProfile(p);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const effectiveRole = profile?.role ?? 'student';
  const roleMeta = getRoleMeta(effectiveRole);
  const accountType =
    profile?.account_type === 'school' || effectiveRole === 'teacher' || effectiveRole === 'school_admin'
      ? 'school'
      : 'personal';
  const activeRelease = releases.find((r) => r.status === 'Published') ?? releases[0];

  const visibleMenus = useMemo(() => {
    return [...cmsMenus]
      .filter((m) => m.is_active && m.path !== '/admin' && m.slug !== 'admin')
      .filter((m) => {
        const roleMatch =
          !m.allowed_roles?.length ||
          m.allowed_roles.includes(effectiveRole) ||
          (effectiveRole === 'enterprise_admin' && m.path === '/school');
        const levelMatch = !m.allowed_levels?.length || m.allowed_levels.includes(levelId);
        return roleMatch && levelMatch;
      })
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [cmsMenus, effectiveRole, levelId]);

  async function logout() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  const linkClass = (path: string) =>
    `px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold transition whitespace-nowrap ${
      location.pathname === path
        ? 'bg-[#333333] text-[#ffa500]'
        : 'text-[#f2f2f2] hover:text-[#ffa500]'
    }`;

  return (
    <div className="no-print sticky top-0 z-40 px-3 pt-2.5 sm:px-4">
      <header className="onetel-navbar mx-auto max-w-6xl">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d54ab6] text-base font-black text-white">
              ✋
            </span>
            <div className="leading-tight">
              <span className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                JARIMATIKA<span className="text-[#ffa500]">3D</span>
              </span>
              {activeRelease && (
                <span className="ml-1.5 hidden border border-[#303030] bg-[#191919] px-1.5 py-0.5 text-[10px] font-semibold text-[#5eead4] md:inline">
                  {activeRelease.version}
                </span>
              )}
            </div>
          </Link>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {visibleMenus.map((m) =>
              m.path === '/school' || m.path === '/school-portal' ? (
                <a
                  key={m.slug}
                  href={`${import.meta.env.BASE_URL || '/'}school/`}
                  className={linkClass('/school')}
                >
                  <span className="mr-1 hidden sm:inline">{m.icon}</span>
                  {m.label}
                </a>
              ) : (
                <Link key={m.slug} to={m.path} className={linkClass(m.path)}>
                  <span className="mr-1 hidden sm:inline">{m.icon}</span>
                  {m.label}
                </Link>
              ),
            )}
          </nav>

          <div className="flex items-center gap-2">
            <span
              className={`hidden rounded-full border px-2.5 py-0.5 text-[11px] font-semibold lg:inline-flex ${roleMeta.accentClass}`}
              title="Tipe Akun & Peran"
            >
              {accountType === 'school' ? '🏫 Sekolah' : '👤 Personal'} · {roleMeta.label.split(' ')[0]}
            </span>

            {user && (
              <>
                <Link to="/profile" className="hidden text-sm font-medium text-white sm:block">
                  👤 {profile?.display_name ?? user.email ?? 'Pengguna'}
                </Link>
                <button
                  onClick={logout}
                  className="onetel-btn px-3 py-1.5 text-[11px]"
                >
                  Keluar
                </button>
              </>
            )}
          </div>
        </div>
      </header>
    </div>
  );
}
