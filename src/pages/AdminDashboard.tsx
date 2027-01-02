import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useSession, fetchProfile, type Profile } from '../lib/auth';
import { useAppStore } from '../store/useAppStore';
import {
  generateLicenseKey,
  isSuperAdminRole,
  loadEnterpriseSnapshot,
  loadSandboxSnapshot,
  resetSandboxSnapshot,
  saveSandboxSnapshot,
  type AccountingTransaction,
  type AdminUserAccount,
  type BillingOrder,
  type CMSMenu,
  type CRMAccount,
  type ERPOperation,
  type EnterpriseEscalation,
  type EnterpriseHostSession,
  type EnterpriseProposal,
  type EnterpriseRuntimeSettings,
  type EnterpriseSnapshot,
  type HREmployee,
  type LicenseRecord,
  type PaymentChannel,
  type PricingPlan,
  type SoftwareRelease,
  type WebsiteInquiry,
  type WebsiteSection,
} from '../lib/enterpriseStore';
import {
  deleteWebsiteSection,
  updateWebsiteInquiryStatus,
  upsertWebsiteSection,
} from '../lib/websiteCms';
import { AdminOverview, type AdminTabId } from '../components/admin/AdminOverview';
import { AdminLiveHost, type HostProposalPrefill } from '../components/admin/AdminLiveHost';
import { AdminProposalRAB } from '../components/admin/AdminProposalRAB';
import { AdminUsers } from '../components/admin/AdminUsers';
import { AdminBilling } from '../components/admin/AdminBilling';
import { AdminCRM } from '../components/admin/AdminCRM';
import { AdminERP } from '../components/admin/AdminERP';
import { AdminAccounting } from '../components/admin/AdminAccounting';
import { AdminLicenses } from '../components/admin/AdminLicenses';
import { AdminHRD } from '../components/admin/AdminHRD';
import { AdminCMS } from '../components/admin/AdminCMS';
import { AdminCurriculumOps } from '../components/admin/AdminCurriculumOps';
import { AdminSchoolPanel } from '../components/admin/AdminSchoolPanel';
import { AdminKnowledgeBase, type KnowledgeFilterTab } from '../components/admin/AdminKnowledgeBase';
import { PixarMenuIcon, resolveMenuPixarIcon } from '../components/PixarMenuIcon';
import type { DynamicCurriculumModule } from '../lib/agents/curriculumUpdaterAgent';
import type { KnowledgeEntry } from '../lib/agents/knowledgeBase';
import type { DynamicTemplateKind } from '../lib/jarimatika';

const NAV_ITEMS: Array<{ id: AdminTabId; icon: string; label: string }> = [
  { id: 'overview', icon: '📊', label: 'Overview & Audit' },
  { id: 'live_host', icon: '🎙️', label: 'Live Host AI & Eskalasi' },
  { id: 'proposal_rab', icon: '📄', label: 'Proposal & RAB' },
  { id: 'users', icon: '🛡️', label: 'Pengguna & Peran APK' },
  { id: 'billing', icon: '💳', label: 'Harga, Billing & Rekening' },
  { id: 'crm', icon: '🤝', label: 'CRM & Sekolah' },
  { id: 'school_panel', icon: '🏫', label: 'Panel Sekolah (/school)' },
  { id: 'erp', icon: '⚙️', label: 'ERP & Aset' },
  { id: 'accounting', icon: '💰', label: 'Accounting & PPN' },
  { id: 'licenses', icon: '🔑', label: 'License Mgmt' },
  { id: 'hrd', icon: '👥', label: 'HRD & Payroll' },
  { id: 'cms', icon: '🌐', label: 'CMS Website & OTA' },
  { id: 'operations', icon: '🧮', label: 'Operasi & Kurikulum' },
  { id: 'knowledge', icon: '💎', label: 'Brankas & AI (KB)' },
];

export function AdminDashboard() {
  const { user } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<AdminTabId>('overview');
  const [proposalPrefill, setProposalPrefill] = useState<HostProposalPrefill | null>(null);
  const [knowledgeFilter, setKnowledgeFilter] = useState<KnowledgeFilterTab>('vault_treasure');
  const [snapshot, setSnapshot] = useState<EnterpriseSnapshot>(() => loadSandboxSnapshot());
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const dynamicModules = useAppStore((s) => s.dynamicModules);
  const knowledgeBase = useAppStore((s) => s.adminKnowledgeBase);
  const syncDynamicModules = useAppStore((s) => s.syncDynamicModules);
  const syncKnowledgeBase = useAppStore((s) => s.syncKnowledgeBase);
  const saveKnowledgeEntry = useAppStore((s) => s.saveKnowledgeEntry);
  const toggleKnowledgeActive = useAppStore((s) => s.toggleKnowledgeActive);
  const releaseKnowledgeEntry = useAppStore((s) => s.releaseKnowledgeEntry);
  const removeKnowledgeEntry = useAppStore((s) => s.removeKnowledgeEntry);
  const addDynamicModule = useAppStore((s) => s.addDynamicModule);
  const setCmsMenus = useAppStore((s) => s.setCmsMenus);
  const setCmsFeatures = useAppStore((s) => s.setCmsFeatures);
  const setReleases = useAppStore((s) => s.setReleases);

  useEffect(() => {
    void syncDynamicModules();
  }, [syncDynamicModules]);

  useEffect(() => {
    void syncKnowledgeBase(true);
  }, [user?.id, syncKnowledgeBase]);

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

  async function handleSaveWebsiteSection(
    sec: Omit<WebsiteSection, 'id' | 'updated_at'> & { id?: string },
  ) {
    let saved: WebsiteSection = {
      ...sec,
      id: sec.id || `ws-${Date.now()}`,
      updated_at: new Date().toISOString(),
    };
    if (isLivePostgres) {
      const res = await upsertWebsiteSection(sec);
      if (res) saved = res;
    }
    mutateSandbox((prev) => {
      const exists = prev.websiteSections.some((w) => w.section_key === saved.section_key);
      const nextSections = exists
        ? prev.websiteSections.map((w) => (w.section_key === saved.section_key ? saved : w))
        : [...prev.websiteSections, saved];
      nextSections.sort((a, b) => a.sort_order - b.sort_order);
      return { ...prev, websiteSections: nextSections };
    });
    await recordAudit('Website CMS', 'UPSERT_SECTION', saved.section_key);
    notify(`Konten website "${saved.title}" diperbarui.`);
  }

  async function handleDeleteWebsiteSection(sectionId: string) {
    if (isLivePostgres) {
      await deleteWebsiteSection(sectionId);
    }
    mutateSandbox((prev) => ({
      ...prev,
      websiteSections: prev.websiteSections.filter((w) => w.id !== sectionId),
    }));
    await recordAudit('Website CMS', 'DELETE_SECTION', sectionId);
    notify(`Konten website dihapus.`);
  }

  async function handleUpdateInquiryStatus(id: string, status: WebsiteInquiry['status']) {
    if (isLivePostgres) {
      await updateWebsiteInquiryStatus(id, status);
    }
    mutateSandbox((prev) => ({
      ...prev,
      websiteInquiries: prev.websiteInquiries.map((i) => (i.id === id ? { ...i, status } : i)),
    }));
    await recordAudit('Website Leads', 'UPDATE_INQUIRY_STATUS', `${id} -> ${status}`);
    notify(`Status pesan pengunjung diperbarui ke "${status}".`);
  }

  async function handleAddCurriculumOp(mod: DynamicCurriculumModule) {
    await addDynamicModule(mod, user?.id ?? null);
    await recordAudit('Kurikulum', 'ADD_OPERATION', `${mod.label} (${mod.fase})`);
    notify(`Operasi "${mod.label}" aktif di modul Belajar & Latihan.`);
  }

  // Billing, Pricing & Payment Channels handlers
  async function handleApproveBillingOrder(orderId: string) {
    if (isLivePostgres) {
      const { error } = await supabase.rpc('approve_billing_order', { p_order_id: orderId });
      if (error) {
        notify(`Gagal verifikasi order: ${error.message}`);
        return;
      }
      const refreshed = await loadEnterpriseSnapshot(profile?.role);
      setSnapshot(refreshed);
      notify('Order diverifikasi, lisensi aktif, & jurnal akunting diposting otomatis.');
      return;
    }

    const target = snapshot.billingOrders.find((o) => o.id === orderId);
    if (!target) return;

    const licPlan: LicenseRecord['plan'] =
      target.plan_code === 'school_enterprise' || target.plan_code === 'school_flat'
        ? 'Enterprise'
        : target.account_type === 'school'
          ? 'Sekolah'
          : 'Siswa Pro';
    const grantedSeats = target.plan_code === 'school_flat' ? 160 : target.seats;
    const key = generateLicenseKey(licPlan);
    const nextStatus: BillingOrder['status'] =
      target.receivable_due_idr > 0 ? 'DP Paid' : 'Paid';
    const chan = snapshot.paymentChannels.find((c) => c.channel_code === target.channel_code);
    const today = new Date().toISOString().slice(0, 10);

    const newLic: LicenseRecord = {
      id: `lic-${Date.now()}`,
      license_key: key,
      holder_name: target.organization || target.buyer_name,
      holder_email: target.buyer_email,
      plan: licPlan,
      education_levels:
        target.selected_levels?.length
          ? target.selected_levels
          : target.education_level === 'all'
            ? ['paud', 'sd', 'smp', 'sma', 'umum']
            : [target.education_level],
      max_seats: grantedSeats,
      used_seats: 1,
      status: 'Active',
      expires_at: '2027-12-29',
      entitlements: ['3d_hands', 'ai_companion', 'curriculum_pro'],
      created_at: new Date().toISOString(),
    };

    const revTx: AccountingTransaction = {
      id: `acc-rev-${Date.now()}`,
      tx_date: today,
      ref_no: target.invoice_no,
      tx_type: 'Revenue',
      category: target.account_type === 'school' ? 'B2B Lisensi Sekolah' : 'B2C Personal',
      description: `Aktivasi ${target.plan_code} (${target.seats} kursi) via ${target.channel_code}`,
      amount_idr: target.paid_now_idr,
      tax_ppn_idr: target.ppn_11_idr,
      invoice_status: nextStatus === 'Paid' ? 'Paid' : 'Sent',
      account_name: chan?.settlement_account || 'Bank BCA',
      created_at: new Date().toISOString(),
    };

    const expTx: AccountingTransaction | null =
      target.gateway_fee_idr + target.cogs_ai_reserve_idr > 0
        ? {
            id: `acc-cogs-${Date.now() + 1}`,
            tx_date: today,
            ref_no: `${target.invoice_no}-COGS`,
            tx_type: 'Expense',
            category: 'COGS Cloud AI & MDR Payment',
            description: `Cadangan Cloud AI & Biaya MDR (${target.channel_code})`,
            amount_idr: target.gateway_fee_idr + target.cogs_ai_reserve_idr,
            tax_ppn_idr: 0,
            invoice_status: 'Paid',
            account_name: 'Cadangan Infrastruktur AI & Fee Gateway',
            created_at: new Date().toISOString(),
          }
        : null;

    mutateSandbox((prev) => ({
      ...prev,
      billingOrders: prev.billingOrders.map((o) =>
        o.id === orderId ? { ...o, status: nextStatus, issued_license_key: key } : o,
      ),
      licenses: [newLic, ...prev.licenses],
      accounting: expTx ? [revTx, expTx, ...prev.accounting] : [revTx, ...prev.accounting],
    }));

    await recordAudit('Billing & Accounting', 'APPROVE_ORDER', `${target.invoice_no} -> ${key}`);
    notify(`Invoice ${target.invoice_no} diverifikasi & lisensi ${key} diterbitkan.`);
  }

  async function handleRejectBillingOrder(orderId: string) {
    if (isLivePostgres) {
      await supabase.from('billing_orders').update({ status: 'Rejected' }).eq('id', orderId);
    }
    mutateSandbox((prev) => ({
      ...prev,
      billingOrders: prev.billingOrders.map((o) =>
        o.id === orderId ? { ...o, status: 'Rejected' } : o,
      ),
    }));
    await recordAudit('Billing', 'REJECT_ORDER', orderId);
    notify('Order ditandai ditolak.');
  }

  async function handleSavePaymentChannel(channel: PaymentChannel) {
    if (isLivePostgres) {
      const payload = {
        channel_code: channel.channel_code,
        channel_name: channel.channel_name,
        provider_type: channel.provider_type,
        account_number: channel.account_number,
        account_holder: channel.account_holder,
        contact_hint: channel.contact_hint,
        mdr_percent: channel.mdr_percent,
        fixed_fee_idr: channel.fixed_fee_idr,
        settlement_account: channel.settlement_account,
        instructions: channel.instructions,
        is_active: channel.is_active,
        sort_order: channel.sort_order,
      };
      await supabase.from('payment_channels').upsert(payload, { onConflict: 'channel_code' });
    }
    mutateSandbox((prev) => {
      const exists = prev.paymentChannels.some((c) => c.channel_code === channel.channel_code);
      return {
        ...prev,
        paymentChannels: exists
          ? prev.paymentChannels.map((c) =>
              c.channel_code === channel.channel_code ? channel : c,
            )
          : [...prev.paymentChannels, channel],
      };
    });
    await recordAudit('Billing Channels', 'UPSERT_CHANNEL', channel.channel_code);
    notify(`Channel "${channel.channel_name}" disimpan.`);
  }

  async function handleSavePricingPlan(plan: PricingPlan) {
    if (isLivePostgres) {
      await supabase
        .from('pricing_plans')
        .update({
          monthly_idr: plan.monthly_idr,
          annual_idr: plan.annual_idr,
          per_seat_annual_idr: plan.per_seat_annual_idr,
          cogs_ai_monthly_idr: plan.cogs_ai_monthly_idr,
          is_active: plan.is_active,
        })
        .eq('code', plan.code);
    }
    mutateSandbox((prev) => ({
      ...prev,
      pricingPlans: prev.pricingPlans.map((p) => (p.code === plan.code ? plan : p)),
    }));
    await recordAudit('Pricing Catalog', 'UPDATE_PLAN', plan.code);
    notify(`Harga paket "${plan.name}" diperbarui.`);
  }

  const isValidUuid = (v?: string | null) =>
    Boolean(v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v));

  async function handleSaveHostSession(session: EnterpriseHostSession) {
    let saved = session;
    if (isLivePostgres) {
      const payload = {
        ...(isValidUuid(session.id) ? { id: session.id } : {}),
        client_name: session.client_name,
        client_org: session.client_org,
        client_email: session.client_email,
        client_phone: session.client_phone,
        client_type: session.client_type,
        inquiry_id: isValidUuid(session.inquiry_id) ? session.inquiry_id : null,
        status: session.status,
        recommended_plan_code: session.recommended_plan_code || '',
        messages: session.messages,
        last_agent_summary: session.last_agent_summary,
        updated_at: new Date().toISOString(),
      };
      const { data } = await supabase
        .from('enterprise_host_sessions')
        .upsert(payload)
        .select()
        .single();
      if (data) saved = data as EnterpriseHostSession;
    }
    mutateSandbox((prev) => {
      const exists = prev.hostSessions.some((s) => s.id === saved.id || s.id === session.id);
      return {
        ...prev,
        hostSessions: exists
          ? prev.hostSessions.map((s) => (s.id === saved.id || s.id === session.id ? saved : s))
          : [saved, ...prev.hostSessions],
      };
    });
  }

  async function handleCreateEscalation(
    esc: Omit<EnterpriseEscalation, 'id' | 'created_at'>,
  ): Promise<EnterpriseEscalation> {
    let row: EnterpriseEscalation = {
      ...esc,
      id: `esc-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    if (isLivePostgres) {
      const payload = {
        session_id: isValidUuid(esc.session_id) ? esc.session_id : null,
        inquiry_id: isValidUuid(esc.inquiry_id) ? esc.inquiry_id : null,
        client_name: esc.client_name,
        client_org: esc.client_org,
        client_contact: esc.client_contact,
        category: esc.category,
        client_question: esc.client_question,
        ai_reason: esc.ai_reason,
        ai_draft_reply: esc.ai_draft_reply,
        human_decision: esc.human_decision,
        human_reply: esc.human_reply,
        priority: esc.priority,
        status: esc.status,
        assigned_to: esc.assigned_to,
        resolved_by: esc.resolved_by,
      };
      const { data } = await supabase
        .from('enterprise_escalations')
        .insert(payload)
        .select()
        .single();
      if (data) row = data as EnterpriseEscalation;
    }
    mutateSandbox((prev) => ({ ...prev, escalations: [row, ...prev.escalations] }));
    await recordAudit('HITL Escalation', 'ESCALATE_TO_HUMAN', `${esc.client_org}: ${esc.category}`);
    return row;
  }

  async function handleResolveEscalation(
    id: string,
    patch: {
      status: EnterpriseEscalation['status'];
      human_decision: string;
      human_reply: string;
      resolved_by: string;
    },
  ) {
    const resolvedAt = new Date().toISOString();
    if (isLivePostgres && isValidUuid(id)) {
      await supabase
        .from('enterprise_escalations')
        .update({ ...patch, resolved_at: resolvedAt })
        .eq('id', id);
    }

    const targetEsc = snapshot.escalations.find((e) => e.id === id);
    const linkedSession = targetEsc?.session_id
      ? snapshot.hostSessions.find((s) => s.id === targetEsc.session_id)
      : undefined;

    if (linkedSession) {
      const updatedSession: EnterpriseHostSession = {
        ...linkedSession,
        status: 'human_resolved',
        last_agent_summary: `Keputusan Manusia dikirim oleh ${patch.resolved_by}: ${patch.human_decision}`,
        updated_at: resolvedAt,
        messages: [
          ...linkedSession.messages,
          {
            id: `msg-human-${Date.now()}`,
            role: 'human_admin',
            senderLabel: `Manajemen Manusia (${patch.resolved_by || 'Admin'})`,
            text: patch.human_reply,
            traces: [
              {
                agent: 'Human-in-the-Loop Decision',
                summary: patch.human_decision || 'Disetujui & dikirim resmi ke klien.',
              },
            ],
            timestamp: resolvedAt,
          },
        ],
      };
      await handleSaveHostSession(updatedSession);
    }

    mutateSandbox((prev) => ({
      ...prev,
      escalations: prev.escalations.map((e) =>
        e.id === id ? { ...e, ...patch, resolved_at: resolvedAt } : e,
      ),
    }));
    await recordAudit('HITL Escalation', 'HUMAN_DECISION_SENT', `${id} -> ${patch.human_decision}`);
    notify('Keputusan manusia disimpan & dikirim ke riwayat sesi klien.');
  }

  async function handleSaveProposal(
    proposal: Omit<EnterpriseProposal, 'id' | 'created_at' | 'updated_at'> & { id?: string },
  ) {
    const now = new Date().toISOString();
    let saved: EnterpriseProposal = {
      ...proposal,
      id: proposal.id || `prop-${Date.now()}`,
      created_at: now,
      updated_at: now,
    };
    if (isLivePostgres) {
      const payload = {
        ...(isValidUuid(proposal.id) ? { id: proposal.id } : {}),
        proposal_no: proposal.proposal_no,
        title: proposal.title,
        client_name: proposal.client_name,
        client_org: proposal.client_org,
        client_email: proposal.client_email,
        client_phone: proposal.client_phone,
        client_npsn: proposal.client_npsn,
        client_city: proposal.client_city,
        account_type: proposal.account_type,
        plan_code: proposal.plan_code,
        selected_levels: proposal.selected_levels,
        student_seats: proposal.student_seats,
        teacher_seats: proposal.teacher_seats,
        duration_years: proposal.duration_years,
        payment_scheme: proposal.payment_scheme,
        include_ppn: proposal.include_ppn,
        discount_percent: proposal.discount_percent,
        rab_items: proposal.rab_items,
        dpp_idr: proposal.dpp_idr,
        ppn_11_idr: proposal.ppn_11_idr,
        total_idr: proposal.total_idr,
        estimated_cost_idr: proposal.estimated_cost_idr,
        net_margin_idr: proposal.net_margin_idr,
        notes: proposal.notes,
        status: proposal.status,
        requires_human_approval: proposal.requires_human_approval,
        valid_until: proposal.valid_until,
        created_by: user?.id ?? null,
        updated_at: now,
      };
      const { data } = await supabase
        .from('enterprise_proposals')
        .upsert(payload, { onConflict: 'proposal_no' })
        .select()
        .single();
      if (data) saved = data as EnterpriseProposal;
    }

    mutateSandbox((prev) => {
      const exists = prev.proposals.some(
        (p) => p.id === saved.id || p.proposal_no === saved.proposal_no,
      );
      return {
        ...prev,
        proposals: exists
          ? prev.proposals.map((p) =>
              p.id === saved.id || p.proposal_no === saved.proposal_no ? saved : p,
            )
          : [saved, ...prev.proposals],
      };
    });
    await recordAudit('Proposal & RAB', 'UPSERT_PROPOSAL', `${saved.proposal_no} (${saved.client_org})`);
    notify(`Proposal "${saved.proposal_no}" berhasil disimpan.`);
  }

  async function handleUpdateProposalStatus(id: string, status: EnterpriseProposal['status']) {
    if (isLivePostgres && isValidUuid(id)) {
      await supabase
        .from('enterprise_proposals')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id);
    }
    mutateSandbox((prev) => ({
      ...prev,
      proposals: prev.proposals.map((p) => (p.id === id ? { ...p, status } : p)),
    }));
    await recordAudit('Proposal & RAB', 'UPDATE_STATUS', `${id} -> ${status}`);
  }

  async function handlePushProposalToCRM(p: EnterpriseProposal) {
    await handleAddCRM({
      name: p.client_org,
      account_type: p.account_type === 'school' ? 'B2B_School' : 'B2C',
      stage: 'Negosiasi',
      education_level: (p.selected_levels[0] as CRMAccount['education_level']) || 'sd',
      seats: p.student_seats + p.teacher_seats,
      arr_idr: p.dpp_idr,
      contact_name: p.client_name,
      contact_email: p.client_email,
      phone: p.client_phone,
      notes: `Dari Proposal ${p.proposal_no} (berlaku s.d. ${p.valid_until})`,
    });
    setTab('crm');
  }

  async function handleCreateApprovalEscalationFromProposal(p: EnterpriseProposal, reason: string) {
    await handleCreateEscalation({
      session_id: null,
      inquiry_id: null,
      client_name: p.client_name,
      client_org: p.client_org,
      client_contact: [p.client_email, p.client_phone].filter(Boolean).join(' · '),
      category: p.discount_percent > 10 ? 'custom_pricing' : 'payment_terms',
      client_question: `Approval Proposal ${p.proposal_no} (${p.student_seats + p.teacher_seats} kursi, diskon ${p.discount_percent}%, skema ${p.payment_scheme}, total Rp ${p.total_idr.toLocaleString('id-ID')})`,
      ai_reason: reason,
      ai_draft_reply: `Persetujuan Proposal ${p.proposal_no} untuk ${p.client_org}: Disetujui / Direvisi oleh Manajemen.`,
      human_decision: '',
      human_reply: '',
      priority: 'high',
      status: 'pending_human',
      assigned_to: 'Direktur / Finance Lead',
      resolved_by: '',
    });
    notify('Tiket persetujuan proposal dikirim ke Antrean Keputusan Manusia (Live Host -> HITL).');
  }

  async function handleSaveRuntimeSettings(next: EnterpriseRuntimeSettings) {
    if (isLivePostgres) {
      await supabase.from('enterprise_runtime_config').upsert(
        {
          config_key: 'live_host_settings',
          config_value: next,
          updated_by: user?.id ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'config_key' },
      );
    }
    mutateSandbox((prev) => ({
      ...prev,
      runtimeSettings: next,
    }));
    await recordAudit('Live Host Settings', 'UPDATE_RUNTIME_CONFIG', next.webhook_provider);
    notify('Pengaturan Live Host AI, Webhook & Playbook berhasil disimpan.');
  }

  async function handleConvertProposalToOrder(proposalId: string, channelCode = 'BCA_TRANSFER') {
    if (isLivePostgres && isValidUuid(proposalId)) {
      const { data, error } = await supabase.rpc('convert_proposal_to_billing_order', {
        p_proposal_id: proposalId,
        p_channel_code: channelCode,
        p_auto_activate: true,
      });
      if (error) {
        notify(`Gagal konversi proposal: ${error.message}`);
        return;
      }
      const refreshed = await loadEnterpriseSnapshot(profile?.role);
      setSnapshot(refreshed);
      await recordAudit(
        'Proposal -> Billing',
        'CONVERT_PROPOSAL_TO_ORDER',
        `${data?.invoice_no || proposalId} -> ${data?.license_key || 'OK'}`,
      );
      notify(
        `Proposal berhasil dikonversi! Invoice ${data?.invoice_no || ''} terbit & Lisensi ${data?.license_key || ''} aktif.`,
      );
      return;
    }

    const prop = snapshot.proposals.find((p) => p.id === proposalId);
    if (!prop) return;
    const orderId = `ord-prop-${Date.now()}`;
    const invoiceNo = `INV-PROP-${Date.now().toString().slice(-6)}`;
    const licKey = generateLicenseKey(prop.account_type === 'school' ? 'Sekolah' : 'Siswa Pro');
    const isSplit =
      prop.payment_scheme === 'school_dp50' || prop.payment_scheme === 'bos_2_termin';
    const paidNow = isSplit ? Math.round(prop.total_idr * 0.5) : prop.total_idr;
    const dueLater = prop.total_idr - paidNow;
    const today = new Date().toISOString().slice(0, 10);

    const newOrder: BillingOrder = {
      id: orderId,
      invoice_no: invoiceNo,
      account_type: prop.account_type,
      education_level: prop.selected_levels[0] || 'sd',
      selected_levels: prop.selected_levels,
      plan_code: prop.plan_code,
      billing_cycle: prop.account_type === 'school' ? (isSplit ? 'school_dp50' : 'school_full') : 'annual',
      seats: prop.student_seats + prop.teacher_seats,
      buyer_name: prop.client_name,
      buyer_email: prop.client_email || 'finance@sekolah.sch.id',
      organization: prop.client_org,
      dpp_idr: prop.dpp_idr,
      ppn_11_idr: prop.ppn_11_idr,
      total_billed_idr: prop.total_idr,
      paid_now_idr: paidNow,
      receivable_due_idr: dueLater,
      gateway_fee_idr: 0,
      cogs_ai_reserve_idr: Math.round(prop.estimated_cost_idr * 0.4),
      sales_commission_idr: Math.round(prop.dpp_idr * 0.1),
      net_margin_idr: prop.net_margin_idr,
      channel_code: channelCode,
      payment_ref: `SIM-${prop.proposal_no}`,
      status: isSplit ? 'DP Paid' : 'Paid',
      issued_license_key: licKey,
      created_at: new Date().toISOString(),
    };

    const newLic: LicenseRecord = {
      id: `lic-prop-${Date.now()}`,
      license_key: licKey,
      holder_name: prop.client_org,
      holder_email: prop.client_email || 'admin@sekolah.sch.id',
      plan: prop.account_type === 'school' ? 'Sekolah' : 'Siswa Pro',
      education_levels: prop.selected_levels as LicenseRecord['education_levels'],
      max_seats: prop.student_seats + prop.teacher_seats,
      used_seats: 1,
      status: 'Active',
      expires_at: new Date(Date.now() + 365 * prop.duration_years * 86400_000)
        .toISOString()
        .slice(0, 10),
      entitlements: ['3d_hands', 'ai_companion', 'curriculum_pro', 'school_sim'],
      created_at: new Date().toISOString(),
    };

    const revTx: AccountingTransaction = {
      id: `acc-prop-${Date.now()}`,
      tx_date: today,
      ref_no: invoiceNo,
      tx_type: 'Revenue',
      category: prop.account_type === 'school' ? 'B2B Lisensi Sekolah' : 'B2C Personal',
      description: `Konversi Proposal ${prop.proposal_no} — ${prop.client_org}`,
      amount_idr: paidNow,
      tax_ppn_idr: prop.ppn_11_idr,
      invoice_status: isSplit ? 'Sent' : 'Paid',
      account_name: 'Bank BCA',
      created_at: new Date().toISOString(),
    };

    mutateSandbox((prev) => ({
      ...prev,
      billingOrders: [newOrder, ...prev.billingOrders],
      licenses: [newLic, ...prev.licenses],
      accounting: [revTx, ...prev.accounting],
      proposals: prev.proposals.map((p) =>
        p.id === proposalId ? { ...p, status: 'Converted', converted_order_id: orderId } : p,
      ),
    }));
    await recordAudit('Proposal -> Billing', 'CONVERT_PROPOSAL_SANDBOX', `${invoiceNo} -> ${licKey}`);
    notify(`Proposal ${prop.proposal_no} dikonversi ke Billing (${invoiceNo}) & Lisensi ${licKey}!`);
  }

  const pendingEscalationCount = snapshot.escalations.filter(
    (e) => e.status === 'pending_human' || e.status === 'in_review',
  ).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {/* Top Enterprise Header */}
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-400/25 bg-gradient-to-r from-slate-900/90 via-cyan-950/35 to-slate-900/90 p-5">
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
            14 Modul Terpadu: Live Host Multi-Agen AI &amp; HITL, Proposal &amp; RAB BOS, Pengguna &amp; Peran APK, Harga/Billing/Rekening, CRM, Panel Sekolah (/school), ERP, Accounting (PPN 11%), License Management, HRD &amp; Payroll, CMS Website/OTA, Kurikulum 3D, &amp; Brankas AI.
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
        <div className="no-print mb-4 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-200">
          ✅ {statusMsg}
        </div>
      )}

      {/* Main Enterprise Layout */}
      <div className="grid gap-6 lg:grid-cols-[245px_1fr] print:block">
        {/* Sidebar */}
        <aside className="no-print glass h-fit rounded-2xl p-3">
          <nav className="flex gap-1.5 overflow-x-auto lg:flex-col">
            {NAV_ITEMS.map((item) => {
              const badgeCount =
                item.id === 'knowledge'
                  ? knowledgeBase.filter((k) => k.release_status === 'vault_treasure').length
                  : item.id === 'live_host'
                    ? pendingEscalationCount
                    : item.id === 'proposal_rab'
                      ? snapshot.proposals.length
                      : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold whitespace-nowrap transition ${
                    tab === item.id
                      ? 'bg-cyan-500 text-slate-950 shadow-soft'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <PixarMenuIcon name={resolveMenuPixarIcon(item.id)} size={22} />
                    <span>{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        tab === item.id
                          ? 'bg-slate-950/20 text-slate-950'
                          : item.id === 'live_host'
                            ? 'bg-amber-400/30 text-amber-200'
                            : 'bg-amber-400/20 text-amber-200'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Module Workspace */}
        <main className="min-w-0">
          {tab === 'overview' && (
            <AdminOverview
              snapshot={snapshot}
              dynamicModules={dynamicModules}
              knowledgeBase={knowledgeBase}
              onNavigate={setTab}
              onOpenKnowledge={(filter) => {
                setKnowledgeFilter(filter);
                setTab('knowledge');
              }}
            />
          )}
          {tab === 'live_host' && (
            <AdminLiveHost
              sessions={snapshot.hostSessions}
              escalations={snapshot.escalations}
              inquiries={snapshot.websiteInquiries}
              pricingPlans={snapshot.pricingPlans}
              paymentChannels={snapshot.paymentChannels}
              websiteSections={snapshot.websiteSections}
              dynamicModules={dynamicModules}
              knowledgeBase={knowledgeBase}
              users={snapshot.users}
              licenses={snapshot.licenses}
              crmAccounts={snapshot.crm}
              runtimeSettings={snapshot.runtimeSettings}
              isLivePostgres={isLivePostgres}
              adminEmail={user?.email ?? 'enterprise-admin@jarimatika3d.id'}
              onSaveSession={handleSaveHostSession}
              onCreateEscalation={handleCreateEscalation}
              onResolveEscalation={handleResolveEscalation}
              onSaveRuntimeSettings={handleSaveRuntimeSettings}
              onAddCRMFromPlaybook={handleAddCRM}
              onCreateProposalFromHost={(prefill) => {
                setProposalPrefill(prefill);
                setTab('proposal_rab');
              }}
              onNotify={notify}
            />
          )}
          {tab === 'proposal_rab' && (
            <AdminProposalRAB
              proposals={snapshot.proposals}
              plans={snapshot.pricingPlans}
              channels={snapshot.paymentChannels}
              crmAccounts={snapshot.crm}
              inquiries={snapshot.websiteInquiries}
              prefill={proposalPrefill}
              onClearPrefill={() => setProposalPrefill(null)}
              onSaveProposal={handleSaveProposal}
              onUpdateProposalStatus={handleUpdateProposalStatus}
              onPushToCRM={handlePushProposalToCRM}
              onConvertProposalToOrder={handleConvertProposalToOrder}
              onCreateApprovalEscalation={handleCreateApprovalEscalationFromProposal}
              onNotify={notify}
            />
          )}
          {tab === 'users' && (
            <AdminUsers
              users={snapshot.users}
              analytics={snapshot.userAnalytics}
              onUpdateUser={handleUpdateUser}
            />
          )}
          {tab === 'billing' && (
            <AdminBilling
              orders={snapshot.billingOrders}
              channels={snapshot.paymentChannels}
              plans={snapshot.pricingPlans}
              isLivePostgres={isLivePostgres}
              onApproveOrder={handleApproveBillingOrder}
              onRejectOrder={handleRejectBillingOrder}
              onSaveChannel={handleSavePaymentChannel}
              onSavePlan={handleSavePricingPlan}
            />
          )}
          {tab === 'crm' && (
            <AdminCRM
              accounts={snapshot.crm}
              onAdd={handleAddCRM}
              onStageChange={handleCRMStage}
              onDelete={handleDeleteCRM}
            />
          )}
          {tab === 'school_panel' && (
            <AdminSchoolPanel
              licenses={snapshot.licenses}
              users={snapshot.users}
              isLivePostgres={isLivePostgres}
              onAudit={recordAudit}
              onUpdateUser={(id, patch) => handleUpdateUser(id, patch)}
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
              websiteSections={snapshot.websiteSections}
              websiteInquiries={snapshot.websiteInquiries}
              onAddMenu={handleAddMenu}
              onToggleMenu={handleToggleMenu}
              onToggleFeature={handleToggleFeature}
              onPublishRelease={handlePublishRelease}
              onSaveWebsiteSection={handleSaveWebsiteSection}
              onDeleteWebsiteSection={handleDeleteWebsiteSection}
              onUpdateInquiryStatus={handleUpdateInquiryStatus}
              onPreviewMenu={(menuPath) => {
                if (menuPath === '/school') setTab('school_panel');
                else if (menuPath === '/learn' || menuPath === '/practice') setTab('operations');
                else if (menuPath === '/profile') setTab('users');
                else setTab('overview');
              }}
            />
          )}
          {tab === 'operations' && (
            <AdminCurriculumOps
              dynamicModules={dynamicModules}
              onAddModule={handleAddCurriculumOp}
            />
          )}
          {tab === 'knowledge' && (
            <AdminKnowledgeBase
              entries={knowledgeBase}
              initialFilter={knowledgeFilter}
              onRefresh={() => syncKnowledgeBase(true)}
              isLivePostgres={isLivePostgres}
              onSave={async (entry) => {
                const res = await saveKnowledgeEntry(entry, user?.id);
                await recordAudit('AI Knowledge Base', 'UPSERT_KNOWLEDGE', entry.slug);
                return res;
              }}
              onToggleActive={async (slug, isActive) => {
                const res = await toggleKnowledgeActive(slug, isActive);
                await recordAudit('AI Knowledge Base', isActive ? 'ACTIVATE' : 'DEACTIVATE', slug);
                notify(`Status materi "${slug}" diperbarui.`);
                return res;
              }}
              onReleaseEntry={async (slug, releaseStatus, isActive, promotedSlug) => {
                const res = await releaseKnowledgeEntry(slug, releaseStatus, isActive, promotedSlug);
                await recordAudit('AI Vault Release', releaseStatus.toUpperCase(), slug);
                notify(`Status rilis "${slug}" -> ${releaseStatus}.`);
                return res;
              }}
              onPromoteToModule={async (entry: KnowledgeEntry) => {
                const tpl: DynamicTemplateKind = entry.suggested_template ?? 'mixed_expression';
                const symbolMap: Record<DynamicTemplateKind, string> = {
                  mixed_expression: '±×÷',
                  jarimatika_advanced: '×²',
                  binary_finger: '01₂',
                  divisibility_mental: '∛|÷',
                  radian_deg: 'π rad',
                  limit_poly: 'lim',
                  factorial_perm: 'n!',
                  arith_seq: 'Un',
                  percent_discount: '% OFF',
                };
                const modSlug = `ai_vault_${entry.slug.replace(/[^a-z0-9_]/gi, '_').slice(0, 26)}`;
                const mod: DynamicCurriculumModule = {
                  slug: modSlug,
                  levelIds: entry.level_ids.length > 0 ? entry.level_ids : ['sd', 'smp', 'umum'],
                  fase: entry.difficulty_tier === 'dasar' ? 'Fase C' : 'Fase D–F',
                  element: entry.formula_notation ? `Brankas Pakar (${entry.formula_notation.slice(0, 24)})` : 'Brankas Pakar AI',
                  label: entry.title.slice(0, 36),
                  symbol: symbolMap[tpl] || '✨',
                  hint: entry.answer_summary.slice(0, 120),
                  templateKind: tpl,
                };
                await addDynamicModule(mod, user?.id ?? null);
                await releaseKnowledgeEntry(entry.slug, 'published', true, modSlug);
                await recordAudit('Kurikulum & Vault', 'PROMOTE_VAULT_TO_MODULE', `${entry.slug} -> ${modSlug}`);
                notify(`Modul 3D "${mod.label}" dirilis ke Belajar & Latihan + AI Publik!`);
              }}
              onDelete={async (slug) => {
                const res = await removeKnowledgeEntry(slug);
                await recordAudit('AI Knowledge Base', 'DELETE_KNOWLEDGE', slug);
                notify(`Materi kustom "${slug}" dihapus.`);
                return res;
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
