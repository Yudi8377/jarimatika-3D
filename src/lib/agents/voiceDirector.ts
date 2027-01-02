import type {
  CloudAIConfig,
  NaturalNarration,
  SpeakerId,
  SpeechSegment,
  VoiceMode,
  VoicePace,
} from './types';
import {
  buildProsodySegments,
  normalizeIndonesianMathSpeech,
  sanitizeSpeechForTTS,
} from './prosodyAgent';

export type BrowserVoiceTier = 'natural' | 'basic' | 'robotic' | 'none';

export interface VoicePlaybackState {
  playing: boolean;
  speaker: SpeakerId | null;
  engineLabel: string;
  activeClause: string;
  isPausing: boolean;
  browserTier: BrowserVoiceTier;
  stopSeq: number;
}

type Listener = (state: VoicePlaybackState) => void;

class VoiceDirector {
  private listeners = new Set<Listener>();
  private token = 0;
  private activeAudio: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private speakMonitorTimer: number | null = null;
  private chromeKeepAliveTimer: number | null = null;
  private pauseTimer: number | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private state: VoicePlaybackState = {
    playing: false,
    speaker: null,
    engineLabel: 'Audio Studio Neural',
    activeClause: '',
    isPausing: false,
    browserTier: 'none',
    stopSeq: 0,
  };

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.refreshVoices();
      window.speechSynthesis.onvoiceschanged = () => this.refreshVoices();
    }
  }

  private refreshVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.voices = window.speechSynthesis.getVoices();
    const tier = this.detectBrowserVoiceTier();
    this.updateState({ browserTier: tier });
  }

  private isIndonesianVoice(v: SpeechSynthesisVoice): boolean {
    const lang = (v.lang || '').toLowerCase().replace(/_/g, '-');
    return lang === 'ind' || lang.startsWith('id');
  }

  public detectBrowserVoiceTier(): BrowserVoiceTier {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const fresh = window.speechSynthesis.getVoices();
      if (fresh.length > 0) this.voices = fresh;
    }
    const idVoices = this.voices.filter((v) => this.isIndonesianVoice(v));
    if (idVoices.length === 0) return 'none';

    const hasNatural = idVoices.some((v) =>
      /(natural|neural|online|google|gadis|ardi|damayanti|siska|enhanced|premium)/i.test(v.name),
    );
    if (hasNatural) return 'natural';

    const onlyRobotic = idVoices.every((v) => /(espeak|mbrola|festival)/i.test(v.name));
    return onlyRobotic ? 'robotic' : 'basic';
  }

  private isFemaleVoiceName(name: string): boolean {
    return /(gadis|damayanti|siska|putri|sari|citra|intan|mega|devi|female|woman|perempuan|wanita|id-id-x-idc|id-id-x-ide)/i.test(
      name,
    );
  }

  private isMaleVoiceName(name: string): boolean {
    return /(ardi|andika|bima|dimas|wira|bagas|bayu|reza|male|man|laki|pria|id-id-x-idd|id-id-x-idf)/i.test(
      name,
    );
  }

  private scoreVoiceForSpeaker(v: SpeechSynthesisVoice, speaker: SpeakerId): number {
    let score = 0;
    const n = v.name.toLowerCase();
    const isFemale = this.isFemaleVoiceName(n);
    const isMale = this.isMaleVoiceName(n);

    if (/(natural|neural|online)/i.test(n)) score += 120;
    if (/google/i.test(n)) score += 100;
    if (/(gadis|damayanti|siska|ardi|andika)/i.test(n)) score += 80;
    if (!v.localService) score += 25;
    if (/(espeak|mbrola|festival)/i.test(n)) score -= 90;

    if (speaker === 'nara') {
      if (isFemale) score += 300;
      if (isMale) score -= 300;
    } else {
      if (isMale) score += 300;
      if (isFemale) score -= 300;
    }
    return score;
  }

  private pickIndonesianVoicePair(speaker: SpeakerId): {
    voice: SpeechSynthesisVoice | null;
    isDistinctVoice: boolean;
    hasNativeGenderMatch: boolean;
  } {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const fresh = window.speechSynthesis.getVoices();
      if (fresh.length > 0) this.voices = fresh;
    }
    const idVoices = this.voices.filter((v) => this.isIndonesianVoice(v));
    if (idVoices.length === 0) {
      return { voice: null, isDistinctVoice: false, hasNativeGenderMatch: false };
    }

    const naraRanked = [...idVoices].sort(
      (a, b) => this.scoreVoiceForSpeaker(b, 'nara') - this.scoreVoiceForSpeaker(a, 'nara'),
    );
    const rakaRanked = [...idVoices].sort(
      (a, b) => this.scoreVoiceForSpeaker(b, 'raka') - this.scoreVoiceForSpeaker(a, 'raka'),
    );

    const naraVoice = naraRanked[0] ?? null;
    let rakaVoice = rakaRanked[0] ?? null;

    // Guarantee distinct OS voices whenever >=2 non-robotic Indonesian voices exist
    if (naraVoice && rakaVoice && naraVoice.name === rakaVoice.name && idVoices.length >= 2) {
      const altRaka = rakaRanked.find(
        (v) => v.name !== naraVoice.name && !/(espeak|mbrola|festival)/i.test(v.name),
      );
      if (altRaka) rakaVoice = altRaka;
    }

    const chosen = speaker === 'nara' ? naraVoice : rakaVoice;
    const isDistinctVoice = Boolean(
      naraVoice && rakaVoice && naraVoice.name !== rakaVoice.name,
    );
    const hasNativeGenderMatch = Boolean(
      chosen &&
        (speaker === 'nara'
          ? this.isFemaleVoiceName(chosen.name)
          : this.isMaleVoiceName(chosen.name)),
    );

    return { voice: chosen, isDistinctVoice, hasNativeGenderMatch };
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  public getState(): VoicePlaybackState {
    return this.state;
  }

  public getStopSeq(): number {
    return this.state.stopSeq;
  }

  private updateState(patch: Partial<VoicePlaybackState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn(this.state));
  }

  public stop() {
    this.token += 1;
    if (this.pauseTimer !== null) {
      window.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (this.speakMonitorTimer !== null) {
      window.clearInterval(this.speakMonitorTimer);
      this.speakMonitorTimer = null;
    }
    if (this.chromeKeepAliveTimer !== null) {
      window.clearInterval(this.chromeKeepAliveTimer);
      this.chromeKeepAliveTimer = null;
    }
    this.activeUtterance = null;
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.src = '';
      this.activeAudio = null;
    }
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel quirk
      }
    }
    this.updateState({
      playing: false,
      speaker: null,
      activeClause: '',
      isPausing: false,
      stopSeq: this.state.stopSeq + 1,
    });
  }

  public playGentleChime(kind: 'calm' | 'praise' = 'calm') {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const notes = kind === 'praise' ? [523.25, 659.25, 783.99] : [392.0, 493.88];
      const now = ctx.currentTime;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.0001, now + i * 0.09);
        gain.gain.linearRampToValueAtTime(0.045, now + i * 0.09 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.5);
      });
      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 1000);
    } catch {
      // Ignore autoplay restrictions gracefully
    }
  }

  private resolvePublicUrl(url: string): string {
    if (!url.startsWith('/')) return url;
    const base = import.meta.env.BASE_URL || '/';
    const normBase = base.endsWith('/') ? base : `${base}/`;
    if (normBase !== '/' && url.startsWith(normBase)) {
      return url;
    }
    return `${normBase}${url.slice(1)}`;
  }

  public async playStudioClip(
    url: string,
    speaker: SpeakerId,
    caption = '',
  ): Promise<boolean> {
    this.stop();
    const myToken = this.token;
    const studioLabel =
      speaker === 'nara'
        ? 'Kak Nara · Studio Neural (Feminin)'
        : 'Kak Raka · Studio Neural (Maskulin)';
    return this.playAudioUrl(
      this.resolvePublicUrl(url),
      speaker,
      studioLabel,
      caption,
      myToken,
    );
  }

  private playAudioUrl(
    url: string,
    speaker: SpeakerId,
    engineLabel: string,
    caption: string,
    myToken: number,
    revokeOnEnd = false,
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (myToken !== this.token || typeof Audio === 'undefined') {
        resolve(false);
        return;
      }
      const resolvedUrl = revokeOnEnd ? url : this.resolvePublicUrl(url);
      const audio = new Audio(resolvedUrl);
      this.activeAudio = audio;
      if (revokeOnEnd) this.activeObjectUrl = url;

      this.updateState({
        playing: true,
        speaker,
        engineLabel,
        activeClause: caption,
        isPausing: false,
      });

      const cleanup = (ok: boolean) => {
        if (this.activeAudio === audio) this.activeAudio = null;
        if (revokeOnEnd && this.activeObjectUrl === url) {
          URL.revokeObjectURL(url);
          this.activeObjectUrl = null;
        }
        if (myToken === this.token) {
          this.updateState({
            playing: false,
            speaker: null,
            activeClause: '',
            isPausing: false,
          });
        }
        resolve(ok);
      };

      audio.onended = () => cleanup(true);
      audio.onerror = () => cleanup(false);
      audio.play().catch(() => cleanup(false));
    });
  }

  private async tryCloudNeuralTTS(
    text: string,
    speaker: SpeakerId,
    pace: VoicePace,
    cloudConfig?: CloudAIConfig,
    myToken?: number,
  ): Promise<boolean> {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (!supabaseUrl || !supabaseKey || myToken !== this.token) return false;

    // Gemini / Groq / OpenRouter keys are chat-only; avoid sending non-TTS keys to TTS mode
    const ttsApiKey =
      cloudConfig?.provider === 'openai-compatible' ? cloudConfig.apiKey : undefined;

    const spokenText = normalizeIndonesianMathSpeech(text)
      .replace(/[()[\]{}"'“”‘’]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/ai-companion`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({
          mode: 'tts',
          text: spokenText,
          speaker,
          pace,
          provider: cloudConfig?.provider ?? 'supabase-edge',
          apiKey: ttsApiKey || undefined,
          ttsVoice: cloudConfig?.ttsVoice || undefined,
        }),
      });
      if (myToken !== this.token || !res.ok) return false;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('audio')) return false;

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const cloudLabel =
        speaker === 'nara'
          ? 'Kak Nara · Cloud Neural (Feminin)'
          : 'Kak Raka · Cloud Neural (Maskulin)';
      return this.playAudioUrl(blobUrl, speaker, cloudLabel, text, myToken, true);
    } catch {
      return false;
    }
  }

  /**
   * Gabungkan fragmen sangat pendek (< 32 huruf) agar pengucapan browser mengalir
   * alami tanpa jeda patah-patah yang bikin suara tertinggal dari gerakan 3D.
   */
  private coalesceBrowserSegments(segments: SpeechSegment[]): SpeechSegment[] {
    if (segments.length <= 1) return segments;
    const merged: SpeechSegment[] = [];
    for (let i = 0; i < segments.length; i++) {
      const cur = segments[i];
      const next = segments[i + 1];
      if (next && cur.text.length < 32 && cur.pauseAfterMs <= 360) {
        const curSpoken = cur.spokenText || sanitizeSpeechForTTS(cur.text);
        const nextSpoken = next.spokenText || sanitizeSpeechForTTS(next.text);
        merged.push({
          text: `${cur.text}. ${next.text}`.replace(/\.\./g, '.'),
          spokenText: `${curSpoken} ${nextSpoken}`.trim(),
          pauseAfterMs: next.pauseAfterMs,
          rateScale: next.rateScale ?? cur.rateScale,
          pitchScale: next.pitchScale ?? cur.pitchScale,
        });
        i += 1;
      } else {
        merged.push(cur);
      }
    }
    return merged;
  }

  private async speakSegmentsWithBrowser(
    rawSegments: SpeechSegment[],
    speaker: SpeakerId,
    myToken: number,
  ): Promise<void> {
    const segments = this.coalesceBrowserSegments(rawSegments);
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || segments.length === 0) {
      return;
    }

    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      await new Promise<void>((r) => window.setTimeout(r, 45));
      if (myToken !== this.token) return;
    }

    const { voice, isDistinctVoice, hasNativeGenderMatch } = this.pickIndonesianVoicePair(speaker);
    const tier = this.detectBrowserVoiceTier();
    const personaTag = speaker === 'nara' ? 'Kak Nara · Lembut' : 'Kak Raka · Tegas';
    const label =
      tier === 'natural'
        ? `${personaTag} (${voice?.name ?? 'Indonesia'})`
        : tier === 'basic'
          ? `${personaTag} (${voice?.name ?? 'Sistem'})`
          : 'Suara Sistem + Teleprompter';

    const useNativeOnlyModulation = isDistinctVoice && hasNativeGenderMatch;
    const basePitch = useNativeOnlyModulation
      ? speaker === 'nara'
        ? 1.04
        : 0.93
      : speaker === 'nara'
        ? 1.18
        : 0.7;
    const rateMultiplier = speaker === 'nara' ? 0.9 : 1.06;
    const pauseFactor = speaker === 'nara' ? 1.15 : 0.85;

    for (let i = 0; i < segments.length; i++) {
      if (myToken !== this.token) return;
      const seg = segments[i];

      this.updateState({
        playing: true,
        speaker,
        engineLabel: label,
        activeClause: seg.text,
        isPausing: false,
      });

      // Speak this clause cleanly without any punctuation, detecting autoplay blocks / silent TTS drivers
      const pureText = seg.spokenText || sanitizeSpeechForTTS(seg.text);
      if (!pureText) continue;

      const spokeAudio = await new Promise<boolean>((resolve) => {
        if (myToken !== this.token) {
          resolve(true);
          return;
        }
        const utter = new SpeechSynthesisUtterance(pureText);
        // Strong reference keeps Chrome/Android GC from collecting utterance before onend
        this.activeUtterance = utter;
        utter.lang = voice?.lang || 'id-ID';
        if (voice) utter.voice = voice;
        utter.rate = Math.max(0.72, Math.min(1.22, (seg.rateScale ?? 0.94) * rateMultiplier));
        utter.pitch = Math.max(0.65, Math.min(1.38, basePitch * (seg.pitchScale ?? 1)));

        let settled = false;
        let started = false;
        let quietPolls = 0;
        let probeTimer = 0;
        let safetyTimer = 0;

        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (probeTimer) window.clearTimeout(probeTimer);
          if (safetyTimer) window.clearTimeout(safetyTimer);
          if (this.speakMonitorTimer !== null) {
            window.clearInterval(this.speakMonitorTimer);
            this.speakMonitorTimer = null;
          }
          if (this.chromeKeepAliveTimer !== null) {
            window.clearInterval(this.chromeKeepAliveTimer);
            this.chromeKeepAliveTimer = null;
          }
          if (this.activeUtterance === utter) this.activeUtterance = null;
          resolve(ok);
        };

        utter.onstart = () => {
          started = true;
          quietPolls = 0;
          if (probeTimer) {
            window.clearTimeout(probeTimer);
            probeTimer = 0;
          }
        };
        utter.onend = () => finish(true);
        utter.onerror = () => finish(started);

        // Fallback poll: Chrome/Linux sometimes omits `onend` after audio finishes
        this.speakMonitorTimer = window.setInterval(() => {
          if (settled || myToken !== this.token) return;
          const synth = window.speechSynthesis;
          if (synth.speaking || synth.pending) {
            started = true;
            quietPolls = 0;
          } else if (started) {
            quietPolls += 1;
            if (quietPolls >= 2) {
              finish(true);
            }
          }
        }, 150);

        // Keep-alive prevents Chromium from silently pausing >10s utterances
        this.chromeKeepAliveTimer = window.setInterval(() => {
          if (!settled && window.speechSynthesis.speaking) {
            window.speechSynthesis.resume();
          }
        }, 3500);

        // 1600ms startup allowance lets slower Android/Windows TTS initialize without false fallback
        probeTimer = window.setTimeout(() => {
          if (
            !settled &&
            !started &&
            !window.speechSynthesis.speaking &&
            !window.speechSynthesis.pending
          ) {
            window.speechSynthesis.cancel();
            finish(false);
          }
        }, 1600);

        const safetyMs = Math.max(5000, seg.text.length * 145);
        safetyTimer = window.setTimeout(() => finish(true), safetyMs);

        try {
          window.speechSynthesis.speak(utter);
        } catch {
          finish(false);
        }
      });

      if (myToken !== this.token) return;

      if (!spokeAudio) {
        await this.runSilentTeleprompter(segments.slice(i), speaker, myToken);
        return;
      }

      // Silent breath pause between clauses
      if (seg.pauseAfterMs > 0 && i < segments.length - 1) {
        this.updateState({ isPausing: true });
        await new Promise<void>((resolve) => {
          this.pauseTimer = window.setTimeout(() => {
            this.pauseTimer = null;
            resolve();
          }, Math.min(340, Math.round(seg.pauseAfterMs * pauseFactor)));
        });
      }
    }
  }

  private async runSilentTeleprompter(
    segments: SpeechSegment[],
    speaker: SpeakerId,
    myToken: number,
  ): Promise<void> {
    this.playGentleChime('calm');
    for (const seg of segments) {
      if (myToken !== this.token) return;
      this.updateState({
        playing: true,
        speaker,
        engineLabel: 'Mode Anti-Robot (Teks Berjeda + Chime)',
        activeClause: seg.text,
        isPausing: false,
      });
      const readMs = Math.max(1500, Math.min(4200, seg.text.split(/\s+/).length * 420));
      await new Promise<void>((resolve) => {
        this.pauseTimer = window.setTimeout(() => {
          this.pauseTimer = null;
          resolve();
        }, readMs);
      });
      if (myToken !== this.token) return;
      this.updateState({ isPausing: true });
      await new Promise<void>((resolve) => {
        this.pauseTimer = window.setTimeout(() => {
          this.pauseTimer = null;
          resolve();
        }, Math.max(300, seg.pauseAfterMs));
      });
    }
  }

  public async playNarration(
    narration: NaturalNarration,
    options?: {
      voiceMode?: VoiceMode;
      pace?: VoicePace;
      cloudConfig?: CloudAIConfig;
      preferStudioClip?: boolean;
    },
  ): Promise<void> {
    this.stop();
    const myToken = this.token;
    const mode = options?.voiceMode ?? 'auto';
    const pace = options?.pace ?? 'calm';

    // 1. Play studio clip directly when requested or when studio-only mode has a clip
    if (narration.studioClip && (options?.preferStudioClip || mode === 'studio-only')) {
      const studioLabel =
        narration.speaker === 'nara'
          ? 'Kak Nara · Studio Neural (Feminin)'
          : 'Kak Raka · Studio Neural (Maskulin)';
      const ok = await this.playAudioUrl(
        narration.studioClip,
        narration.speaker,
        studioLabel,
        narration.displayText,
        myToken,
      );
      if (ok || myToken !== this.token) return;
    }

    // 2. Cloud Neural TTS when requested or configured with a TTS-capable provider
    if (
      mode === 'cloud-neural' ||
      (options?.cloudConfig?.provider === 'openai-compatible' && options?.cloudConfig?.apiKey)
    ) {
      const ok = await this.tryCloudNeuralTTS(
        narration.displayText,
        narration.speaker,
        pace,
        options?.cloudConfig,
        myToken,
      );
      if (ok || myToken !== this.token) return;
    }

    // 3. Studio-only anti-robot mode: if no studio clip exists for dynamic text, use calm teleprompter + chime (never robot TTS)
    if (mode === 'studio-only') {
      await this.runSilentTeleprompter(narration.segments, narration.speaker, myToken);
      if (myToken === this.token) {
        this.updateState({ playing: false, speaker: null, activeClause: '', isPausing: false });
      }
      return;
    }

    // 4. Auto mode: use browser speechSynthesis (even if getVoices() is lazy) unless robotic
    const tier = this.detectBrowserVoiceTier();
    if (tier === 'robotic') {
      if (narration.studioClip) {
        const ok = await this.playAudioUrl(
          narration.studioClip,
          narration.speaker,
          'Suara Studio Neural (Anti-Robot)',
          narration.displayText,
          myToken,
        );
        if (ok || myToken !== this.token) return;
      }
      await this.runSilentTeleprompter(narration.segments, narration.speaker, myToken);
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      await this.speakSegmentsWithBrowser(narration.segments, narration.speaker, myToken);
    } else if (narration.studioClip) {
      const ok = await this.playAudioUrl(
        narration.studioClip,
        narration.speaker,
        'Suara Studio Neural',
        narration.displayText,
        myToken,
      );
      if (!ok && myToken === this.token) {
        await this.runSilentTeleprompter(narration.segments, narration.speaker, myToken);
      }
    } else {
      await this.runSilentTeleprompter(narration.segments, narration.speaker, myToken);
    }

    if (myToken === this.token) {
      this.updateState({ playing: false, speaker: null, activeClause: '', isPausing: false });
    }
  }

  public async speakPlain(
    text: string,
    speaker: SpeakerId = 'raka',
    options?: {
      voiceMode?: VoiceMode;
      pace?: VoicePace;
      cloudConfig?: CloudAIConfig;
      studioClip?: string;
      preferStudioClip?: boolean;
    },
  ): Promise<void> {
    const segments = buildProsodySegments(text, options?.pace ?? 'calm', 'steady');
    return this.playNarration(
      {
        speaker,
        displayText: text,
        studioClip: options?.studioClip,
        segments,
        traces: [],
      },
      options,
    );
  }
}

export const voiceDirector = new VoiceDirector();
