import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useSession, fetchProfile, type Profile } from '../lib/auth';
import { useAppStore } from '../store/useAppStore';
import { getRoleMeta } from '../lib/rbac';

export function NavBar() {
  const { user } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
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
  const displayName =
    profile?.display_name?.trim() || user?.email?.split('@')[0] || 'Pengguna';
  const avatarInitial = displayName.charAt(0).toUpperCase();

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
    `relative px-3 py-1.5 rounded-full text-xs sm:text-[13px] font-medium transition whitespace-nowrap ${
      location.pathname === path
        ? 'bg-white/[0.08] text-[#ffa500]'
        : 'text-neutral-300 hover:text-white hover:bg-white/[0.04]'
    }`;

  return (
    <div className="no-print sticky top-0 z-40 px-3 pt-3 sm:px-6">
      <header className="onetel-navbar mx-auto max-w-6xl">
        <div className="flex items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          {/* Sleek Brand Lockup without boxed clutter */}
          <Link to="/" className="group flex items-center gap-2.5 shrink-0">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d54ab6] text-sm text-white transition group-hover:scale-105">
              ✋
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-bold tracking-wide text-white sm:text-lg">
                Jarimatika<span className="text-[#ffa500]">3D</span>
              </span>
              {activeRelease && (
                <span className="hidden text-[11px] font-medium text-neutral-400 md:inline">
                  {activeRelease.version}
                </span>
              )}
            </div>
          </Link>

          {/* Clean Borderless Desktop Navigation Links */}
          <nav className="hidden items-center gap-1 md:flex">
            {visibleMenus.map((m) =>
              m.path === '/school' || m.path === '/school-portal' ? (
                <a
                  key={m.slug}
                  href={`${import.meta.env.BASE_URL || '/'}school/`}
                  className="rounded-full px-3 py-1.5 text-[13px] font-medium text-[#5eead4] transition hover:bg-white/[0.05] hover:text-white whitespace-nowrap"
                >
                  SIM Sekolah
                </a>
              ) : (
                <Link key={m.slug} to={m.path} className={linkClass(m.path)}>
                  {m.label}
                </Link>
              ),
            )}
          </nav>

          {/* Unified Sleek User Pill + Logout */}
          <div className="flex items-center gap-2.5 shrink-0">
            {user && (
              <>
                <Link
                  to="/profile"
                  title={`${accountType === 'school' ? 'Sekolah' : 'Personal'} · ${roleMeta.label}`}
                  className="flex items-center gap-2.5 rounded-full bg-white/[0.05] py-1 pl-1.5 pr-3.5 transition hover:bg-white/[0.1]"
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[#d54ab6] to-[#009988] text-xs font-bold text-white">
                    {avatarInitial}
                  </span>
                  <div className="hidden text-left leading-tight sm:block">
                    <p className="text-xs font-semibold text-white">{displayName}</p>
                    <p className="text-[10px] text-neutral-400">
                      {roleMeta.label.split(' / ')[0]} · {accountType === 'school' ? 'Sekolah' : 'Personal'}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="hidden rounded-full px-3.5 py-1.5 text-xs font-medium text-neutral-300 transition hover:bg-white/[0.08] hover:text-white sm:inline-block"
                >
                  Keluar
                </button>
              </>
            )}

            <button
              type="button"
              aria-label="Menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.08] text-sm text-white md:hidden"
            >
              {mobileOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {/* Clean Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-white/[0.07] px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {visibleMenus.map((m) =>
                m.path === '/school' || m.path === '/school-portal' ? (
                  <a
                    key={m.slug}
                    href={`${import.meta.env.BASE_URL || '/'}school/`}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3 py-2 text-xs font-medium text-[#5eead4] hover:bg-white/[0.05]"
                  >
                    SIM Sekolah
                  </a>
                ) : (
                  <Link
                    key={m.slug}
                    to={m.path}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-xl px-3 py-2 text-xs font-medium ${
                      location.pathname === m.path
                        ? 'bg-white/[0.08] text-[#ffa500]'
                        : 'text-neutral-300 hover:bg-white/[0.05]'
                    }`}
                  >
                    {m.label}
                  </Link>
                ),
              )}
              {user && (
                <button
                  type="button"
                  onClick={logout}
                  className="mt-1 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-300 hover:bg-white/[0.05]"
                >
                  Keluar Akun
                </button>
              )}
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
