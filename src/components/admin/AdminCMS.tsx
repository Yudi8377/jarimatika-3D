import { useMemo, useState } from 'react';
import type {
  CMSFeatureFlag,
  CMSMenu,
  SoftwareRelease,
  WebsiteInquiry,
  WebsiteSection,
} from '../../lib/enterpriseStore';

interface Props {
  menus: CMSMenu[];
  features: CMSFeatureFlag[];
  releases: SoftwareRelease[];
  websiteSections: WebsiteSection[];
  websiteInquiries: WebsiteInquiry[];
  onAddMenu: (menu: Omit<CMSMenu, 'id'>) => Promise<void>;
  onToggleMenu: (id: string, isActive: boolean) => Promise<void>;
  onToggleFeature: (id: string, enabled: boolean) => Promise<void>;
  onPublishRelease: (rel: Omit<SoftwareRelease, 'id' | 'released_at'>) => Promise<void>;
  onSaveWebsiteSection: (
    sec: Omit<WebsiteSection, 'id' | 'updated_at'> & { id?: string },
  ) => Promise<void>;
  onDeleteWebsiteSection: (sectionId: string) => Promise<void>;
  onUpdateInquiryStatus: (id: string, status: WebsiteInquiry['status']) => Promise<void>;
  onPreviewMenu?: (path: string) => void;
}

const ALL_ROLES = ['guest', 'student', 'parent', 'general', 'teacher', 'school_admin', 'enterprise_admin'];
const ALL_LEVELS = ['paud', 'sd', 'smp', 'sma', 'umum'];

const GROUP_LABELS: Record<WebsiteSection['section_type'], string> = {
  hero: 'Hero Beranda',
  banner: '3 Kartu Pilar (Banner)',
  spotlight: 'Studio Spotlight',
  gallery_item: 'Galeri Modul 3D',
  audience_card: 'Kartu Ekosistem',
  faq: 'FAQ Website',
  cta_footer: 'Footer & Kontak',
};

export function AdminCMS({
  menus,
  features,
  releases,
  websiteSections,
  websiteInquiries,
  onAddMenu,
  onToggleMenu,
  onToggleFeature,
  onPublishRelease,
  onSaveWebsiteSection,
  onDeleteWebsiteSection,
  onUpdateInquiryStatus,
  onPreviewMenu,
}: Props) {
  const [subTab, setSubTab] = useState<'website' | 'inquiries' | 'menus' | 'features' | 'releases'>('website');
  const [groupFilter, setGroupFilter] = useState<string>('all');

  // Website Section Editor State
  const [editingSec, setEditingSec] = useState<WebsiteSection | null>(null);
  const [secKey, setSecKey] = useState('');
  const [secType, setSecType] = useState<WebsiteSection['section_type']>('faq');
  const [secTitle, setSecTitle] = useState('');
  const [secSubtitle, setSecSubtitle] = useState('');
  const [secBody, setSecBody] = useState('');
  const [secCtaLabel, setSecCtaLabel] = useState('');
  const [secCtaPath, setSecCtaPath] = useState('');
  const [secBadge, setSecBadge] = useState('');
  const [secAccent, setSecAccent] = useState('#009988');
  const [secSort, setSecSort] = useState(10);
  const [secPublished, setSecPublished] = useState(true);
  const [savingSec, setSavingSec] = useState(false);

  // Menu form
  const [label, setLabel] = useState('');
  const [path, setPath] = useState('/learn');
  const [icon, setIcon] = useState('📘');
  const [menuRoles, setMenuRoles] = useState<string[]>([...ALL_ROLES]);
  const [menuLevels, setMenuLevels] = useState<string[]>([...ALL_LEVELS]);

  // Release form
  const [version, setVersion] = useState('v2.5.0');
  const [channel, setChannel] = useState<SoftwareRelease['channel']>('stable');
  const [relTitle, setRelTitle] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [rollout, setRollout] = useState(100);
  const [mandatory, setMandatory] = useState(false);

  const filteredSections = useMemo(
    () =>
      websiteSections.filter((s) => (groupFilter === 'all' ? true : s.section_type === groupFilter)),
    [websiteSections, groupFilter],
  );

  const newInquiriesCount = websiteInquiries.filter((i) => i.status === 'New').length;

  function loadSectionToEditor(sec: WebsiteSection) {
    setEditingSec(sec);
    setSecKey(sec.section_key);
    setSecType(sec.section_type);
    setSecTitle(sec.title);
    setSecSubtitle(sec.subtitle || '');
    setSecBody(sec.body || '');
    setSecCtaLabel(sec.cta_label || '');
    setSecCtaPath(sec.cta_path || '');
    setSecBadge(sec.badge || '');
    setSecAccent(sec.accent_color || '#009988');
    setSecSort(sec.sort_order);
    setSecPublished(sec.is_published);
  }

  function resetSectionEditor() {
    setEditingSec(null);
    setSecKey('');
    setSecType('faq');
    setSecTitle('');
    setSecSubtitle('');
    setSecBody('');
    setSecCtaLabel('');
    setSecCtaPath('');
    setSecBadge('');
    setSecAccent('#009988');
    setSecSort((websiteSections.length + 1) * 10);
    setSecPublished(true);
  }

  async function submitSection(e: React.FormEvent) {
    e.preventDefault();
    if (!secTitle.trim()) return;
    setSavingSec(true);
    try {
      const cleanKey =
        secKey.trim() ||
        `${secType}-${secTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .slice(0, 20)}-${Date.now().toString().slice(-4)}`;
      await onSaveWebsiteSection({
        id: editingSec?.id,
        section_key: cleanKey,
        section_type: secType,
        badge: secBadge.trim(),
        title: secTitle.trim(),
        subtitle: secSubtitle.trim(),
        body: secBody.trim(),
        cta_label: secCtaLabel.trim(),
        cta_path: secCtaPath.trim(),
        accent_color: secAccent || '#009988',
        metadata: editingSec?.metadata ?? {},
        sort_order: Number(secSort) || 10,
        is_published: secPublished,
      });
      resetSectionEditor();
    } finally {
      setSavingSec(false);
    }
  }

  function toggleArr(arr: string[], val: string, set: (v: string[]) => void) {
    set(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  }

  async function submitMenu(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || !path.trim()) return;
    await onAddMenu({
      slug: label.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + Date.now().toString().slice(-3),
      label: label.trim(),
      path: path.startsWith('/') ? path.trim() : `/${path.trim()}`,
      icon: icon.trim() || '📌',
      allowed_roles: menuRoles.length ? menuRoles : ALL_ROLES,
      allowed_levels: menuLevels.length ? menuLevels : ALL_LEVELS,
      sort_order: menus.length + 1,
      is_active: true,
    });
    setLabel('');
  }

  async function submitRelease(e: React.FormEvent) {
    e.preventDefault();
    if (!version.trim() || !relTitle.trim()) return;
    const changelog = relNotes
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    await onPublishRelease({
      version: version.trim(),
      channel,
      title: relTitle.trim(),
      changelog: changelog.length ? changelog : ['Pembaruan stabilitas & peningkatan fitur'],
      rollout_percent: Number(rollout) || 100,
      is_mandatory: mandatory,
      status: 'Published',
    });
    setRelTitle('');
    setRelNotes('');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">
            CMS — Website Umum, Lead Pengunjung, Menu APK &amp; Update OTA
          </h2>
          <p className="text-xs text-slate-400">
            Atur konten beranda Website Publik secara langsung dari Supabase, tangani lead/pertanyaan pengunjung, kelola menu NavBar, Feature Flags, dan rilis versi OTA.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-900/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('website')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              subTab === 'website' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            🌐 Konten Website ({websiteSections.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('inquiries')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              subTab === 'inquiries' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            📩 Lead &amp; Pesan ({websiteInquiries.length}
            {newInquiriesCount > 0 ? ` · ${newInquiriesCount} baru` : ''})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('menus')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              subTab === 'menus' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            🧭 Menu APK
          </button>
          <button
            type="button"
            onClick={() => setSubTab('features')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              subTab === 'features' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            🎛️ Feature Flags
          </button>
          <button
            type="button"
            onClick={() => setSubTab('releases')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              subTab === 'releases' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            🚀 OTA
          </button>
        </div>
      </div>

      {/* 1. WEBSITE PUBLIC CMS */}
      {subTab === 'website' && (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.15fr]">
          <form onSubmit={submitSection} className="glass h-fit space-y-3 rounded-2xl p-5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editingSec ? `✏️ Edit: ${editingSec.section_key}` : '➕ Tambah Konten Website Baru'}
              </h3>
              {editingSec && (
                <button
                  type="button"
                  onClick={resetSectionEditor}
                  className="text-[11px] text-cyan-300 hover:underline"
                >
                  + Buat Baru
                </button>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-slate-400">Kelompok Seksi</label>
                <select
                  value={secType}
                  disabled={Boolean(editingSec)}
                  onChange={(e) => setSecType(e.target.value as WebsiteSection['section_type'])}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white disabled:opacity-60"
                >
                  {Object.entries(GROUP_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Key Unik Seksi</label>
                <input
                  value={secKey}
                  disabled={Boolean(editingSec)}
                  onChange={(e) => setSecKey(e.target.value)}
                  placeholder="otomatis jika dikosongkan"
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 font-mono text-white disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Judul / Pertanyaan FAQ</label>
              <input
                required
                value={secTitle}
                onChange={(e) => setSecTitle(e.target.value)}
                placeholder="Judul konten utama"
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white"
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-slate-400">Subjudul / Email / Tag</label>
                <input
                  value={secSubtitle}
                  onChange={(e) => setSecSubtitle(e.target.value)}
                  placeholder="Opsional"
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Badge / Label Atas</label>
                <input
                  value={secBadge}
                  onChange={(e) => setSecBadge(e.target.value)}
                  placeholder="cth. Kurikulum Merdeka"
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Isi Narasi / Jawaban FAQ</label>
              <textarea
                rows={4}
                value={secBody}
                onChange={(e) => setSecBody(e.target.value)}
                placeholder="Deskripsi atau jawaban lengkap yang tampil di Website Publik"
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white"
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-slate-400">Teks Tombol CTA</label>
                <input
                  value={secCtaLabel}
                  onChange={(e) => setSecCtaLabel(e.target.value)}
                  placeholder="Coba Sekarang"
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">URL / Rute CTA</label>
                <input
                  value={secCtaPath}
                  onChange={(e) => setSecCtaPath(e.target.value)}
                  placeholder="/learn atau #harga"
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Warna Aksen</label>
                <input
                  type="text"
                  value={secAccent}
                  onChange={(e) => setSecAccent(e.target.value)}
                  placeholder="#009988"
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Urutan</label>
                <input
                  type="number"
                  value={secSort}
                  onChange={(e) => setSecSort(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={secPublished}
                  onChange={(e) => setSecPublished(e.target.checked)}
                />
                Terbitkan di Website Umum
              </label>
              <button
                type="submit"
                disabled={savingSec}
                className="rounded-xl bg-cyan-500 px-5 py-2 font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                {savingSec ? 'Menyimpan…' : editingSec ? '💾 Simpan Perubahan' : '➕ Tambah Konten'}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="all">Semua Seksi ({websiteSections.length})</option>
                {Object.entries(GROUP_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-slate-400">
                Klik Edit untuk memperbarui konten langsung di Website Publik
              </span>
            </div>

            <div className="max-h-[580px] space-y-2.5 overflow-y-auto pr-1">
              {filteredSections.map((sec) => (
                <div
                  key={sec.section_key}
                  className={`glass rounded-2xl p-4 text-xs transition ${
                    editingSec?.section_key === sec.section_key
                      ? 'border-cyan-400/60 bg-cyan-500/10'
                      : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                          {GROUP_LABELS[sec.section_type] ?? sec.section_type}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          #{sec.sort_order} · {sec.section_key}
                        </span>
                        {!sec.is_published && (
                          <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] text-rose-200">
                            Draft / Disembunyikan
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1.5 font-bold text-white">{sec.title}</h4>
                      {sec.subtitle && <p className="text-[11px] text-cyan-200/80">{sec.subtitle}</p>}
                      {sec.body && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">{sec.body}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadSectionToEditor(sec)}
                        className="rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-white hover:bg-white/20"
                      >
                        ✏️ Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onSaveWebsiteSection({ ...sec, is_published: !sec.is_published })
                        }
                        className={`rounded-lg px-2.5 py-1 font-semibold ${
                          sec.is_published
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {sec.is_published ? 'Live' : 'Draft'}
                      </button>
                      {!['hero-main', 'footer-contact'].includes(sec.section_key) && (
                        <button
                          type="button"
                          onClick={() => void onDeleteWebsiteSection(sec.id)}
                          className="rounded-lg bg-rose-500/15 px-2 py-1 text-rose-300 hover:bg-rose-500/30"
                          title="Hapus seksi"
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. WEBSITE INQUIRIES / LEADS */}
      {subTab === 'inquiries' && (
        <div className="glass overflow-x-auto rounded-2xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">
                📩 Pesan Pengunjung, Permintaan Demo Sekolah &amp; Newsletter
              </h3>
              <p className="text-xs text-slate-400">
                Setiap formulir yang dikirim dari Website Umum tersimpan otomatis di tabel{' '}
                <code>website_inquiries</code>.
              </p>
            </div>
          </div>

          {websiteInquiries.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Belum ada pesan atau pendaftaran newsletter yang masuk dari Website Umum.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Tanggal</th>
                  <th className="px-3 py-2.5">Tipe</th>
                  <th className="px-3 py-2.5">Pengirim &amp; Email</th>
                  <th className="px-3 py-2.5">Pesan / Kebutuhan</th>
                  <th className="px-3 py-2.5">Status Tindak Lanjut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {websiteInquiries.map((inq) => (
                  <tr key={inq.id} className="hover:bg-white/5">
                    <td className="px-3 py-3 text-[11px] text-slate-400">
                      {new Date(inq.created_at).toLocaleString('id-ID')}
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-200">
                        {inq.inquiry_type}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-bold text-white">{inq.sender_name || 'Newsletter Subscriber'}</div>
                      <div className="text-[11px] text-cyan-300">{inq.sender_email}</div>
                      {inq.organization && (
                        <div className="text-[10px] text-slate-400">{inq.organization}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-200">{inq.message || '—'}</td>
                    <td className="px-3 py-3">
                      <select
                        value={inq.status}
                        onChange={(e) =>
                          void onUpdateInquiryStatus(
                            inq.id,
                            e.target.value as WebsiteInquiry['status'],
                          )
                        }
                        className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1 text-[11px] text-white"
                      >
                        <option value="New">🆕 Baru</option>
                        <option value="Contacted">📞 Sudah Dihubungi</option>
                        <option value="Converted_CRM">✅ Konversi ke CRM / Order</option>
                        <option value="Archived">🗄️ Arsip</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* 3. APP MENUS */}
      {subTab === 'menus' && (
        <div className="space-y-4">
          <form onSubmit={submitMenu} className="glass space-y-3 rounded-2xl p-4">
            <h3 className="text-sm font-bold text-white">+ Tambah Menu Aplikasi Baru</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label Menu (mis. Ujian UTBK)"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <input
                required
                value={path}
                onChange={(e) => setPath(e.target.value)}
                placeholder="Path Rute (/learn, /practice)"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <input
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="Ikon Emoji"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                + Tambah ke NavBar
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Peran diizinkan:</span>
              {ALL_ROLES.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => toggleArr(menuRoles, r, setMenuRoles)}
                  className={`rounded px-2 py-0.5 ${
                    menuRoles.includes(r) ? 'bg-cyan-500/25 text-cyan-200' : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Jenjang diizinkan:</span>
              {ALL_LEVELS.map((l) => (
                <button
                  type="button"
                  key={l}
                  onClick={() => toggleArr(menuLevels, l, setMenuLevels)}
                  className={`rounded px-2 py-0.5 uppercase ${
                    menuLevels.includes(l) ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </form>

          <div className="glass divide-y divide-white/5 rounded-2xl">
            {menus.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <div>
                  <span className="mr-2 text-base">{m.icon}</span>
                  <span className="font-bold text-white">{m.label}</span>
                  <span className="ml-2 font-mono text-slate-400">{m.path}</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {m.allowed_roles.map((r) => (
                      <span key={r} className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onPreviewMenu && (
                    <button
                      type="button"
                      onClick={() => onPreviewMenu(m.path)}
                      className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      👁️ Lihat Tampilan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleMenu(m.id, !m.is_active)}
                    className={`rounded-lg px-3 py-1 font-semibold ${
                      m.is_active
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {m.is_active ? 'Aktif di NavBar' : 'Nonaktif'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. FEATURE FLAGS */}
      {subTab === 'features' && (
        <div className="grid gap-3 md:grid-cols-2">
          {features.map((f) => (
            <div key={f.id} className="glass flex flex-col justify-between rounded-2xl p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                    {f.feature_key}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleFeature(f.id, !f.enabled)}
                    className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${
                      f.enabled
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {f.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <h4 className="mt-2 font-bold text-white">{f.name}</h4>
                <p className="mt-1 text-xs text-slate-400">{f.description}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {f.allowed_roles.map((r) => (
                  <span key={r} className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300">
                    {r}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 5. OTA RELEASES */}
      {subTab === 'releases' && (
        <div className="space-y-4">
          <form onSubmit={submitRelease} className="glass space-y-3 rounded-2xl p-4">
            <h3 className="text-sm font-bold text-white">🚀 Terbitkan Rilis &amp; Update Software Baru</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="Versi (v2.5.0)"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
              />
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as SoftwareRelease['channel'])}
                className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-xs text-white"
              >
                <option value="stable">Stable</option>
                <option value="enterprise">Enterprise</option>
                <option value="beta">Beta</option>
              </select>
              <input
                required
                value={relTitle}
                onChange={(e) => setRelTitle(e.target.value)}
                placeholder="Judul Rilis"
                className="rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white sm:col-span-2"
              />
            </div>
            <textarea
              rows={3}
              value={relNotes}
              onChange={(e) => setRelNotes(e.target.value)}
              placeholder="Catatan rilis / changelog (satu poin per baris)"
              className="w-full rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs text-slate-300">
                <label className="flex items-center gap-2">
                  Rollout:
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={rollout}
                    onChange={(e) => setRollout(Number(e.target.value))}
                    className="w-16 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-white"
                  />
                  %
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={mandatory}
                    onChange={(e) => setMandatory(e.target.checked)}
                  />
                  Update Wajib (Mandatory)
                </label>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                Publikasikan Rilis
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {releases.map((r) => (
              <div key={r.id} className="glass rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-cyan-500/20 px-2.5 py-0.5 font-mono text-xs font-bold text-cyan-200">
                      {r.version}
                    </span>
                    <span className="text-sm font-bold text-white">{r.title}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="rounded bg-white/10 px-2 py-0.5 uppercase text-slate-300">
                      {r.channel}
                    </span>
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                      {r.status} · {r.rollout_percent}%
                    </span>
                  </div>
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-300">
                  {r.changelog.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
