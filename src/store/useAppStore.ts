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
  syncCmsConfig: () => Promise<void>;
  addDynamicModule: (mod: DynamicCurriculumModule, userId?: string | null) => Promise<void>;
}

export const useAppStore = create<AppState>((set) => ({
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
  dynamicModules: loadLocalModules(),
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
    set({ dynamicModules: mods });
  },
  syncCmsConfig: async () => {
    const cfg = await fetchPublicCMSConfig();
    set({ cmsMenus: cfg.menus, cmsFeatures: cfg.features, releases: cfg.releases });
  },
  addDynamicModule: async (mod, userId) => {
    const next = await installCurriculumModule(mod, userId);
    set({ dynamicModules: next });
  },
}));
