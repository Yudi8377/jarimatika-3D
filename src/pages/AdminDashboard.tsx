import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useSession, fetchProfile, type Profile } from '../lib/auth';
import { useAppStore } from '../store/useAppStore';
import { isSuperAdminRole } from '../lib/rbac';
import {
  loadEnterpriseSnapshot,
  loadSandboxSnapshot,
  resetSandboxSnapshot,
  saveSandboxSnapshot,
  type AccountingTransaction,
  type AdminUserAccount,
  type CMSMenu,
  type CRMAccount,
  type ERPOperation,
  type EnterpriseSnapshot,
  type HREmployee,
  type LicenseRecord,
  type SoftwareRelease,
} from '../lib/enterpriseStore';
import { AdminOverview, type AdminTabId } from '../components/admin/AdminOverview';
import { AdminUsers } from '../components/admin/AdminUsers';
import { AdminCRM } from '../components/admin/AdminCRM';
import { AdminERP } from '../components/admin/AdminERP';
import { AdminAccounting } from '../components/admin/AdminAccounting';
import { AdminLicenses } from '../components/admin/AdminLicenses';
import { AdminHRD } from '../components/admin/AdminHRD';
import { AdminCMS } from '../components/admin/AdminCMS';
import { AdminCurriculumOps } from '../components/admin/AdminCurriculumOps';
import type { DynamicCurriculumModule } from '../lib/agents/curriculumUpdaterAgent';

const NAV_ITEMS: Array<{ id: AdminTabId; icon: string; label: string }> = [
  { id: 'overview', icon: '📊', label: 'Overview & Audit' },
  { id: 'users', icon: '🛡️', label: 'Pengguna & Peran APK' },
  { id: 'crm', icon: '🤝', label: 'CRM & Sekolah' },
  { id: 'erp', icon: '⚙️', label: 'ERP & Aset' },
  { id: 'accounting', icon: '💰', label: 'Accounting & PPN' },
  { id: 'licenses', icon: '🔑', label: 'License Mgmt' },
  { id: 'hrd', icon: '👥', label: 'HRD & Payroll' },
  { id: 'cms', icon: '🧩', label: 'CMS & Update OTA' },
  { id: 'operations', icon: '🧮', label: 'Operasi & Kurikulum' },
];

export function AdminDashboard() {
  const { user } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<AdminTabId>('overview');
  const [snapshot, setSnapshot] = useState<EnterpriseSnapshot>(() => loadSandboxSnapshot());
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const dynamicModules = useAppStore((s) => s.dynamicModules);
  const syncDynamicModules = useAppStore((s) => s.syncDynamicModules);
  const addDynamicModule = useAppStore((s) => s.addDynamicModule);
  const setCmsMenus = useAppStore((s) => s.setCmsMenus);
  const setCmsFeatures = useAppStore((s) => s.setCmsFeatures);
  const setReleases = useAppStore((s) => s.setReleases);

  useEffect(() => {
    syncDynamicModules();
  }, [syncDynamicModules]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setProfile(null);
      loadEnterpriseSnapshot(null).then((s) => active && setSnapshot(s));
      return () => {
        active = false;
      };
    }
    fetchProfile(user.id).then((p) => {
      if (!active) return;
      setProfile(p);
      loadEnterpriseSnapshot(p?.role).then((s) => active && setSnapshot(s));
    });
    return () => {
      active = false;
    };
  }, [user]);

  const isLivePostgres = Boolean(snapshot.mode === 'live_supabase' && isSuperAdminRole(profile?.role));

  function notify(msg: string) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  }

  async function recordAudit(module: string, action: string, target: string) {
    const entry = {
      id: `aud-${Date.now()}`,
      actor_email: user?.email ?? 'enterprise-preview@jarimatika3d.id',
      module,
      action,
      target,
      created_at: new Date().toISOString(),
    };
    if (isLivePostgres && user) {
      await supabase.from('admin_audit_logs').insert({
        actor_id: user.id,
        actor_email: entry.actor_email,
        module,
        action,
        target,
      });
    }
    setSnapshot((prev) => {
      const next = { ...prev, auditLogs: [entry, ...prev.auditLogs] };
      if (!isLivePostgres) saveSandboxSnapshot(next);
      return next;
    });
  }

  function mutateSandbox(updater: (prev: EnterpriseSnapshot) => EnterpriseSnapshot) {
    setSnapshot((prev) => {
      const next = updater(prev);
      if (!isLivePostgres) saveSandboxSnapshot(next);
      return next;
    });
  }

  // Users & RBAC handlers
  async function handleUpdateUser(
    id: string,
    patch: Partial<
      Pick<
        AdminUserAccount,
        'account_type' | 'role' | 'education_level' | 'license_tier' | 'school_license_code'
      >
    >,
  ) {
    if (isLivePostgres) {
      await supabase.from('profiles').update(patch).eq('id', id);
    }
    mutateSandbox((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === id ? { ...u, ...patch } : u)),
    }));
    await recordAudit('Users & RBAC', 'UPDATE_USER_ACCESS', `${id} -> ${JSON.stringify(patch)}`);
    notify('Hak akses pengguna diperbarui.');
  }

  // CRM handlers
  async function handleAddCRM(acc: Omit<CRMAccount, 'id' | 'created_at'>) {
    let row: CRMAccount = { ...acc, id: `crm-${Date.now()}`, created_at: new Date().toISOString() };
    if (isLivePostgres) {
      const { data } = await supabase.from('crm_accounts').insert(acc).select().single();
      if (data) row = data as CRMAccount;
    }
    mutateSandbox((prev) => ({ ...prev, crm: [row, ...prev.crm] }));
    await recordAudit('CRM', 'CREATE_ACCOUNT', acc.name);
    notify(`Akun CRM "${acc.name}" disimpan.`);
  }

  async function handleCRMStage(id: string, stage: CRMAccount['stage']) {
    if (isLivePostgres) {
      await supabase.from('crm_accounts').update({ stage }).eq('id', id);
    }
    mutateSandbox((prev) => ({
      ...prev,
      crm: prev.crm.map((c) => (c.id === id ? { ...c, stage } : c)),
    }));
    await recordAudit('CRM', 'UPDATE_STAGE', `${id} -> ${stage}`);
  }

  async function handleDeleteCRM(id: string) {
    if (isLivePostgres) {
      await supabase.from('crm_accounts').delete().eq('id', id);
    }
    mutateSandbox((prev) => ({ ...prev, crm: prev.crm.filter((c) => c.id !== id) }));
    await recordAudit('CRM', 'DELETE_ACCOUNT', id);
  }

  // ERP handlers
  async function handleAddERP(op: Omit<ERPOperation, 'id' | 'created_at'>) {
    let row: ERPOperation = { ...op, id: `erp-${Date.now()}`, created_at: new Date().toISOString() };
    if (isLivePostgres) {
      const { data } = await supabase.from('erp_operations').insert(op).select().single();
      if (data) row = data as ERPOperation;
    }
    mutateSandbox((prev) => ({ ...prev, erp: [row, ...prev.erp] }));
    await recordAudit('ERP', 'CREATE_OPERATION', op.title);
    notify(`Item ERP "${op.code}" ditambahkan.`);
  }

  async function handleERPStatus(id: string, status: ERPOperation['status']) {
    if (isLivePostgres) {
      await supabase.from('erp_operations').update({ status }).eq('id', id);
    }
    mutateSandbox((prev) => ({
      ...prev,
      erp: prev.erp.map((e) => (e.id === id ? { ...e, status } : e)),
    }));
    await recordAudit('ERP', 'UPDATE_STATUS', `${id} -> ${status}`);
  }

  async function handleDeleteERP(id: string) {
    if (isLivePostgres) {
      await supabase.from('erp_operations').delete().eq('id', id);
    }
    mutateSandbox((prev) => ({ ...prev, erp: prev.erp.filter((e) => e.id !== id) }));
    await recordAudit('ERP', 'DELETE_OPERATION', id);
  }

  // Accounting handlers
  async function handleAddTx(tx: Omit<AccountingTransaction, 'id' | 'created_at'>) {
    let row: AccountingTransaction = {
      ...tx,
      id: `acc-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    if (isLivePostgres) {
      const { data } = await supabase.from('accounting_transactions').insert(tx).select().single();
      if (data) row = data as AccountingTransaction;
    }
    mutateSandbox((prev) => ({ ...prev, accounting: [row, ...prev.accounting] }));
    await recordAudit('Accounting', 'POST_TRANSACTION', `${tx.ref_no}: ${tx.description}`);
    notify(`Jurnal ${tx.ref_no} berhasil diposting.`);
  }

  async function handleInvoiceStatus(id: string, invoice_status: AccountingTransaction['invoice_status']) {
    if (isLivePostgres) {
      await supabase.from('accounting_transactions').update({ invoice_status }).eq('id', id);
    }
    mutateSandbox((prev) => ({
      ...prev,
      accounting: prev.accounting.map((a) => (a.id === id ? { ...a, invoice_status } : a)),
    }));
    await recordAudit('Accounting', 'UPDATE_INVOICE', `${id} -> ${invoice_status}`);
  }

  // License handlers
  async function handleAddLicense(lic: Omit<LicenseRecord, 'id' | 'created_at'>) {
    let row: LicenseRecord = { ...lic, id: `lic-${Date.now()}`, created_at: new Date().toISOString() };
    if (isLivePostgres) {
      const { data } = await supabase.from('licenses').insert(lic).select().single();
      if (data) row = data as LicenseRecord;
    }
    mutateSandbox((prev) => ({ ...prev, licenses: [row, ...prev.licenses] }));
    await recordAudit('Licenses', 'ISSUE_LICENSE', `${lic.license_key} (${lic.holder_name})`);
    notify(`Lisensi ${lic.license_key} diterbitkan.`);
  }

  async function handleLicenseStatus(id: string, status: LicenseRecord['status']) {
    if (isLivePostgres) {
      await supabase.from('licenses').update({ status }).eq('id', id);
    }
    mutateSandbox((prev) => ({
      ...prev,
      licenses: prev.licenses.map((l) => (l.id === id ? { ...l, status } : l)),
    }));
    await recordAudit('Licenses', 'UPDATE_STATUS', `${id} -> ${status}`);
  }

  // HRD & Payroll handlers
  async function handleAddEmployee(emp: Omit<HREmployee, 'id'>) {
    let row: HREmployee = { ...emp, id: `emp-${Date.now()}` };
    if (isLivePostgres) {
      const { data } = await supabase.from('hr_employees').insert(emp).select().single();
      if (data) row = data as HREmployee;
    }
    mutateSandbox((prev) => ({ ...prev, employees: [...prev.employees, row] }));
    await recordAudit('HRD', 'ADD_EMPLOYEE', emp.full_name);
    notify(`Pegawai ${emp.full_name} ditambahkan.`);
  }

  async function handleRunPayroll(periodLabel: string) {
    const active = snapshot.employees.filter((e) => e.status === 'Active');
    const gross = active.reduce((s, e) => s + e.base_salary_idr + e.allowance_idr, 0);
    const ded = active.reduce((s, e) => s + e.bpjs_pph_idr, 0);
    const net = gross - ded;

    const runPayload = {
      period_label: periodLabel,
      total_employees: active.length,
      gross_total_idr: gross,
      deduction_total_idr: ded,
      net_total_idr: net,
      status: 'Disbursed' as const,
      processed_by: profile?.display_name ?? 'Enterprise Finance Lead',
    };

    let runRow = { ...runPayload, id: `pr-${Date.now()}`, created_at: new Date().toISOString() };
    if (isLivePostgres) {
      const { data } = await supabase.from('hr_payroll_runs').insert(runPayload).select().single();
      if (data) runRow = data;
    }

    mutateSandbox((prev) => ({ ...prev, payrollRuns: [runRow, ...prev.payrollRuns] }));

    await handleAddTx({
      tx_date: new Date().toISOString().slice(0, 10),
      ref_no: `PAY-${Date.now().toString().slice(-6)}`,
      tx_type: 'Payroll',
      category: 'Gaji & Tunjangan Tim',
      description: `Payroll ${periodLabel} (${active.length} pegawai aktif)`,
      amount_idr: net,
      tax_ppn_idr: 0,
      invoice_status: 'Paid',
      account_name: 'Bank BCA Payroll',
    });

    await recordAudit('HRD & Payroll', 'RUN_PAYROLL', `${periodLabel} (${active.length} SDM)`);
  }

  // CMS handlers
  async function handleAddMenu(menu: Omit<CMSMenu, 'id'>) {
    let row: CMSMenu = { ...menu, id: `menu-${Date.now()}` };
    if (isLivePostgres) {
      const { data } = await supabase.from('cms_menus').insert(menu).select().single();
      if (data) row = data as CMSMenu;
    }
    mutateSandbox((prev) => {
      const menus = [...prev.menus, row];
      setCmsMenus(menus);
      return { ...prev, menus };
    });
    await recordAudit('CMS', 'ADD_MENU', `${menu.label} -> ${menu.path}`);
    notify(`Menu "${menu.label}" ditambahkan.`);
  }

  async function handleToggleMenu(id: string, is_active: boolean) {
    if (isLivePostgres) {
      await supabase.from('cms_menus').update({ is_active }).eq('id', id);
    }
    mutateSandbox((prev) => {
      const menus = prev.menus.map((m) => (m.id === id ? { ...m, is_active } : m));
      setCmsMenus(menus);
      return { ...prev, menus };
    });
    await recordAudit('CMS', 'TOGGLE_MENU', `${id} -> ${is_active}`);
  }

  async function handleToggleFeature(id: string, enabled: boolean) {
    if (isLivePostgres) {
      await supabase.from('cms_features').update({ enabled }).eq('id', id);
    }
    mutateSandbox((prev) => {
      const features = prev.features.map((f) => (f.id === id ? { ...f, enabled } : f));
      setCmsFeatures(features);
      return { ...prev, features };
    });
    await recordAudit('CMS', 'TOGGLE_FEATURE', `${id} -> ${enabled}`);
  }

  async function handlePublishRelease(rel: Omit<SoftwareRelease, 'id' | 'released_at'>) {
    let row: SoftwareRelease = {
      ...rel,
      id: `rel-${Date.now()}`,
      released_at: new Date().toISOString(),
    };
    if (isLivePostgres) {
      const { data } = await supabase.from('software_releases').insert(rel).select().single();
      if (data) row = data as SoftwareRelease;
    }
    mutateSandbox((prev) => {
      const releases = [row, ...prev.releases];
      setReleases(releases);
      return { ...prev, releases };
    });
    await recordAudit('CMS Releases', 'PUBLISH_OTA', `${rel.version} (${rel.channel})`);
    notify(`Rilis ${rel.version} berhasil dipublikasikan.`);
  }

  async function handleAddCurriculumOp(mod: DynamicCurriculumModule) {
    await addDynamicModule(mod, user?.id ?? null);
    await recordAudit('Kurikulum', 'ADD_OPERATION', `${mod.label} (${mod.fase})`);
    notify(`Operasi "${mod.label}" aktif di modul Belajar & Latihan.`);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {/* Top Enterprise Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-400/25 bg-gradient-to-r from-slate-900/90 via-cyan-950/35 to-slate-900/90 p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-cyan-400/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-cyan-200">
              Enterprise Management System
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isLivePostgres
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'bg-amber-500/20 text-amber-200'
              }`}
            >
              {isLivePostgres
                ? '🟢 Live Supabase Postgres (RLS Terverifikasi)'
                : '🟡 Mode Preview Enterprise (Simulasi Lokal Aman — DB RLS Terproteksi)'}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-white">
            Jarimatika 3D · Command Center
          </h1>
          <p className="mt-0.5 text-xs text-slate-300">
            9 Modul Terpadu: Pengguna &amp; Peran APK, CRM, ERP, Accounting (PPN 11%), License Management, HRD &amp; Payroll, CMS Menu/Fitur/OTA, &amp; Kurikulum 3D.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isLivePostgres && (
            <button
              type="button"
              onClick={() => {
                const fresh = resetSandboxSnapshot();
                setSnapshot(fresh);
                notify('Data simulasi Enterprise dikembalikan ke kondisi awal.');
              }}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              🔄 Reset Simulasi
            </button>
          )}
          <span className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200">
            🌐 Aplikasi Web Terpisah (Non-APK)
          </span>
        </div>
      </div>

      {statusMsg && (
        <div className="mb-4 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-200">
          ✅ {statusMsg}
        </div>
      )}

      {/* Main Enterprise Layout */}
      <div className="grid gap-6 lg:grid-cols-[245px_1fr]">
        {/* Sidebar */}
        <aside className="glass h-fit rounded-2xl p-3">
          <nav className="flex gap-1.5 overflow-x-auto lg:flex-col">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold whitespace-nowrap transition ${
                  tab === item.id
                    ? 'bg-cyan-500 text-slate-950 shadow-soft'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Active Module Workspace */}
        <main className="min-w-0">
          {tab === 'overview' && (
            <AdminOverview
              snapshot={snapshot}
              dynamicModules={dynamicModules}
              onNavigate={setTab}
            />
          )}
          {tab === 'users' && (
            <AdminUsers users={snapshot.users} onUpdateUser={handleUpdateUser} />
          )}
          {tab === 'crm' && (
            <AdminCRM
              accounts={snapshot.crm}
              onAdd={handleAddCRM}
              onStageChange={handleCRMStage}
              onDelete={handleDeleteCRM}
            />
          )}
          {tab === 'erp' && (
            <AdminERP
              operations={snapshot.erp}
              onAdd={handleAddERP}
              onStatusChange={handleERPStatus}
              onDelete={handleDeleteERP}
            />
          )}
          {tab === 'accounting' && (
            <AdminAccounting
              transactions={snapshot.accounting}
              onAdd={handleAddTx}
              onInvoiceStatus={handleInvoiceStatus}
            />
          )}
          {tab === 'licenses' && (
            <AdminLicenses
              licenses={snapshot.licenses}
              onAdd={handleAddLicense}
              onStatusChange={handleLicenseStatus}
            />
          )}
          {tab === 'hrd' && (
            <AdminHRD
              employees={snapshot.employees}
              payrollRuns={snapshot.payrollRuns}
              onAddEmployee={handleAddEmployee}
              onRunPayroll={handleRunPayroll}
            />
          )}
          {tab === 'cms' && (
            <AdminCMS
              menus={snapshot.menus}
              features={snapshot.features}
              releases={snapshot.releases}
              onAddMenu={handleAddMenu}
              onToggleMenu={handleToggleMenu}
              onToggleFeature={handleToggleFeature}
              onPublishRelease={handlePublishRelease}
            />
          )}
          {tab === 'operations' && (
            <AdminCurriculumOps
              dynamicModules={dynamicModules}
              onAddModule={handleAddCurriculumOp}
            />
          )}
        </main>
      </div>
    </div>
  );
}
