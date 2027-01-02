import type { ProgressRow } from './auth';

const GUEST_PROGRESS_KEY = 'jarimatika_guest_progress_v1';

export function loadGuestProgress(): ProgressRow[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProgressRow[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestProgress(entry: {
  level: string;
  operation: string;
  problem: string;
  given_answer: number | null;
  correct: boolean;
  answer_ms: number;
}): ProgressRow[] {
  const existing = loadGuestProgress();
  const row: ProgressRow = {
    id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    user_id: 'guest',
    level: entry.level,
    operation: entry.operation,
    problem: entry.problem,
    given_answer: entry.given_answer,
    correct: entry.correct,
    answer_ms: entry.answer_ms,
    created_at: new Date().toISOString(),
  };
  const next = [row, ...existing].slice(0, 100);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GUEST_PROGRESS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota/private mode errors
    }
  }
  return next;
}

export function clearGuestProgress(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GUEST_PROGRESS_KEY);
  } catch {
    // ignore storage errors
  }
}
