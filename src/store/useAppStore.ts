import { create } from 'zustand';
import type { Operation } from '../lib/jarimatika';
import type { CloudAIConfig, VoiceMode, VoicePace } from '../lib/agents/types';
import {
  fetchCurriculumModules,
  installCurriculumModule,
  loadLocalModules,
  type DynamicCurriculumModule,
} from '../lib/agents/curriculumUpdaterAgent';
import {
  BASE_JARIMATIKA_KNOWLEDGE,
  deleteKnowledgeEntry,
  fetchKnowledgeEntries,
  loadLocalCustomKnowledge,
  mergeKnowledgeEntries,
  setKnowledgeReleaseStatus,
  toggleKnowledgeEntryActive,
  upsertKnowledgeEntry,
  type KnowledgeEntry,
  type KnowledgeReleaseStatus,
} from '../lib/agents/knowledgeBase';
import {
  DEFAULT_CMS_FEATURES,
  DEFAULT_CMS_MENUS,
  DEFAULT_RELEASES,
  fetchPublicCMSConfig,
  type CMSFeatureFlag,
  type CMSMenu,
  type SoftwareRelease,
} from '../lib/cmsConfig';
import type { UserRole } from '../lib/rbac';

interface AppState {
  levelId: string;
  opId: Operation;
  voiceMode: VoiceMode;
  voicePace: VoicePace;
  autoGuide: boolean;
  cloudConfig: CloudAIConfig;
  dynamicModules: DynamicCurriculumModule[];
  knowledgeBase: KnowledgeEntry[];
  adminKnowledgeBase: KnowledgeEntry[];
  previewRole: UserRole;
  cmsMenus: CMSMenu[];
  cmsFeatures: CMSFeatureFlag[];
  releases: SoftwareRelease[];
  setLevel: (id: string) => void;
  setOp: (op: Operation) => void;
  setVoiceMode: (mode: VoiceMode) => void;
  setVoicePace: (pace: VoicePace) => void;
  setAutoGuide: (val: boolean) => void;
  setCloudConfig: (cfg: Partial<CloudAIConfig>) => void;
  setPreviewRole: (role: UserRole) => void;
  setCmsMenus: (menus: CMSMenu[]) => void;
  setCmsFeatures: (features: CMSFeatureFlag[]) => void;
  setReleases: (releases: SoftwareRelease[]) => void;
  syncDynamicModules: () => Promise<void>;
  syncKnowledgeBase: (includeInactive?: boolean) => Promise<void>;
  saveKnowledgeEntry: (
    entry: Omit<KnowledgeEntry, 'id' | 'updated_at'>,
    userId?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleKnowledgeActive: (
    slug: string,
    isActive: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  releaseKnowledgeEntry: (
    slug: string,
    releaseStatus: KnowledgeReleaseStatus,
    isActive: boolean,
    promotedModuleSlug?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  removeKnowledgeEntry: (slug: string) => Promise<{ ok: boolean; error?: string }>;
  syncCmsConfig: () => Promise<void>;
  addDynamicModule: (mod: DynamicCurriculumModule, userId?: string | null) => Promise<void>;
}

const initialModules = loadLocalModules();
const initialKB = mergeKnowledgeEntries(loadLocalCustomKnowledge(), initialModules, false);
const initialAdminKB = mergeKnowledgeEntries(loadLocalCustomKnowledge(), initialModules, true);

export const useAppStore = create<AppState>((set, get) => ({
  levelId: 'sd',
  opId: 'multiplication',
  voiceMode: 'auto',
  voicePace: 'calm',
  autoGuide: true,
  cloudConfig: {
    provider: 'supabase-edge',
    model: 'jarimatika-supabase-cloud',
    ttsVoice: 'auto',
    apiKey: '',
  },
  dynamicModules: initialModules,
  knowledgeBase: initialKB.length > 0 ? initialKB : BASE_JARIMATIKA_KNOWLEDGE,
  adminKnowledgeBase: initialAdminKB,
  previewRole: 'student',
  cmsMenus: DEFAULT_CMS_MENUS,
  cmsFeatures: DEFAULT_CMS_FEATURES,
  releases: DEFAULT_RELEASES,
  setLevel: (id) => set({ levelId: id }),
  setOp: (op) => set({ opId: op }),
  setVoiceMode: (voiceMode) => set({ voiceMode }),
  setVoicePace: (voicePace) => set({ voicePace }),
  setAutoGuide: (autoGuide) => set({ autoGuide }),
  setCloudConfig: (cfg) =>
    set((state) => ({ cloudConfig: { ...state.cloudConfig, ...cfg } })),
  setPreviewRole: (previewRole) => set({ previewRole }),
  setCmsMenus: (cmsMenus) => set({ cmsMenus }),
  setCmsFeatures: (cmsFeatures) => set({ cmsFeatures }),
  setReleases: (releases) => set({ releases }),
  syncDynamicModules: async () => {
    const mods = await fetchCurriculumModules();
    const [publicKb, adminKb] = await Promise.all([
      fetchKnowledgeEntries(false, mods),
      fetchKnowledgeEntries(true, mods),
    ]);
    set({ dynamicModules: mods, knowledgeBase: publicKb, adminKnowledgeBase: adminKb });
  },
  syncKnowledgeBase: async (includeInactive = false) => {
    const mods = get().dynamicModules;
    if (includeInactive) {
      const [publicKb, adminKb] = await Promise.all([
        fetchKnowledgeEntries(false, mods),
        fetchKnowledgeEntries(true, mods),
      ]);
      set({ knowledgeBase: publicKb, adminKnowledgeBase: adminKb });
    } else {
      const kb = await fetchKnowledgeEntries(false, mods);
      set({ knowledgeBase: kb });
    }
  },
  saveKnowledgeEntry: async (entry, userId) => {
    const res = await upsertKnowledgeEntry(entry, userId);
    const mods = get().dynamicModules;
    const [publicKb, adminKb] = await Promise.all([
      fetchKnowledgeEntries(false, mods),
      fetchKnowledgeEntries(true, mods),
    ]);
    set({ knowledgeBase: publicKb, adminKnowledgeBase: adminKb });
    return { ok: res.ok, error: res.error };
  },
  toggleKnowledgeActive: async (slug, isActive) => {
    const res = await toggleKnowledgeEntryActive(slug, isActive);
    const mods = get().dynamicModules;
    const [publicKb, adminKb] = await Promise.all([
      fetchKnowledgeEntries(false, mods),
      fetchKnowledgeEntries(true, mods),
    ]);
    set({ knowledgeBase: publicKb, adminKnowledgeBase: adminKb });
    return res;
  },
  releaseKnowledgeEntry: async (slug, releaseStatus, isActive, promotedModuleSlug) => {
    const res = await setKnowledgeReleaseStatus(slug, releaseStatus, isActive, promotedModuleSlug);
    const mods = get().dynamicModules;
    const [publicKb, adminKb] = await Promise.all([
      fetchKnowledgeEntries(false, mods),
      fetchKnowledgeEntries(true, mods),
    ]);
    set({ knowledgeBase: publicKb, adminKnowledgeBase: adminKb });
    return res;
  },
  removeKnowledgeEntry: async (slug) => {
    const res = await deleteKnowledgeEntry(slug);
    const mods = get().dynamicModules;
    const [publicKb, adminKb] = await Promise.all([
      fetchKnowledgeEntries(false, mods),
      fetchKnowledgeEntries(true, mods),
    ]);
    set({ knowledgeBase: publicKb, adminKnowledgeBase: adminKb });
    return res;
  },
  syncCmsConfig: async () => {
    const cfg = await fetchPublicCMSConfig();
    set({ cmsMenus: cfg.menus, cmsFeatures: cfg.features, releases: cfg.releases });
  },
  addDynamicModule: async (mod, userId) => {
    const next = await installCurriculumModule(mod, userId);
    const [publicKb, adminKb] = await Promise.all([
      fetchKnowledgeEntries(false, next),
      fetchKnowledgeEntries(true, next),
    ]);
    set({ dynamicModules: next, knowledgeBase: publicKb, adminKnowledgeBase: adminKb });
  },
}));
