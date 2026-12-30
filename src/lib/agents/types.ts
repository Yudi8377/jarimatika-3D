import type { Operation, PoseStep, Solution } from '../jarimatika';
import type { ProgressRow } from '../auth';

export type AgentRole = 'curriculum' | 'tutor' | 'companion' | 'prosody';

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
  text: string;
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

export interface CompanionMessage {
  id: string;
  speaker: SpeakerId;
  agentLabel: string;
  text: string;
  studioClip?: string;
  timestamp: number;
  traces?: AgentTrace[];
}

export interface AgentContext {
  levelId: string;
  levelName: string;
  opId: Operation;
  problem: { a: number; b: number };
  solution: Solution;
  stepIndex: number;
  step: PoseStep;
  sessionScore: { correct: number; total: number };
  streakWrong: number;
  streakCorrect: number;
  progressHistory: ProgressRow[];
  userName?: string | null;
}

export interface CloudAIConfig {
  endpointUrl?: string;
  provider: 'supabase-edge' | 'openai-compatible';
  apiKey?: string;
  model?: string;
  ttsVoice?: string;
}
