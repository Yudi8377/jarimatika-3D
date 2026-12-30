import { voiceDirector } from './agents/voiceDirector';

export function speak(text: string): boolean {
  voiceDirector.speakPlain(text, 'raka');
  return true;
}

export function stopSpeaking() {
  voiceDirector.stop();
}
