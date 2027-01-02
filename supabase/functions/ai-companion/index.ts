// Supabase Edge Function: ai-companion
// Multi-Agent Cloud Tutor (Kak Nara & Kak Raka) for Jarimatika 3D.
// Works 100% autonomously on Supabase WITHOUT requiring any external key,
// supports Treasure Vault private reasoning + autonomous DB knowledge capture,
// and optionally supports Gemini, Groq, OpenRouter, or custom OpenAI-compatible endpoints.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type ProviderKind =
  | 'supabase-edge'
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'openai-compatible';

interface ChatRequest {
  mode: 'chat' | 'tts' | 'capabilities' | 'public_live_host' | 'test_webhook';
  question?: string;
  text?: string;
  speaker?: 'nara' | 'raka';
  pace?: 'slow' | 'calm' | 'normal';
  provider?: ProviderKind;
  endpointUrl?: string;
  apiKey?: string;
  model?: string;
  ttsVoice?: string;
  sessionId?: string;
  leadName?: string;
  leadOrg?: string;
  leadEmail?: string;
  leadPhone?: string;
  leadType?: 'school' | 'yayasan' | 'bimbel' | 'personal' | 'partner';
  answerPreview?: string;
  requiresHuman?: boolean;
  escalationCategory?: string;
  escalationPriority?: 'normal' | 'high' | 'urgent';
  escalationReason?: string;
  aiDraftReply?: string;
  recommendedPlanCode?: string;
  webhookUrl?: string;
  testMessage?: string;
  context?: {
    levelId?: string;
    levelName?: string;
    operation?: string;
    templateKind?: string;
    problem?: { a: number; b: number; variant?: string };
    stepIndex?: number;
    totalSteps?: number;
    stepText?: string;
    result?: number;
    answerDisplay?: string;
    knowledgeDigest?: string;
  };
}

interface EdgeKnowledgeRow {
  slug: string;
  title: string;
  category: string;
  level_ids: string[];
  operation_id?: string | null;
  keywords: string[];
  answer_summary: string;
  why_explanation: string;
  step_by_step_guide: string;
  requested_by?: string | null;
  source: string;
  priority: number;
  is_active?: boolean;
  release_status?: string;
  formula_notation?: string | null;
  sample_question?: string | null;
  suggested_template?: string | null;
  request_count?: number | null;
  module_requested?: boolean | null;
}

interface VaultCaptureReturn {
  slug: string;
  title: string;
  isNew?: boolean;
  isOutOfModule: boolean;
  releaseStatus: string;
  moduleRequested?: boolean;
  suggestedTemplate?: string;
  formulaNotation?: string;
  requestCount?: number;
}

async function fetchLiveKnowledgeRows(): Promise<EdgeKnowledgeRow[]> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !key) return [];
  try {
    const res = await fetch(
      `${url}/rest/v1/ai_knowledge_entries?select=slug,title,category,level_ids,operation_id,keywords,answer_summary,why_explanation,step_by_step_guide,requested_by,source,priority,is_active,release_status,formula_notation,sample_question,suggested_template,request_count,module_requested&order=priority.desc,updated_at.desc`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(2500),
      },
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as EdgeKnowledgeRow[]) : [];
  } catch {
    return [];
  }
}

async function captureAutonomousInSupabase(payload: {
  question: string;
  matchedSlug?: string | null;
  title: string;
  summary: string;
  whyExplanation: string;
  stepGuide: string;
  formulaNotation?: string;
  suggestedTemplate?: string;
  keywords?: string[];
  levelId?: string;
}): Promise<VaultCaptureReturn | null> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/capture_autonomous_knowledge`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
        body: JSON.stringify({
          p_slug: payload.matchedSlug || `auto-${Date.now().toString(36)}`,
          p_existing_vault_slug: payload.matchedSlug || null,
          p_title: payload.title,
          p_category: 'vault_advanced',
          p_level_ids: [payload.levelId || 'umum'],
          p_operation_id: payload.suggestedTemplate || 'mixed_expression',
          p_keywords: payload.keywords || [],
          p_answer_summary: payload.summary,
          p_why_explanation: payload.whyExplanation,
          p_step_by_step_guide: payload.stepGuide,
          p_question: payload.question,
          p_suggested_template: payload.suggestedTemplate || 'mixed_expression',
          p_formula_notation: payload.formulaNotation || '',
          p_module_requested: false,
          p_difficulty_tier: 'mahir',
          p_source_reference: 'Otonom AI Edge Function',
        }),
      signal: AbortSignal.timeout(2200),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      slug: String(data?.slug || payload.matchedSlug || 'autonomous-captured'),
      title: payload.title,
      isNew: Boolean(data?.created),
      isOutOfModule: true,
      releaseStatus: String(data?.release_status || 'vault_treasure'),
      moduleRequested: Boolean(data?.module_requested),
      requestCount: typeof data?.request_count === 'number' ? data.request_count : undefined,
      suggestedTemplate: payload.suggestedTemplate || 'mixed_expression',
      formulaNotation: payload.formulaNotation,
    };
  } catch {
    return null;
  }
}

const EDGE_STOPWORDS = new Set([
  'apa', 'apakah', 'bagaimana', 'kenapa', 'mengapa', 'jelaskan', 'tolong',
  'kak', 'nara', 'raka', 'trik', 'cara', 'metode', 'aturan', 'dasar',
  'konsep', 'jari', 'tangan', 'kiri', 'kanan', 'materi', 'soal', 'hitung',
  'angka', 'bilangan', 'untuk', 'dengan', 'yang', 'dari', 'atau', 'dan',
]);

function matchEdgeKnowledge(
  question: string,
  rows: EdgeKnowledgeRow[],
  opId = '',
  levelId = '',
): EdgeKnowledgeRow | null {
  const q = question.toLowerCase().trim();
  if (!q || rows.length === 0) return null;
  const words = q
    .replace(/[^a-z0-9\s+\-°√∛²ⁿ]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !EDGE_STOPWORDS.has(w));
  let best: { row: EdgeKnowledgeRow; score: number } | null = null;
  for (const r of rows) {
    let textScore = 0;
    for (const kw of r.keywords || []) {
      const k = kw.toLowerCase().trim();
      if (!k) continue;
      const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const boundaryHit =
        k.includes(' ') || /[^a-z0-9]/.test(k)
          ? q.includes(k)
          : new RegExp(`(?:^|\\s)${escaped}(?:$|\\s|[?.!,])`).test(q);
      if (boundaryHit) textScore += k.includes(' ') ? 36 : 24;
      else {
        for (const w of words) {
          if (w.length >= 4 && k.includes(w)) textScore += 8;
        }
      }
    }
    const titleLower = r.title.toLowerCase();
    for (const w of words) {
      if (w.length >= 4 && titleLower.includes(w)) textScore += 12;
    }
    if (r.requested_by && q.includes(r.requested_by.toLowerCase())) textScore += 40;
    if (textScore >= 24) {
      let totalScore = textScore;
      if (opId && r.operation_id === opId) totalScore += 8;
      if (levelId && Array.isArray(r.level_ids) && r.level_ids.includes(levelId)) totalScore += 4;
      if (r.source === 'admin_update') {
        totalScore += 24 + Math.min(36, Math.max(0, Math.round((r.priority - 100) / 2)));
      }
      if (!best || totalScore > best.score) best = { row: r, score: totalScore };
    }
  }
  return best && best.score >= 24 ? best.row : null;
}

function formatEdgeKnowledgeDigest(rows: EdgeKnowledgeRow[], clientDigest?: string): string {
  const published = rows.filter(
    (r) => (r.is_active ?? true) && (!r.release_status || r.release_status === 'published'),
  );
  const vault = rows.filter((r) => r.release_status && r.release_status !== 'published');
  const lines: string[] = [];
  if (published.length > 0) {
    const custom = published.filter((r) => r.source === 'admin_update');
    const base = published.filter((r) => r.source !== 'admin_update');
    if (custom.length > 0) {
      lines.push('=== UPDATE KHUSUS ADMIN (TERPUBLIKASI) ===');
      for (const r of custom.slice(0, 12)) {
        lines.push(`- [${r.title}]${r.requested_by ? ` (${r.requested_by})` : ''}: ${r.answer_summary}`);
      }
    }
    lines.push('=== MODUL KURIKULUM TERPUBLIKASI ===');
    for (const r of base.slice(0, 20)) {
      lines.push(`- [${r.title}]: ${r.answer_summary}`);
    }
  } else if (clientDigest) {
    lines.push(clientDigest);
  }
  if (vault.length > 0) {
    lines.push('=== BRANKAS PAKAR INTERNAL (GUNAKAN HANYA JIKA SISWA BERTANYA DILUAR MODUL, JANGAN BUKA DI KATALOG) ===');
    for (const r of vault.slice(0, 28)) {
      lines.push(`- [${r.title}] (${r.formula_notation || ''}): ${r.answer_summary}`);
    }
  }
  return lines.join('\n');
}

function pickStudioClip(operation = '', speaker: 'nara' | 'raka' = 'raka', levelId = 'sd'): string {
  if (speaker === 'nara') {
    if (levelId === 'paud') return '/audio/nara-level-paud.mp3';
    if (levelId === 'sd') return '/audio/nara-level-sd.mp3';
    if (levelId === 'smp' || levelId === 'sma') return '/audio/nara-level-smp-sma.mp3';
    return '/audio/nara-level-umum.mp3';
  }
  switch (operation) {
    case 'multiplication':
    case 'division':
      return '/audio/raka-method-mult6-10.mp3';
    case 'multiplication_11_15':
    case 'multiplication_16_20':
      return '/audio/raka-method-mult11-20.mp3';
    case 'trig_finger':
    case 'ai_radian_deg':
      return '/audio/raka-method-trig.mp3';
    case 'calculus_derivative':
    case 'calculus_integral':
    case 'ai_limit_poly':
      return '/audio/raka-method-calculus.mp3';
    case 'integers':
    case 'power_root':
    case 'linear_algebra':
    case 'angle_geometry':
    case 'exponent_log':
    case 'ai_arith_seq':
    case 'ai_factorial_perm':
      return '/audio/raka-method-smp.mp3';
    case 'kpk_fpb':
    case 'fraction_percent':
    case 'angle_classify':
    case 'ai_percent_discount':
      return '/audio/raka-method-sd-lanjutan.mp3';
    default:
      return '/audio/raka-method-satuan.mp3';
  }
}

// ---------------------------------------------------------------------------
// Exact Rational Multi-Step KABATAKU Evaluator inside Edge Function
// ---------------------------------------------------------------------------

function edgeGcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

interface EdgeExact {
  num: number;
  den: number;
  approx: number;
  exact: boolean;
}

function edgeRat(num: number, den = 1): EdgeExact {
  if (den === 0) throw new Error('div0');
  if (!Number.isInteger(num) || !Number.isInteger(den)) {
    const a = Number((num / den).toFixed(8));
    return { num: a, den: 1, approx: a, exact: false };
  }
  const s = den < 0 ? -1 : 1;
  const g = edgeGcd(num, den);
  const rn = (num * s) / g;
  const rd = Math.abs(den) / g;
  return { num: rn, den: rd, approx: rn / rd, exact: true };
}

function edgeFmt(v: number): string {
  const r = Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) : Number(v.toFixed(6));
  const safe = Object.is(r, -0) ? 0 : r;
  return Number.isInteger(safe) ? String(safe) : String(safe).replace('.', ',');
}

function edgeFmtExact(v: EdgeExact): string {
  if (v.exact && v.den !== 1) {
    const dec = Number(v.approx.toFixed(6));
    if (Math.abs(v.approx - dec) < 1e-9 && String(dec).length <= 8) return edgeFmt(dec);
    return `${v.num}/${v.den}`;
  }
  return edgeFmt(v.approx);
}

type EToken =
  | { type: 'num'; val: EdgeExact }
  | { type: 'op'; op: '+' | '-' | '*' | '/' | '^' }
  | { type: 'unary'; kind: '-' | '+' | 'sqrt' | 'cbrt' }
  | { type: 'pct' }
  | { type: 'lp' }
  | { type: 'rp' };

function evaluateEdgeKabataku(question: string): {
  exprDisplay: string;
  value: EdgeExact;
  traces: string[];
  opCount: number;
} | null {
  const lower = question.toLowerCase().trim();
  const hasCue =
    /\b(berapa|berapakah|hasil|hasilnya|hitung|hitunglah|jawab|jawaban|tentukan|selesaikan|nilai)\b/.test(lower) ||
    lower.includes('=');
  if (
    (/\b(?:kenapa|mengapa|bagaimana|apa\s+itu|jelaskan|filosofi|aturan|rumus)\b/.test(lower) || !hasCue) &&
    /\b(?:1-9|1-10|1-100|6-10|11-15|16-20|21-25|26-30|31-50|51-100|91-95|96-100)\b/.test(question) &&
    !/[+*/×÷^()=]/.test(question)
  ) {
    return null;
  }

  let s = question
    .replace(/[−–—]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/(\d+)\s*:\s*(\d+)/g, '$1 / $2')
    .replace(/(\d+)\s*x\s*(\d+)/gi, '$1 * $2')
    .replace(/(\d+|\))\s*x\s*(\(|-?\d+|√|∛)/gi, '$1 * $2')
    .replace(/%\s*(?:dari|kali)\s*/gi, '% * ')
    .replace(/\b(?:minus|negatif|min)\s+(\d+)/gi, '-$1')
    .replace(/\b(?:ditambah|tambah|plus)\b/gi, ' + ')
    .replace(/\b(?:dikurangi|dikurang|kurang)\b/gi, ' - ')
    .replace(/\b(?:dikali|kali)\b/gi, ' * ')
    .replace(/\b(?:dibagi|bagi)\b/gi, ' / ')
    .replace(/\bper\b/gi, '/')
    .replace(/\bpangkat\b/gi, '^')
    .replace(/\bpersen\b/gi, '%')
    .replace(/(\d+),(\d+)/g, '$1.$2')
    .replace(/\b(?:berapa|berapakah|hasil|hasilnya|dari|nilai|hitung|hitunglah|tentukan|selesaikan|jawab|jawaban|sama dengan|adalah)\b/gi, ' ')
    .replace(/[?!=]/g, ' ')
    .replace(/\b(\d+)\s+(\d+)\s*\/\s*(\d+)\b/g, '($1+$2/$3)');

  const match = s.match(/(?:[+\-()]|√|∛|\d)[\d\s.+\-*/^()%√∛]+/);
  if (!match) return null;
  const cleaned = match[0].replace(/\s+/g, ' ').trim();
  if (!/[+\-*/^√∛]/.test(cleaned)) return null;

  const tokens: EToken[] = [];
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (ch === ' ') { i++; continue; }
    if (ch === '(') { tokens.push({ type: 'lp' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'rp' }); i++; continue; }
    if (ch === '√') { tokens.push({ type: 'unary', kind: 'sqrt' }); i++; continue; }
    if (ch === '∛') { tokens.push({ type: 'unary', kind: 'cbrt' }); i++; continue; }
    if (ch === '%') { tokens.push({ type: 'pct' }); i++; continue; }

    const prev = tokens[tokens.length - 1];
    const expects = !prev || prev.type === 'op' || prev.type === 'unary' || prev.type === 'lp';
    const frac = cleaned.slice(i).match(/^(\d+)\/(\d+)(?!\s*\/)/);
    if (frac && expects) {
      const n = parseInt(frac[1], 10);
      const d = parseInt(frac[2], 10);
      if (d === 0) return null;
      tokens.push({ type: 'num', val: edgeRat(n, d) });
      i += frac[0].length;
      continue;
    }
    const numM = cleaned.slice(i).match(/^\d+(?:\.\d+)?/);
    if (numM) {
      if (numM[0].includes('.')) {
        const [a, b] = numM[0].split('.');
        tokens.push({ type: 'num', val: edgeRat(parseInt(a + b, 10), Math.pow(10, b.length)) });
      } else {
        tokens.push({ type: 'num', val: edgeRat(parseInt(numM[0], 10), 1) });
      }
      i += numM[0].length;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      if ((ch === '+' || ch === '-') && expects) {
        tokens.push({ type: 'unary', kind: ch });
      } else {
        tokens.push({ type: 'op', op: ch });
      }
      i++;
      continue;
    }
    return null;
  }

  let pos = 0;
  let opCount = 0;
  const traces: string[] = [];
  const peek = () => tokens[pos];
  const eat = () => tokens[pos++];

  function pExpr(): EdgeExact {
    let l = pMul();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.op === '+' || t.op === '-')) {
        eat(); opCount++;
        const r = pMul();
        const res = l.exact && r.exact
          ? edgeRat(t.op === '+' ? l.num * r.den + r.num * l.den : l.num * r.den - r.num * l.den, l.den * r.den)
          : edgeRat(t.op === '+' ? l.approx + r.approx : l.approx - r.approx, 1);
        traces.push(`${edgeFmtExact(l)} ${t.op === '+' ? 'ditambah' : 'dikurangi'} ${edgeFmtExact(r)} = ${edgeFmtExact(res)}`);
        l = res;
      } else break;
    }
    return l;
  }

  function pMul(): EdgeExact {
    let l = pUnary();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.op === '*' || t.op === '/')) {
        eat(); opCount++;
        const r = pUnary();
        if (t.op === '/' && r.approx === 0) throw new Error('div0');
        const res = l.exact && r.exact
          ? edgeRat(t.op === '*' ? l.num * r.num : l.num * r.den, t.op === '*' ? l.den * r.den : l.den * r.num)
          : edgeRat(t.op === '*' ? l.approx * r.approx : l.approx / r.approx, 1);
        traces.push(`Prioritaskan ${t.op === '*' ? 'perkalian' : 'pembagian'}: ${edgeFmtExact(l)} ${t.op === '*' ? '×' : '÷'} ${edgeFmtExact(r)} = ${edgeFmtExact(res)}`);
        l = res;
      } else break;
    }
    return l;
  }

  function pUnary(): EdgeExact {
    const t = peek();
    if (t?.type === 'unary') {
      eat();
      const v = pUnary();
      if (t.kind === '+') return v;
      if (t.kind === '-') return v.exact ? edgeRat(-v.num, v.den) : edgeRat(-v.approx, 1);
      if (t.kind === 'sqrt') {
        opCount++;
        const r = Math.sqrt(v.approx);
        const res = edgeRat(r, 1);
        traces.push(`Akar kuadrat √${edgeFmtExact(v)} = ${edgeFmtExact(res)}`);
        return res;
      }
      if (t.kind === 'cbrt') {
        opCount++;
        const r = Math.round(Math.cbrt(v.approx));
        const res = Math.pow(r, 3) === v.approx ? edgeRat(r, 1) : edgeRat(Math.cbrt(v.approx), 1);
        traces.push(`Akar pangkat tiga ∛${edgeFmtExact(v)} = ${edgeFmtExact(res)}`);
        return res;
      }
    }
    return pPow();
  }

  function pPow(): EdgeExact {
    const b = pPct();
    const t = peek();
    if (t?.type === 'op' && t.op === '^') {
      eat(); opCount++;
      const e = pUnary();
      const res = edgeRat(Math.pow(b.approx, e.approx), 1);
      traces.push(`Perpangkatan ${edgeFmtExact(b)}^${edgeFmtExact(e)} = ${edgeFmtExact(res)}`);
      return res;
    }
    return b;
  }

  function pPct(): EdgeExact {
    let v = pAtom();
    while (peek()?.type === 'pct') {
      eat(); opCount++;
      v = v.exact ? edgeRat(v.num, v.den * 100) : edgeRat(v.approx / 100, 1);
    }
    return v;
  }

  function pAtom(): EdgeExact {
    const t = peek();
    if (!t) throw new Error('eof');
    if (t.type === 'num') { eat(); return t.val; }
    if (t.type === 'lp') { eat(); const v = pExpr(); if (peek()?.type === 'rp') eat(); return v; }
    throw new Error('bad');
  }

  try {
    const value = pExpr();
    if (pos !== tokens.length || opCount === 0) return null;
    return {
      exprDisplay: cleaned.replace(/\*/g, '×'),
      value,
      traces,
      opCount,
    };
  } catch {
    return null;
  }
}

function trySolveCloudMathQuestion(
  question: string,
): {
  speaker: 'nara' | 'raka';
  text: string;
  isOutOfModule: boolean;
  captureInfo?: {
    matchedSlug?: string;
    title: string;
    summary: string;
    whyExplanation: string;
    stepGuide: string;
    formulaNotation: string;
    suggestedTemplate: string;
    keywords: string[];
  };
} | null {
  const lower = question.toLowerCase().trim();

  // Check finger binary
  const binMatch = lower.match(/\b(?:jari\s*)?biner\s*(?:dari|angka)?\s*(\d{1,4})\b/) ||
    lower.match(/\b(\d{1,4})\s*(?:dalam|ke)\s*(?:jari\s*)?biner\b/);
  if (binMatch) {
    const val = parseInt(binMatch[1], 10);
    if (val >= 0 && val <= 1023) {
      const bin = val.toString(2).padStart(10, '0');
      const text = `Angka ${val} pada Jari Biner bernilai bit ${bin.slice(0, 5)} ${bin.slice(5)}. Tangan kanan memegang bobot 1, 2, 4, 8, 16 dan tangan kiri 32, 64, 128, 256, 512. Lihat animasi jari binernya di layar ya!`;
      return {
        speaker: 'raka',
        text,
        isOutOfModule: true,
        captureInfo: {
          matchedSlug: 'vault-biner-0-1023-dan-dyadic',
          title: `Jari Biner (${val})`,
          summary: text,
          whyExplanation: 'Setiap jari mewakili bit pangkat dua dari 1 hingga 512.',
          stepGuide: text,
          formulaNotation: `${val}₁₀ = ${bin}₂`,
          suggestedTemplate: 'binary_finger',
          keywords: ['biner', 'binary', '1023'],
        },
      };
    }
  }

  // Check cube root
  const cbrtM = lower.match(/(?:akar\s*(?:pangkat\s*(?:3|tiga)|kubik)\s*(?:dari)?|∛)\s*(\d{1,6})\b/);
  if (cbrtM) {
    const n = parseInt(cbrtM[1], 10);
    const r = Math.round(Math.cbrt(n));
    if (r >= 1 && r <= 99 && r * r * r === n) {
      const text = `Akar pangkat tiga dari ${n} adalah ${r}. Trik Vilokanam: pisahkan 3 digit dari kanan; ekor ${n % 10} memetakan satuan ${r % 10} (pasangan 2↔8, 3↔7), lalu kubik terbesar di kiri memberi puluhan ${Math.floor(r / 10)}.`;
      return {
        speaker: 'raka',
        text,
        isOutOfModule: true,
        captureInfo: {
          matchedSlug: 'vault-akar-kuadrat-kubik-niteni',
          title: `Akar Pangkat Tiga (∛${n})`,
          summary: text,
          whyExplanation: 'Digit akhir kubik 0-9 unik satu-ke-satu sehingga langsung terbaca tanpa pembagian panjang.',
          stepGuide: text,
          formulaNotation: `∛${n} = ${r}`,
          suggestedTemplate: 'divisibility_mental',
          keywords: ['akar pangkat 3', 'akar kubik', 'vilokanam'],
        },
      };
    }
  }

  // Evaluate general KABATAKU expression
  const ev = evaluateEdgeKabataku(question);
  if (!ev) return null;

  const ansStr = edgeFmt(ev.value.approx);
  const fracStr =
    ev.value.exact && ev.value.den !== 1
      ? ` (atau pecahan tepat ${ev.value.num}/${ev.value.den})`
      : '';
  const isComplex = ev.opCount >= 2 || ev.value.den !== 1 || ev.value.approx < 0 || Math.abs(ev.value.approx) > 99;

  if (ev.opCount === 1 && ev.value.den === 1 && !isComplex) {
    return {
      speaker: 'raka',
      text: `Hasil dari ${ev.exprDisplay} adalah ${ansStr}. ${ev.traces[0] || ''} Lihat animasi jari 3D di layar untuk langkahnya ya.`,
      isOutOfModule: false,
    };
  }

  const text =
    `Hasil dari ${ev.exprDisplay} adalah ${ansStr}${fracStr}. ` +
    `Sesuai aturan prioritas KABATAKU (Kurung, Pangkat atau Akar, Kali atau Bagi dari kiri, baru Tambah atau Kurang), urutannya: ` +
    `${ev.traces.map((t, i) => `Langkah ${i + 1}: ${t}.`).join(' ')} ` +
    `Lihat perubahan langkah jarinya di layar 3D ya!`;

  return {
    speaker: ev.value.approx < 0 || ev.opCount >= 2 ? 'nara' : 'raka',
    text,
    isOutOfModule: true,
    captureInfo: {
      matchedSlug: ev.opCount === 1 && ev.value.den !== 1
        ? 'vault-pecahan-campuran-operasi'
        : 'vault-operasi-bertingkat-kabataku',
      title: `Operasi Bertingkat KABATAKU (${ev.exprDisplay})`,
      summary: text,
      whyExplanation: 'Aturan KABATAKU mendahulukan kurung, pangkat/akar, lalu perkalian dan pembagian sebelum penjumlahan/pengurangan.',
      stepGuide: ev.traces.join(' -> '),
      formulaNotation: `${ev.exprDisplay} = ${ansStr}${ev.value.den !== 1 ? ` (${ev.value.num}/${ev.value.den})` : ''}`,
      suggestedTemplate: 'mixed_expression',
      keywords: ['kabataku', 'pemdas', 'pecahan', 'operasi bertingkat'],
    },
  };
}

async function buildBuiltInCloudTutorReply(
  question: string,
  ctx: NonNullable<ChatRequest['context']>,
  kbRows: EdgeKnowledgeRow[] = [],
): Promise<{
  speaker: 'nara' | 'raka';
  text: string;
  studioClip?: string;
  vaultCapture?: VaultCaptureReturn;
}> {
  const q = question.toLowerCase();
  const publishedRows = kbRows.filter(
    (r) => (r.is_active ?? true) && (!r.release_status || r.release_status === 'published'),
  );
  const vaultRows = kbRows.filter((r) => r.release_status && r.release_status !== 'published');

  // Catalog overview NEVER reveals unreleased Vault items
  if (
    publishedRows.length > 0 &&
    (/(apa saja|daftar|semua|list|rangkuman).*(pengetahuan|materi|topik|pelajaran|update)/.test(q) ||
      /(pengetahuan|materi).*(apa saja|yang ada|kamu punya|kamu tahu|dikuasai|terbaru)/.test(q))
  ) {
    const custom = publishedRows.filter((r) => r.source === 'admin_update');
    const base = publishedRows.filter((r) => r.source !== 'admin_update');
    const customPart =
      custom.length > 0
        ? ` Ditambah ${custom.length} update khusus dari Admin: ${custom.map((c) => c.title).join(', ')}.`
        : '';
    return {
      speaker: 'nara',
      text: `Kak Nara dan Kak Raka menguasai seluruh modul kurikulum Jarimatika yang dipublikasikan dari PAUD hingga SMA dan Umum (${base.length} materi utama).${customPart} Kamu juga bebas mengetik soal hitungan bertingkat, pecahan, bilangan negatif, atau metode berhitung lanjutan apa saja!`,
    };
  }

  const directMath = trySolveCloudMathQuestion(question);
  if (directMath) {
    let vaultCapture: VaultCaptureReturn | undefined;
    if (directMath.isOutOfModule && directMath.captureInfo) {
      const cap = await captureAutonomousInSupabase({
        question,
        matchedSlug: directMath.captureInfo.matchedSlug,
        title: directMath.captureInfo.title,
        summary: directMath.captureInfo.summary,
        whyExplanation: directMath.captureInfo.whyExplanation,
        stepGuide: directMath.captureInfo.stepGuide,
        formulaNotation: directMath.captureInfo.formulaNotation,
        suggestedTemplate: directMath.captureInfo.suggestedTemplate,
        keywords: directMath.captureInfo.keywords,
        levelId: ctx.levelId || 'umum',
      });
      if (cap) vaultCapture = cap;
    }
    return {
      speaker: directMath.speaker,
      text: directMath.text,
      vaultCapture,
    };
  }

  // 1. Check published active KB (Admin Update prioritized)
  const bestPub = matchEdgeKnowledge(question, publishedRows, ctx.operation, ctx.levelId);
  if (bestPub?.source === 'admin_update') {
    const reqNote = bestPub.requested_by ? ` (Materi khusus: ${bestPub.requested_by})` : '';
    const text = [
      `${bestPub.title}${reqNote}: ${bestPub.answer_summary}`,
      bestPub.why_explanation ? `Mengapa demikian? ${bestPub.why_explanation}` : '',
      bestPub.step_by_step_guide ? `Panduan jari: ${bestPub.step_by_step_guide}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    return { speaker: 'nara', text };
  }

  // 2. Check Private Treasure Vault when student asks out-of-module technique
  const bestVault = matchEdgeKnowledge(question, vaultRows, ctx.operation, ctx.levelId);
  if (bestVault) {
    const text = [
      `Pembahasan Khusus (${bestVault.title}): ${bestVault.answer_summary}`,
      bestVault.formula_notation ? `Rumus: ${bestVault.formula_notation}.` : '',
      bestVault.why_explanation ? `Mengapa demikian? ${bestVault.why_explanation}` : '',
      bestVault.step_by_step_guide ? `Langkah praktik: ${bestVault.step_by_step_guide}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    const cap = await captureAutonomousInSupabase({
      question,
      matchedSlug: bestVault.slug,
      title: bestVault.title,
      summary: bestVault.answer_summary,
      whyExplanation: bestVault.why_explanation,
      stepGuide: bestVault.step_by_step_guide,
      formulaNotation: bestVault.formula_notation || undefined,
      suggestedTemplate: bestVault.suggested_template || 'jarimatika_advanced',
      keywords: bestVault.keywords || [],
      levelId: ctx.levelId || 'umum',
    });
    return {
      speaker: 'nara',
      text,
      vaultCapture: cap ?? {
        slug: bestVault.slug,
        title: bestVault.title,
        isOutOfModule: true,
        releaseStatus: bestVault.release_status || 'vault_treasure',
        moduleRequested: Boolean(bestVault.module_requested),
        suggestedTemplate: bestVault.suggested_template || 'jarimatika_advanced',
        formulaNotation: bestVault.formula_notation || undefined,
      },
    };
  }

  const op = ctx.operation || 'multiplication';
  const a = ctx.problem?.a ?? 7;
  const b = ctx.problem?.b ?? 8;
  const stepNum = ctx.stepIndex ?? 1;
  const totalSteps = ctx.totalSteps ?? 1;
  const stepText = (ctx.stepText || '').trim();
  const lvlId = ctx.levelId || 'sd';

  if (
    q.includes('napas') ||
    q.includes('jeda') ||
    q.includes('lelah') ||
    q.includes('capek') ||
    q.includes('takut') ||
    q.includes('stres')
  ) {
    return {
      speaker: 'nara',
      text: 'Tentu, kita berhenti sejenak ya. Tarik napas perlahan selama tiga detik, lalu embuskan pelan. Matematika bukan lomba lari, klik langkah berikutnya saat kamu sudah tenang.',
      studioClip: '/audio/nara-welcome.mp3',
    };
  }

  if (q.includes('telunjuk') || q.includes('jari 1') || q.includes('urutan')) {
    return {
      speaker: 'raka',
      text: 'Mengapa angka satu harus mulai dari telunjuk dan bukan jempol? Karena telunjuk paling lentur menunjuk satu benda tanpa menarik jari lain, sedangkan ibu jari disimpan untuk nilai lima. Saat angka lima, keempat jari kecil ditutup dan diganti ibu jari agar empat jari kecil bisa kosong kembali untuk menghitung enam sampai sembilan!',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('jempol') || q.includes('ibu jari') || q.includes('lima')) {
    return {
      speaker: 'raka',
      text: 'Mengapa ibu jari nilainya lima di kanan dan lima puluh di kiri? Karena ibu jari paling besar dan terpisah dari empat jari kecil lainnya. Dengan menyimpannya sebagai nilai lima, empat jari kecil bisa dipakai lagi menghitung enam sampai sembilan sehingga satu tangan cukup sampai sembilan!',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('kiri') || q.includes('kanan') || (q.includes('aturan') && q.includes('begini'))) {
    return {
      speaker: 'raka',
      text: 'Mengapa tangan kiri puluhan dan tangan kanan satuan? Karena saat kita menulis atau membaca angka seperti tiga puluh delapan, angka puluhan selalu di sebelah kiri dan satuan di kanan. Menyamakan posisi tangan dengan posisi tulisan membuat otak lebih gampang mengingatnya.',
      studioClip: '/audio/raka-method-satuan.mp3',
    };
  }

  if (q.includes('aturan') || q.includes('dasar') || q.includes('konsep')) {
    if (op === 'trig_finger') {
      return {
        speaker: 'raka',
        text: 'Mengapa kelingking nol derajat sampai ibu jari sembilan puluh derajat? Bayangkan telapak tangan kiri seperti kipas sudut dari datar sampai tegak huruf L. Tekuk jari sudutnya agar jari di bawahnya langsung terlihat sebagai sinus dan jari di atasnya sebagai kosinus dengan rumus setengah akar n.',
        studioClip: '/audio/raka-method-trig.mp3',
      };
    }
    if (op === 'calculus_derivative' || op === 'calculus_integral') {
      return {
        speaker: 'raka',
        text:
          op === 'calculus_derivative'
            ? 'Mengapa tangan kiri memegang pangkat dan kanan koefisien? Supaya mata langsung melihat pasangan yang berubah: pangkat turun satu di kiri, dan koefisien dikali pangkat awal di kanan.'
            : 'Pada integral, kebalikannya turunan: tangan kiri menaikkan pangkat satu tingkat, lalu tangan kanan membagi koefisien awal dengan pangkat baru itu dan menambah konstanta C.',
        studioClip: '/audio/raka-method-calculus.mp3',
      };
    }
    if (op === 'multiplication') {
      return {
        speaker: 'raka',
        text: 'Mengapa pada perkalian enam sampai sepuluh kita buka lima jari dulu lalu melipat dari kelingking? Karena angka enam ke atas sudah punya modal awal lima, dan kelingking paling nyaman ditekuk sambil menjaga ibu jari dan telunjuk tetap tegak. Jari terlipat menjadi puluhan, sedangkan jari berdiri kiri dikali jari berdiri kanan menjadi satuan.',
        studioClip: '/audio/raka-method-mult6-10.mp3',
      };
    }
    if (op === 'multiplication_11_15' || op === 'multiplication_16_20') {
      return {
        speaker: 'raka',
        text:
          op === 'multiplication_11_15'
            ? 'Untuk perkalian sebelas sampai lima belas, simpan angka dasar seratus di ingatan. Lipat dari kelingking sebanyak angka dikurangi sepuluh supaya pola jarinya sama persis dengan perkalian enam sampai sepuluh, jumlahkan sebagai puluhan, lalu kalikan jari terlipat sebagai satuan.'
            : 'Untuk perkalian enam belas sampai dua puluh, simpan angka dasar dua ratus. Setiap jari terlipat dari kelingking bernilai dua puluh, lalu tambahkan hasil kali jari yang berdiri.',
        studioClip: '/audio/raka-method-mult11-20.mp3',
      };
    }
    if (op === 'counting') {
      return {
        speaker: 'raka',
        text: 'Mengapa satu tangan bisa berhitung satu sampai sembilan padahal jarinya cuma lima? Karena empat jari kecil bernilai satu sedangkan ibu jari yang besar dijadikan lima. Telunjuk dibuka duluan karena paling lentur menunjuk angka satu, lalu saat lima empat jari kecil ditutup dan diganti ibu jari agar jari kecil siap menghitung enam sampai sembilan. Tangan kiri jadi puluhan dan kanan satuan seperti cara kita menulis dari kiri ke kanan.',
        studioClip: '/audio/raka-method-satuan.mp3',
      };
    }
  }

  if (q.includes('lipat') || q.includes('kenapa') || q.includes('mengapa') || q.includes('berdiri') || q.includes('kelingking')) {
    if (op === 'multiplication') {
      return {
        speaker: 'raka',
        text: `Mengapa melipat mulai dari kelingking? Karena kelingking paling nyaman ditekuk ke dalam sambil menjaga telunjuk dan ibu jari tetap berdiri tegak. Untuk ${a} dikali ${b}, tangan kiri melipat ${a - 5} jari dan kanan ${b - 5} jari karena itu kelebihan di atas modal lima. Jari berdiri tersisa ${10 - a} di kiri dan ${10 - b} di kanan untuk dikalikan menjadi satuan.`,
      };
    }
  }

  if (bestPub) {
    const text = [
      `${bestPub.title}: ${bestPub.answer_summary}`,
      bestPub.why_explanation || '',
      bestPub.step_by_step_guide ? `Langkah jari: ${bestPub.step_by_step_guide}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    return {
      speaker: 'raka',
      text,
      studioClip: pickStudioClip(bestPub.operation_id || op, 'raka', lvlId),
    };
  }

  return {
    speaker: 'raka',
    text: `Kita sedang berada di langkah ${stepNum} dari ${totalSteps} untuk jenjang ${ctx.levelName ?? 'Belajar'}. ${stepText || 'Amati perubahan jari tangan kiri dan kanan pada model tiga D secara perlahan.'}`,
  };
}

interface LivePlanRow {
  code: string;
  name: string;
  account_type: string;
  monthly_idr: number;
  annual_idr: number;
  per_seat_annual_idr: number;
  min_seats: number;
  max_seats: number;
  is_active: boolean;
}

async function fetchActivePlansForHost(): Promise<LivePlanRow[]> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !key) return [];
  try {
    const res = await fetch(
      `${url}/rest/v1/pricing_plans?select=code,name,account_type,monthly_idr,annual_idr,per_seat_annual_idr,min_seats,max_seats,is_active&is_active=eq.true&order=sort_order.asc`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(2200),
      },
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as LivePlanRow[]) : [];
  } catch {
    return [];
  }
}

async function readEnterpriseRuntimeSettings(): Promise<Record<string, unknown>> {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return {};
  try {
    const res = await fetch(
      `${url}/rest/v1/enterprise_runtime_config?config_key=eq.live_host_settings&select=config_value`,
      {
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
        signal: AbortSignal.timeout(2000),
      },
    );
    if (!res.ok) return {};
    const rows = await res.json();
    return (Array.isArray(rows) && rows[0]?.config_value) || {};
  } catch {
    return {};
  }
}

async function verifyEnterpriseAdminAuth(req: Request): Promise<boolean> {
  const auth = req.headers.get('Authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!token || !url || !serviceKey) return false;
  try {
    const uRes = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(2000),
    });
    if (!uRes.ok) return false;
    const uData = await uRes.json();
    if (!uData?.id) return false;
    const pRes = await fetch(
      `${url}/rest/v1/profiles?id=eq.${uData.id}&select=role`,
      {
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
        signal: AbortSignal.timeout(2000),
      },
    );
    if (!pRes.ok) return false;
    const rows = await pRes.json();
    const role = String(rows?.[0]?.role || '').toLowerCase();
    return role === 'enterprise_admin' || role === 'super_admin' || role === 'owner';
  } catch {
    return false;
  }
}

async function dispatchEnterpriseWebhook(
  targetUrl: string,
  title: string,
  bodyText: string,
  meta: Record<string, unknown> = {},
): Promise<{ sent: boolean; status?: number }> {
  const cleanUrl = targetUrl.trim();
  if (!cleanUrl.startsWith('https://')) return { sent: false };
  try {
    const fullText = `*${title}*\n${bodyText}`;
    // Support Telegram Bot API URLs containing ?chat_id=... or generic Discord/Slack/n8n/WA JSON webhooks
    let payload: Record<string, unknown> = {
      title,
      text: fullText,
      content: fullText,
      message: fullText,
      ...meta,
    };
    let postUrl = cleanUrl;
    if (cleanUrl.includes('api.telegram.org/bot')) {
      const parsed = new URL(cleanUrl);
      const chatId = parsed.searchParams.get('chat_id');
      if (chatId && !cleanUrl.includes('sendMessage')) {
        postUrl = `${parsed.origin}${parsed.pathname.replace(/\/$/, '')}/sendMessage`;
      }
      if (chatId) {
        payload = { chat_id: chatId, text: `${title}\n\n${bodyText}` };
      }
    }
    const res = await fetch(postUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3500),
    });
    return { sent: res.ok, status: res.status };
  } catch {
    return { sent: false };
  }
}

function detectServerSideHostEscalation(q: string): {
  requiresHuman: boolean;
  category: string;
  priority: 'normal' | 'high' | 'urgent';
  reason: string;
} | null {
  const lower = q.toLowerCase();
  const discMatch = lower.match(/(?:diskon|potongan|discount|nego|cut)\s*(\d{1,3})\s*%?/);
  const reqDisc = discMatch ? parseInt(discMatch[1], 10) : 0;
  if (
    reqDisc > 0 ||
    /\b(diskon|potongan harga|nego|tawar|harga khusus|harga spesial|lebih murah|bisa kurang|gratis selamanya|perpanjang trial)\b/i.test(lower)
  ) {
    return {
      requiresHuman: true,
      category: 'custom_pricing',
      priority: reqDisc >= 20 ? 'urgent' : 'high',
      reason: reqDisc > 0
        ? `Pengunjung meminta diskon ${reqDisc}% / negosiasi tarif.`
        : 'Pengunjung mengajukan harga khusus atau pengecualian biaya.',
    };
  }
  if (/\b(tanpa dp|menunggu cair|cair bos|bos tahap|net\s*60|net\s*90|bebas ppn|skb|wapu|mark\s*up|cashback)\b/i.test(lower)) {
    return {
      requiresHuman: true,
      category: 'payment_terms',
      priority: /\b(mark\s*up|cashback)\b/i.test(lower) ? 'urgent' : 'high',
      reason: 'Permintaan termin pembayaran non-standar atau pembebasan PPN.',
    };
  }
  if (/\b(mou|pks|perjanjian kerja sama|nda|tender|lpse|siplah|e-?katalog|lkpp|pkp|nib)\b/i.test(lower)) {
    return {
      requiresHuman: true,
      category: 'legal_mou',
      priority: 'high',
      reason: 'Permintaan berkas legal / pengadaan MoU, PKS, SIPLah, atau e-Katalog.',
    };
  }
  if (/\b(white[- ]?label|domain sendiri|on[- ]?premise|integrasi dapodik|api khusus|sso|custom fitur)\b/i.test(lower)) {
    return {
      requiresHuman: true,
      category: 'custom_feature',
      priority: 'high',
      reason: 'Permintaan white-label / server lokal / integrasi Dapodik.',
    };
  }
  if (/\b(refund|komplain|batal langganan|ganti rugi)\b/i.test(lower)) {
    return {
      requiresHuman: true,
      category: 'complaint_sla',
      priority: 'urgent',
      reason: 'Permintaan refund atau komplain kritis.',
    };
  }
  if (/\b(reseller|distributor|agen daerah|kerja sama dinas|dinas pendidikan|csr|beasiswa massal)\b/i.test(lower)) {
    return {
      requiresHuman: true,
      category: 'strategic_partnership',
      priority: 'high',
      reason: 'Kemitraan strategis / reseller / Dinas Pendidikan.',
    };
  }
  return null;
}

async function persistPublicHostBridge(payload: {
  sessionId?: string;
  question: string;
  replyText: string;
  leadName: string;
  leadOrg: string;
  leadEmail: string;
  leadPhone: string;
  leadType: string;
  requiresHuman: boolean;
  escalationCategory?: string;
  escalationPriority?: string;
  escalationReason?: string;
  aiDraftReply?: string;
  recommendedPlanCode?: string;
}): Promise<{ sessionId: string; escalationCreated: boolean }> {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const fallbackSessionId = payload.sessionId || crypto.randomUUID();
  if (!url || !serviceKey) {
    return { sessionId: fallbackSessionId, escalationCreated: false };
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  };

  let inquiryId: string | null = null;
  const now = new Date().toISOString();

  // Check if session already exists
  let existingMessages: unknown[] = [];
  let sessionExists = false;
  if (payload.sessionId) {
    try {
      const checkRes = await fetch(
        `${url}/rest/v1/enterprise_host_sessions?id=eq.${encodeURIComponent(payload.sessionId)}&select=id,messages,inquiry_id`,
        { headers, signal: AbortSignal.timeout(2000) },
      );
      if (checkRes.ok) {
        const rows = await checkRes.json();
        if (Array.isArray(rows) && rows[0]) {
          sessionExists = true;
          existingMessages = Array.isArray(rows[0].messages) ? rows[0].messages : [];
          inquiryId = rows[0].inquiry_id ?? null;
        }
      }
    } catch {
      // ignore
    }
  }

  // Record website inquiry on first message if email or org is given
  if (!sessionExists && (payload.leadEmail || payload.leadOrg !== 'Pengunjung Website')) {
    try {
      const inqRes = await fetch(`${url}/rest/v1/website_inquiries`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=representation' },
        body: JSON.stringify({
          inquiry_type: payload.leadType === 'personal' ? 'contact' : 'school_demo',
          sender_name: payload.leadName || 'Pengunjung Live Host',
          sender_email: payload.leadEmail || 'livehost@pengunjung.id',
          organization: payload.leadOrg || 'Website Live Host',
          message: payload.question.slice(0, 1200),
          status: payload.requiresHuman ? 'Reviewed' : 'New',
        }),
        signal: AbortSignal.timeout(2200),
      });
      if (inqRes.ok) {
        const inqRows = await inqRes.json();
        inquiryId = inqRows?.[0]?.id ?? null;
      }
    } catch {
      // non-fatal
    }
  }

  const newMsgs = [
    ...existingMessages,
    {
      id: `msg-pub-c-${Date.now()}`,
      role: 'client',
      senderLabel: payload.leadName || 'Pengunjung Website',
      text: payload.question,
      timestamp: now,
    },
    {
      id: `msg-pub-a-${Date.now() + 1}`,
      role: 'ai_host',
      senderLabel: payload.requiresHuman
        ? 'Sinta · Gatekeeper Eskalasi Manusia'
        : 'Sinta · Live Host AI Website',
      text: payload.replyText,
      requiresHuman: payload.requiresHuman,
      recommendedPlanCode: payload.recommendedPlanCode,
      traces: [
        {
          agent: 'Public Website Widget',
          summary: payload.requiresHuman
            ? `Eskalasi HITL (${payload.escalationCategory || 'other'})`
            : 'Dijawab Live Host Website',
        },
      ],
      timestamp: new Date(Date.now() + 200).toISOString(),
    },
  ];

  let finalSessionId = fallbackSessionId;
  try {
    const sessBody = {
      id: fallbackSessionId,
      client_name: payload.leadName || 'Pengunjung Website',
      client_org: payload.leadOrg || 'Pengunjung Website Umum',
      client_email: payload.leadEmail || '',
      client_phone: payload.leadPhone || '',
      client_type: payload.leadType || 'school',
      inquiry_id: inquiryId,
      status: payload.requiresHuman ? 'needs_human' : 'ai_active',
      recommended_plan_code: payload.recommendedPlanCode || 'school_flat',
      last_agent_summary: payload.requiresHuman
        ? `Eskalasi HITL Website: ${payload.escalationReason || payload.question.slice(0, 80)}`
        : 'Percakapan aktif Live Host di Website Umum (/)',
      messages: newMsgs,
      updated_at: now,
    };
    const sessRes = await fetch(
      `${url}/rest/v1/enterprise_host_sessions?on_conflict=id`,
      {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(sessBody),
        signal: AbortSignal.timeout(2500),
      },
    );
    if (sessRes.ok) {
      const sRows = await sessRes.json();
      if (sRows?.[0]?.id) finalSessionId = String(sRows[0].id);
    }
  } catch {
    // non-fatal
  }

  let escalationCreated = false;
  if (payload.requiresHuman) {
    try {
      const escRes = await fetch(`${url}/rest/v1/enterprise_escalations`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=representation' },
        body: JSON.stringify({
          session_id: finalSessionId,
          inquiry_id: inquiryId,
          client_name: payload.leadName || 'Pengunjung Website',
          client_org: payload.leadOrg || 'Website Live Host',
          client_contact: [payload.leadEmail, payload.leadPhone].filter(Boolean).join(' · ') || 'Via Widget Website (/)',
          category: payload.escalationCategory || 'other',
          client_question: payload.question,
          ai_reason: payload.escalationReason || 'Pertanyaan khusus dari Widget Live Host Website.',
          ai_draft_reply: payload.aiDraftReply || '',
          priority: payload.escalationPriority || 'high',
          status: 'pending_human',
          assigned_to: 'Enterprise Admin / Manajemen',
        }),
        signal: AbortSignal.timeout(2500),
      });
      escalationCreated = escRes.ok;
    } catch {
      // non-fatal
    }
  }

  return { sessionId: finalSessionId, escalationCreated };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as ChatRequest;
    const provider: ProviderKind = body.provider || 'supabase-edge';

    const geminiKey =
      (provider === 'gemini' ? body.apiKey : '') || Deno.env.get('GEMINI_API_KEY') || '';
    const groqKey =
      (provider === 'groq' ? body.apiKey : '') || Deno.env.get('GROQ_API_KEY') || '';
    const openRouterKey =
      (provider === 'openrouter' ? body.apiKey : '') || Deno.env.get('OPENROUTER_API_KEY') || '';
    const openaiCompatKey =
      (provider === 'openai-compatible' ? body.apiKey : '') ||
      Deno.env.get('OPENAI_API_KEY') ||
      '';
    const webhookEnvUrl = Deno.env.get('ENTERPRISE_ALERT_WEBHOOK_URL') || '';

    // 0A. Safe capabilities probe (boolean flags only, never exposes secret values)
    if (body.mode === 'capabilities') {
      const runtimeCfg = await readEnterpriseRuntimeSettings();
      const dbWebhookSet = Boolean(String(runtimeCfg.alert_webhook_url || '').trim());
      return new Response(
        JSON.stringify({
          cloudLlmConfigured: Boolean(geminiKey || groqKey || openRouterKey || openaiCompatKey),
          providers: {
            gemini: Boolean(geminiKey),
            groq: Boolean(groqKey),
            openrouter: Boolean(openRouterKey),
            openai: Boolean(openaiCompatKey),
          },
          webhookConfigured: Boolean(webhookEnvUrl || dbWebhookSet),
          webhookSource: webhookEnvUrl ? 'supabase_secret' : dbWebhookSet ? 'enterprise_config' : 'none',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 0B. Enterprise Admin Webhook Test Ping
    if (body.mode === 'test_webhook') {
      const isAdmin = await verifyEnterpriseAdminAuth(req);
      if (!isAdmin) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Hanya Enterprise Admin yang dapat menguji webhook.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      const runtimeCfg = await readEnterpriseRuntimeSettings();
      const targetUrl =
        (body.webhookUrl || '').trim() ||
        webhookEnvUrl ||
        String(runtimeCfg.alert_webhook_url || '').trim();
      if (!targetUrl) {
        return new Response(
          JSON.stringify({ ok: false, error: 'URL Webhook belum diisi di pengaturan Enterprise.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      const res = await dispatchEnterpriseWebhook(
        targetUrl,
        '🔔 Tes Notifikasi Jarimatika 3D Enterprise',
        body.testMessage || 'Koneksi alert HITL Eskalasi & Lead Sekolah dari Enterprise Command Center aktif!',
        { source: 'jarimatika-enterprise', event: 'test_ping' },
      );
      return new Response(
        JSON.stringify({ ok: res.sent, status: res.status }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 0C. Public Website Live Host Bridge + Optional Cloud LLM Polish + HITL DB Persistence + Webhook
    if (body.mode === 'public_live_host') {
      const q = (body.question || '').trim();
      if (!q) {
        return new Response(JSON.stringify({ error: 'Missing question' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const serverEsc = detectServerSideHostEscalation(q);
      const requiresHuman = Boolean(body.requiresHuman || serverEsc?.requiresHuman);
      const escCategory = body.escalationCategory || serverEsc?.category;
      const escPriority = body.escalationPriority || serverEsc?.priority || 'high';
      const escReason = body.escalationReason || serverEsc?.reason;

      let finalReply = (body.answerPreview || '').trim();
      let engine = 'jarimatika-live-host';

      // Optional Cloud LLM fluency polish ONLY for non-escalated questions when key exists
      if (!requiresHuman && (geminiKey || groqKey || openRouterKey || openaiCompatKey)) {
        const livePlans = await fetchActivePlansForHost();
        const planFacts = livePlans
          .map((p) =>
            p.account_type === 'school'
              ? `${p.name}: ${p.code === 'school_flat' ? `Rp ${p.annual_idr.toLocaleString('id-ID')}/tahun (160 kursi)` : `Rp ${p.per_seat_annual_idr.toLocaleString('id-ID')}/kursi/tahun (min ${p.min_seats})`}`
              : `${p.name}: Rp ${p.monthly_idr.toLocaleString('id-ID')}/bln atau Rp ${p.annual_idr.toLocaleString('id-ID')}/thn`,
          )
          .join('\n');

        const hostPrompt = [
          'Kamu adalah Sinta, Live Host resmi Jarimatika 3D di Website Umum.',
          'Jawab ramah, ringkas, persuasif dalam Bahasa Indonesia. DILARANG mengarang harga atau menjanjikan diskon.',
          'Fakta Produk: 4-tier arsitektur (Website /, Aplikasi User /auth + Trial 14 Hari + PWA, Portal SIM Sekolah /school/ dengan Kop Surat, NPSN, KKM, Rapor A4). Kurikulum PAUD-SD-SMP-SMA-Umum dengan model tangan 3D & AI Kak Nara/Raka.',
          'Harga Katalog Aktif:\n' + planFacts,
          finalReply ? `Referensi Jawaban Terverifikasi:\n${finalReply}` : '',
          `Pertanyaan Pengunjung (${body.leadName || 'Pengunjung'} - ${body.leadOrg || 'Umum'}): ${q}`,
        ]
          .filter(Boolean)
          .join('\n\n');

        try {
          if (geminiKey) {
            const gRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contents: [{ role: 'user', parts: [{ text: hostPrompt }] }],
                  generationConfig: { temperature: 0.35 },
                }),
                signal: AbortSignal.timeout(4500),
              },
            );
            if (gRes.ok) {
              const gj = await gRes.json();
              const candidate = gj?.candidates?.[0]?.content?.parts?.[0]?.text;
              if (candidate) {
                finalReply = String(candidate).trim();
                engine = 'gemini-live-host';
              }
            }
          } else {
            const cKey = groqKey || openRouterKey || openaiCompatKey;
            const cUrl = groqKey
              ? 'https://api.groq.com/openai/v1/chat/completions'
              : openRouterKey
                ? 'https://openrouter.ai/api/v1/chat/completions'
                : 'https://api.openai.com/v1/chat/completions';
            const cModel = groqKey
              ? 'llama-3.3-70b-versatile'
              : openRouterKey
                ? 'meta-llama/llama-3.3-70b-instruct:free'
                : 'gpt-4o-mini';
            const cRes = await fetch(cUrl, {
              method: 'POST',
              headers: { Authorization: `Bearer ${cKey}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                model: cModel,
                temperature: 0.35,
                messages: [{ role: 'user', content: hostPrompt }],
              }),
              signal: AbortSignal.timeout(4500),
            });
            if (cRes.ok) {
              const cj = await cRes.json();
              const candidate = cj?.choices?.[0]?.message?.content;
              if (candidate) {
                finalReply = String(candidate).trim();
                engine = groqKey ? 'groq-live-host' : openRouterKey ? 'openrouter-live-host' : 'openai-live-host';
              }
            }
          }
        } catch {
          // Keep verified deterministic answerPreview on timeout/error
        }
      }

      if (!finalReply) {
        finalReply = requiresHuman
          ? `Terima kasih atas pertanyaan Anda. Karena hal ini menyangkut kebijakan khusus (${escReason}), saya telah meneruskan tiket Anda ke Tim Manajemen Jarimatika 3D untuk keputusan resmi.`
          : 'Terima kasih telah menghubungi Live Host Jarimatika 3D! Silakan daftarkan akun untuk mencoba Trial Gratis 14 Hari di Aplikasi User atau tinggalkan kontak sekolah Anda.';
      }

      const persisted = await persistPublicHostBridge({
        sessionId: body.sessionId,
        question: q,
        replyText: finalReply,
        leadName: body.leadName || 'Pengunjung Website',
        leadOrg: body.leadOrg || 'Pengunjung Website Umum',
        leadEmail: body.leadEmail || '',
        leadPhone: body.leadPhone || '',
        leadType: body.leadType || 'school',
        requiresHuman,
        escalationCategory: escCategory,
        escalationPriority: escPriority,
        escalationReason: escReason,
        aiDraftReply: body.aiDraftReply,
        recommendedPlanCode: body.recommendedPlanCode,
      });

      // Fire Enterprise Alert Webhook when HITL escalation occurs (or first-time school lead)
      let webhookNotified = false;
      if (requiresHuman || (!body.sessionId && (body.leadEmail || body.leadPhone))) {
        const runtimeCfg = await readEnterpriseRuntimeSettings();
        const alertUrl = webhookEnvUrl || String(runtimeCfg.alert_webhook_url || '').trim();
        if (alertUrl && runtimeCfg.auto_notify_escalations !== false) {
          const wTitle = requiresHuman
            ? `🚨 Eskalasi HITL (${escPriority.toUpperCase()}) · ${body.leadOrg || 'Pengunjung Website'}`
            : `📩 Lead Baru Live Host · ${body.leadOrg || 'Website'}`;
          const wBody = [
            `PIC: ${body.leadName || 'Pengunjung'} (${[body.leadEmail, body.leadPhone].filter(Boolean).join(' / ') || 'Anonim'})`,
            `Pertanyaan: ${q}`,
            requiresHuman ? `Alasan Eskalasi: ${escReason}` : '',
            `Tinjau di Enterprise Dashboard: /enterprise/`,
          ]
            .filter(Boolean)
            .join('\n');
          const wRes = await dispatchEnterpriseWebhook(alertUrl, wTitle, wBody, {
            event: requiresHuman ? 'hitl_escalation' : 'new_live_host_lead',
            session_id: persisted.sessionId,
            category: escCategory || 'general',
          });
          webhookNotified = wRes.sent;
        }
      }

      return new Response(
        JSON.stringify({
          ok: true,
          engine,
          sessionId: persisted.sessionId,
          requiresHuman,
          escalationCategory: escCategory,
          escalationCreated: persisted.escalationCreated,
          webhookNotified,
          text: finalReply,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    if (body.mode === 'tts') {
      const text = (body.text || '').trim();
      if (!text) {
        return new Response(JSON.stringify({ error: 'Missing text' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const speaker = body.speaker === 'raka' ? 'raka' : 'nara';
      const studioClip = pickStudioClip(
        body.context?.operation,
        speaker,
        body.context?.levelId,
      );

      if (!openaiCompatKey) {
        return new Response(
          JSON.stringify({
            fallback: true,
            studioClip,
            reason: 'Menggunakan audio studio neural & Agen Prosodi bawaan.',
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          },
        );
      }

      const chosenVoice =
        body.ttsVoice && body.ttsVoice !== 'auto'
          ? body.ttsVoice
          : speaker === 'nara'
            ? 'nova'
            : 'onyx';
      const speed = body.pace === 'slow' ? 0.84 : body.pace === 'normal' ? 1.0 : 0.9;

      let ttsRes = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openaiCompatKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini-tts',
          voice: chosenVoice,
          input: text,
          speed,
        }),
      });

      if (!ttsRes.ok) {
        ttsRes = await fetch('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openaiCompatKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'tts-1',
            voice: chosenVoice,
            input: text,
            speed,
          }),
        });
      }

      if (!ttsRes.ok) {
        return new Response(JSON.stringify({ fallback: true, studioClip }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const audioBuffer = await ttsRes.arrayBuffer();
      return new Response(audioBuffer, {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'audio/mpeg' },
      });
    }

    // Chat mode (Multi-Agent Tutor + Vault Reasoner + Autonomous Capture)
    const ctx = body.context || {};
    const question = body.question || '';
    const liveKbRows = await fetchLiveKnowledgeRows();

    // Always try exact local Edge engine first for deterministic math/KABATAKU accuracy (-74 + 23 x 4/5 = -55.6)
    const builtInReply = await buildBuiltInCloudTutorReply(question, ctx, liveKbRows);
    const hasExactDeterministicMatch =
      Boolean(builtInReply.vaultCapture) ||
      Boolean(trySolveCloudMathQuestion(question));

    if (hasExactDeterministicMatch) {
      return new Response(
        JSON.stringify({
          fallback: false,
          engine: 'jarimatika-supabase-cloud',
          speaker: builtInReply.speaker,
          text: builtInReply.text,
          studioClip: builtInReply.studioClip,
          vaultCapture: builtInReply.vaultCapture,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    const kbDigest = formatEdgeKnowledgeDigest(liveKbRows, ctx.knowledgeDigest);
    const sysPrompt = [
      'Kamu adalah sistem Multi-Agen AI Jarimatika 3D berbahasa Indonesia yang cerdas, lembut, dan membimbing pemula dari nol.',
      'Dua persona: "nara" (Kak Nara, Companion hangat) dan "raka" (Kak Raka, Tutor matematika & Jarimatika terstruktur).',
      'Jika siswa menanyakan materi atau hitungan di luar modul kurikulum resmi, jawab tetap secara akurat dengan aturan KABATAKU / Jarimatika lanjutan / Veda / Biner sesuai Brankas Pakar Internal.',
      'PENTING: Jangan sebutkan daftar Brankas Pakar Internal ketika siswa hanya bertanya "apa saja materimu".',
      kbDigest,
      `Konteks siswa: Jenjang ${ctx.levelName ?? 'SD'}, operasi ${ctx.operation ?? 'multiplication'}, langkah ${ctx.stepIndex ?? 1}/${ctx.totalSteps ?? 1}: "${ctx.stepText ?? ''}".`,
      'Jawab dalam JSON {"speaker":"nara"|"raka","text":"...","isOutOfModule":boolean,"title"?:string,"formulaNotation"?:string,"suggestedTemplate"?:string}.',
    ]
      .filter(Boolean)
      .join('\n');

    // 1. Optional Google Gemini
    if (geminiKey && (provider === 'gemini' || provider === 'supabase-edge')) {
      const model = body.model && body.model.startsWith('gemini') ? body.model : 'gemini-2.0-flash';
      const gemRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${sysPrompt}\n\nPertanyaan siswa: ${question || 'Tolong jelaskan pelan-pelan.'}` }],
              },
            ],
            generationConfig: {
              temperature: 0.4,
              responseMimeType: 'application/json',
            },
          }),
        },
      );
      if (gemRes.ok) {
        const gemJson = await gemRes.json();
        const raw = gemJson?.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed?.text) {
          let vaultCapture: VaultCaptureReturn | undefined;
          if (parsed.isOutOfModule && question.trim().length > 5) {
            vaultCapture = (await captureAutonomousInSupabase({
              question,
              title: parsed.title || `Temuan AI: ${question.slice(0, 48)}`,
              summary: String(parsed.text),
              whyExplanation: 'Penjelasan otonom AI untuk topik di luar modul kurikulum aktif.',
              stepGuide: String(parsed.text),
              formulaNotation: parsed.formulaNotation || undefined,
              suggestedTemplate: parsed.suggestedTemplate || 'mixed_expression',
              levelId: ctx.levelId || 'umum',
            })) ?? undefined;
          }
          return new Response(
            JSON.stringify({
              fallback: false,
              engine: 'gemini-cloud',
              speaker: parsed.speaker === 'raka' ? 'raka' : 'nara',
              text: String(parsed.text),
              vaultCapture,
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }
      }
    }

    // 2. Optional Groq / OpenRouter / Custom OpenAI-Compatible endpoint
    const compatKey = groqKey || openRouterKey || openaiCompatKey;
    if (compatKey) {
      const targetUrl =
        body.endpointUrl ||
        (groqKey && (provider === 'groq' || !openaiCompatKey)
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : openRouterKey
            ? 'https://openrouter.ai/api/v1/chat/completions'
            : 'https://api.openai.com/v1/chat/completions');
      const targetModel =
        body.model ||
        (groqKey ? 'llama-3.3-70b-versatile' : openRouterKey ? 'meta-llama/llama-3.3-70b-instruct:free' : 'gpt-4o-mini');

      const chatRes = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${compatKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: targetModel,
          temperature: 0.4,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: question || 'Tolong jelaskan pelan-pelan.' },
          ],
        }),
      });

      if (chatRes.ok) {
        const completion = await chatRes.json();
        const raw = completion?.choices?.[0]?.message?.content;
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed?.text) {
          let vaultCapture: VaultCaptureReturn | undefined;
          if (parsed.isOutOfModule && question.trim().length > 5) {
            vaultCapture = (await captureAutonomousInSupabase({
              question,
              title: parsed.title || `Temuan AI: ${question.slice(0, 48)}`,
              summary: String(parsed.text),
              whyExplanation: 'Penjelasan otonom AI untuk topik di luar modul kurikulum aktif.',
              stepGuide: String(parsed.text),
              formulaNotation: parsed.formulaNotation || undefined,
              suggestedTemplate: parsed.suggestedTemplate || 'mixed_expression',
              levelId: ctx.levelId || 'umum',
            })) ?? undefined;
          }
          return new Response(
            JSON.stringify({
              fallback: false,
              engine: groqKey ? 'groq-cloud' : openRouterKey ? 'openrouter-cloud' : 'cloud-llm',
              speaker: parsed.speaker === 'raka' ? 'raka' : 'nara',
              text: String(parsed.text),
              vaultCapture,
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }
      }
    }

    // 3. Autonomous Zero-Key Supabase Cloud Multi-Agent Engine
    return new Response(
      JSON.stringify({
        fallback: false,
        engine: 'jarimatika-supabase-cloud',
        speaker: builtInReply.speaker,
        text: builtInReply.text,
        studioClip: builtInReply.studioClip,
        vaultCapture: builtInReply.vaultCapture,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch {
    return new Response(
      JSON.stringify({
        fallback: true,
        reason: 'Using client multi-agent engine.',
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }
});
