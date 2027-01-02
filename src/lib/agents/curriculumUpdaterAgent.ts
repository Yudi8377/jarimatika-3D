import { supabase } from '../supabaseClient';
import type { DynamicTemplateKind } from '../jarimatika';
import type { OperationDef } from '../levels';

export interface DynamicCurriculumModule {
  slug: string;
  levelIds: string[];
  fase: string;
  element: string;
  label: string;
  symbol: string;
  hint: string;
  templateKind: DynamicTemplateKind;
  createdAt?: string;
}

const STORAGE_KEY = 'jarimatika_dynamic_curriculum_v1';

export const RECOMMENDED_CURRICULUM_UPDATES: DynamicCurriculumModule[] = [
  {
    slug: 'ai_radian_deg',
    levelIds: ['sma', 'umum'],
    fase: 'Fase E',
    element: 'Trigonometri & Sudut',
    label: 'Sudut Radian ↔ Derajat',
    symbol: 'π rad',
    hint: 'Konversi π/n radian ke derajat menggunakan patokan π = 180°.',
    templateKind: 'radian_deg',
  },
  {
    slug: 'ai_limit_poly',
    levelIds: ['sma', 'umum'],
    fase: 'Fase F',
    element: 'Kalkulus',
    label: 'Kalkulus: Limit Fungsi',
    symbol: 'lim',
    hint: 'Hitung nilai limit aljabar lim x→c (kx + 3) secara bertahap dengan jari.',
    templateKind: 'limit_poly',
  },
  {
    slug: 'ai_factorial_perm',
    levelIds: ['sma', 'umum'],
    fase: 'Fase F',
    element: 'Peluang & Kombinatorika',
    label: 'Faktorial & Peluang (n!)',
    symbol: 'n!',
    hint: 'Hitung nilai faktorial n! untuk menentukan banyaknya susunan.',
    templateKind: 'factorial_perm',
  },
  {
    slug: 'ai_arith_seq',
    levelIds: ['smp', 'sma'],
    fase: 'Fase D–E',
    element: 'Aljabar & Pola',
    label: 'Barisan Aritmatika (Un)',
    symbol: 'Un',
    hint: 'Cari suku ke-n dengan suku awal a di kiri dan beda b di kanan.',
    templateKind: 'arith_seq',
  },
  {
    slug: 'ai_percent_discount',
    levelIds: ['sd', 'smp', 'umum'],
    fase: 'Fase C–D',
    element: 'Bilangan Terapan',
    label: 'Diskon & Aritmatika Sosial',
    symbol: '% OFF',
    hint: 'Hitung harga setelah diskon puluhan persen secara cepat.',
    templateKind: 'percent_discount',
  },
  {
    slug: 'ai_mixed_kabataku',
    levelIds: ['sd', 'smp', 'sma', 'umum'],
    fase: 'Fase C–F',
    element: 'Operasi Campuran KABATAKU',
    label: 'Operasi Bertingkat KABATAKU & Pecahan',
    symbol: '±×÷',
    hint: 'Prioritas Kurung → Pangkat/Akar → Kali/Bagi → Tambah/Kurang termasuk bilangan negatif & pecahan.',
    templateKind: 'mixed_expression',
  },
  {
    slug: 'ai_jarimatika_adv',
    levelIds: ['smp', 'sma', 'umum'],
    fase: 'Fase D–F',
    element: 'Jarimatika Lanjut',
    label: 'Jarimatika 21–100, Nikhilam & Kuadrat',
    symbol: '×²',
    hint: 'Perkalian cepat kelas 21–30, 91–100, Nikhilam basis 100, & kuadrat kilat berakhiran 5.',
    templateKind: 'jarimatika_advanced',
  },
  {
    slug: 'ai_binary_finger',
    levelIds: ['smp', 'sma', 'umum'],
    fase: 'Fase D–F',
    element: 'Sistem Bilangan Jari',
    label: 'Jari Biner (0–1023) & Basis-12',
    symbol: '01₂',
    hint: 'Setiap 1 dari 10 jari mewakili bit 2⁰..2⁹ (1..512) untuk bilangan biner hingga 1.023.',
    templateKind: 'binary_finger',
  },
  {
    slug: 'ai_divisibility_mental',
    levelIds: ['smp', 'sma', 'umum'],
    fase: 'Fase D–F',
    element: 'Teori Bilangan & Mental',
    label: 'Faktor ×25/125, Keterbagian & Akar Kubik',
    symbol: '∛|÷',
    hint: 'Trik faktor ×25/125, uji keterbagian prima 7/13/19, digital root, & akar pangkat tiga ∛.',
    templateKind: 'divisibility_mental',
  },
];

export function moduleToOperationDef(mod: DynamicCurriculumModule): OperationDef {
  return {
    id: mod.slug,
    label: mod.label,
    symbol: mod.symbol,
    fase: mod.fase,
    category: 'AI Update',
    hint: mod.hint,
    range: { a: [1, 9], b: [1, 9] },
    templateKind: mod.templateKind,
    addedByAgent: true,
  };
}

export function loadLocalModules(): DynamicCurriculumModule[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalModules(mods: DynamicCurriculumModule[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mods));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchCurriculumModules(): Promise<DynamicCurriculumModule[]> {
  const local = loadLocalModules();
  try {
    const { data, error } = await supabase
      .from('curriculum_modules')
      .select('*')
      .order('created_at', { ascending: true });
    if (error || !data) return local;

    const remote: DynamicCurriculumModule[] = data.map((row: Record<string, unknown>) => ({
      slug: String(row.slug),
      levelIds: Array.isArray(row.level_ids) ? (row.level_ids as string[]) : ['sma', 'umum'],
      fase: String(row.fase || 'Fase F'),
      element: String(row.element || 'Kurikulum Terbaru'),
      label: String(row.label || 'Modul Baru'),
      symbol: String(row.symbol || '✨'),
      hint: String(row.hint || ''),
      templateKind: (row.template_kind as DynamicTemplateKind) || 'limit_poly',
      createdAt: String(row.created_at || ''),
    }));

    const mergedMap = new Map<string, DynamicCurriculumModule>();
    for (const m of [...local, ...remote]) {
      mergedMap.set(m.slug, m);
    }
    const merged = Array.from(mergedMap.values());
    saveLocalModules(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function installCurriculumModule(
  mod: DynamicCurriculumModule,
  userId?: string | null,
): Promise<DynamicCurriculumModule[]> {
  const existing = loadLocalModules();
  const next = existing.some((m) => m.slug === mod.slug) ? existing : [...existing, mod];
  saveLocalModules(next);

  if (userId) {
    try {
      await supabase.from('curriculum_modules').upsert(
        {
          slug: mod.slug,
          level_ids: mod.levelIds,
          fase: mod.fase,
          element: mod.element,
          label: mod.label,
          symbol: mod.symbol,
          hint: mod.hint,
          template_kind: mod.templateKind,
          created_by: userId,
        },
        { onConflict: 'slug' },
      );
    } catch {
      // keep local copy if offline or unauthorized
    }
  }

  return next;
}

/**
 * Multi-Agent AI Curriculum Synthesizer:
 * Interprets a free-text request from the educator/learner and builds a ready-to-use
 * Kurikulum Merdeka 3D operation module backed by our finger-math templates.
 */
export const ADMIN_PROMOTABLE_TEMPLATES: Array<{
  id: DynamicTemplateKind;
  label: string;
  defaultSymbol: string;
  defaultFase: string;
  defaultElement: string;
}> = [
  { id: 'mixed_expression', label: 'Operasi Bilangan Bertingkat KABATAKU & Pecahan', defaultSymbol: '±×÷', defaultFase: 'Fase C–F', defaultElement: 'Bilangan & Operasi Campuran' },
  { id: 'jarimatika_advanced', label: 'Jarimatika Lanjut (21–100, Nikhilam, Kuadrat)', defaultSymbol: '×²', defaultFase: 'Fase D–F', defaultElement: 'Aritmatika Cepat' },
  { id: 'binary_finger', label: 'Sistem Bilangan Jari (Biner 0–1023, Ternari, Basis-12)', defaultSymbol: '01₂', defaultFase: 'Fase D–F', defaultElement: 'Logika & Sistem Bilangan' },
  { id: 'divisibility_mental', label: 'Trik Faktor ×25/125, Keterbagian Prima & Akar Kubik', defaultSymbol: '∛|÷', defaultFase: 'Fase D–F', defaultElement: 'Teori Bilangan & Mental' },
  { id: 'radian_deg', label: 'Konversi Derajat ↔ Radian (Fase E–F)', defaultSymbol: 'π rad', defaultFase: 'Fase E', defaultElement: 'Trigonometri & Sudut' },
  { id: 'limit_poly', label: 'Limit Fungsi Aljabar (Fase F)', defaultSymbol: 'lim', defaultFase: 'Fase F', defaultElement: 'Kalkulus' },
  { id: 'factorial_perm', label: 'Faktorial & Kombinatorika (Fase F)', defaultSymbol: 'n!', defaultFase: 'Fase F', defaultElement: 'Peluang & Kombinatorika' },
  { id: 'arith_seq', label: 'Barisan Aritmatika Suku ke-n (Fase D–E)', defaultSymbol: 'Un', defaultFase: 'Fase D–E', defaultElement: 'Aljabar & Pola' },
  { id: 'percent_discount', label: 'Diskon & Aritmatika Sosial (Fase C–D)', defaultSymbol: '% OFF', defaultFase: 'Fase C–D', defaultElement: 'Bilangan Terapan' },
];

export function synthesizeModuleFromPrompt(
  promptText: string,
  targetLevelId: string,
): { module: DynamicCurriculumModule; explanation: string } {
  const q = promptText.toLowerCase();

  let matched: DynamicCurriculumModule;
  if (q.includes('radian') || q.includes('sudut') || q.includes('trigon')) {
    matched = RECOMMENDED_CURRICULUM_UPDATES[0];
  } else if (q.includes('limit') || q.includes('kalkulus')) {
    matched = RECOMMENDED_CURRICULUM_UPDATES[1];
  } else if (q.includes('faktorial') || q.includes('peluang') || q.includes('permutasi') || q.includes('kombin')) {
    matched = RECOMMENDED_CURRICULUM_UPDATES[2];
  } else if (q.includes('barisan') || q.includes('deret') || q.includes('aritmatika') || q.includes('pola')) {
    matched = RECOMMENDED_CURRICULUM_UPDATES[3];
  } else if (q.includes('diskon') || q.includes('persen') || q.includes('belanja') || q.includes('untung')) {
    matched = RECOMMENDED_CURRICULUM_UPDATES[4];
  } else if (q.includes('biner') || q.includes('binary') || q.includes('ternari') || q.includes('basis 12')) {
    matched = {
      slug: `ai_binary_${Date.now().toString(36)}`,
      levelIds: Array.from(new Set([targetLevelId, 'smp', 'sma', 'umum'])),
      fase: 'Fase D–F',
      element: 'Sistem Bilangan Jari',
      label: promptText.trim().slice(0, 32) || 'Jari Biner (0–1023)',
      symbol: '01₂',
      hint: 'Representasi bilangan 0–1023 pada 10 jari dengan bobot 2⁰..2⁹.',
      templateKind: 'binary_finger',
    };
  } else if (q.includes('kabataku') || q.includes('campuran') || q.includes('bertingkat') || q.includes('pecahan')) {
    matched = {
      slug: `ai_mixed_${Date.now().toString(36)}`,
      levelIds: Array.from(new Set([targetLevelId, 'sd', 'smp', 'umum'])),
      fase: 'Fase C–D',
      element: 'Operasi Bertingkat',
      label: promptText.trim().slice(0, 32) || 'Operasi Bertingkat KABATAKU',
      symbol: '±×÷',
      hint: 'Urutan prioritas KABATAKU termasuk pecahan dan bilangan negatif.',
      templateKind: 'mixed_expression',
    };
  } else {
    // Generic custom module anchored to the selected level
    const cleanTitle = promptText.trim().slice(0, 28) || 'Modul Kurikulum AI';
    const slug = `ai_custom_${Date.now().toString(36)}`;
    const isHigher = targetLevelId === 'sma' || targetLevelId === 'umum';
    matched = {
      slug,
      levelIds: Array.from(new Set([targetLevelId, 'umum'])),
      fase: targetLevelId === 'sd' ? 'Fase C' : targetLevelId === 'smp' ? 'Fase D' : 'Fase F',
      element: 'Pembaruan Kurikulum AI',
      label: cleanTitle,
      symbol: '✨',
      hint: `Modul adaptif hasil Agen Pembaruan Kurikulum untuk topik "${cleanTitle}".`,
      templateKind: isHigher ? 'mixed_expression' : 'percent_discount',
    };
  }

  const moduleWithLevel: DynamicCurriculumModule = {
    ...matched,
    levelIds: matched.levelIds.includes(targetLevelId)
      ? matched.levelIds
      : [...matched.levelIds, targetLevelId],
  };

  return {
    module: moduleWithLevel,
    explanation: `Agen Pembaruan Kurikulum telah menyiapkan modul "${moduleWithLevel.label}" (${moduleWithLevel.fase} · ${moduleWithLevel.element}) dan menambahkannya langsung ke menu operasi.`,
  };
}
