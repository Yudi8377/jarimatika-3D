import type { DynamicTemplateKind, Operation, PoseStep, Solution } from '../jarimatika';
import type { ProgressRow } from '../auth';
import type { ResolvedMathQuestion } from './mathQuestionParser';
import type { KnowledgeEntry } from './knowledgeBase';

export type AgentRole = 'curriculum' | 'tutor' | 'companion' | 'prosody' | 'knowledge';

export type SpeakerId = 'nara' | 'raka';

export type VoiceMode = 'auto' | 'studio-only' | 'cloud-neural';

export type VoicePace = 'slow' | 'calm' | 'normal';

export interface AgentTrace {
  role: AgentRole;
  label: string;
  summary: string;
}

export interface DiagnosticReport {
  pace: 'gentle' | 'steady' | 'challenging';
  recentAccuracy: number | null;
  totalAttempts: number;
  streakWrong: number;
  streakCorrect: number;
  advice: string;
  recommendedStudioClip: string;
}

export interface SpeechSegment {
  /** Clean clause displayed in the teleprompter UI. */
  text: string;
  /** Pure punctuation-free Indonesian words & numbers sent to SpeechSynthesis so punctuation is never read aloud. */
  spokenText?: string;
  pauseAfterMs: number;
  rateScale?: number;
  pitchScale?: number;
}

export interface NaturalNarration {
  speaker: SpeakerId;
  displayText: string;
  studioClip?: string;
  segments: SpeechSegment[];
  traces: AgentTrace[];
}

export interface VaultCaptureMeta {
  slug: string;
  title: string;
  isNew: boolean;
  isOutOfModule?: boolean;
  releaseStatus?: string;
  moduleRequested: boolean;
  requestCount?: number;
  suggestedTemplate?: DynamicTemplateKind;
  formulaNotation?: string;
  sampleQuestion?: string;
}

export interface CompanionMessage {
  id: string;
  speaker: SpeakerId;
  agentLabel: string;
  text: string;
  studioClip?: string;
  timestamp: number;
  traces?: AgentTrace[];
  resolvedQuestion?: ResolvedMathQuestion;
  vaultCapture?: VaultCaptureMeta;
}

export interface AgentContext {
  levelId: string;
  levelName: string;
  opId: Operation;
  problem: { a: number; b: number; variant?: string; templateKind?: DynamicTemplateKind };
  solution: Solution;
  stepIndex: number;
  step: PoseStep;
  sessionScore: { correct: number; total: number };
  streakWrong: number;
  streakCorrect: number;
  progressHistory: ProgressRow[];
  userName?: string | null;
  chosenAnswer?: string;
  isWrongAttempt?: boolean;
  knowledgeEntries?: KnowledgeEntry[];
}

export type CloudAIProvider =
  | 'supabase-edge'
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'openai-compatible';

export interface CloudAIConfig {
  endpointUrl?: string;
  provider: CloudAIProvider;
  apiKey?: string;
  model?: string;
  ttsVoice?: string;
}
