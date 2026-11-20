import { registerPlugin } from '@capacitor/core';
import { isNative } from './device';

/**
 * Phát âm tiếng Anh (bản 4.5). Thử lần lượt:
 * 1. App Android: plugin gốc `FitSpeech` (SpeechPlugin.java, TextToSpeech của máy).
 * 2. Web Speech API — chỉ khi máy thật sự có giọng tiếng Anh (Linux thường có
 *    speechSynthesis nhưng 0 giọng, đọc "im lặng").
 * 3. File mp3 đọc sẵn từ Google Translate (cần mạng; chỉ gửi đi đúng từ/câu tiếng Anh).
 */
interface NativeSpeech {
  speak(o: { text: string; rate?: number }): Promise<{ ok: boolean }>;
}

const FitSpeech = registerPlugin<NativeSpeech>('FitSpeech');

/** Giọng tiếng Anh của máy; danh sách giọng nạp chậm nên chờ tối đa ~0,6 giây. */
async function englishVoice(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice | null> {
  let voices = synth.getVoices();
  if (voices.length === 0) {
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      synth.addEventListener('voiceschanged', done, { once: true });
      window.setTimeout(done, 600);
    });
    voices = synth.getVoices();
  }
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
    null
  );
}

let audio: HTMLAudioElement | null = null;

/** Phát mp3 đọc sẵn (dự phòng khi máy không có giọng đọc). */
async function speakOnline(text: string, rate: number): Promise<boolean> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=en&client=tw-ob&q=${encodeURIComponent(text.slice(0, 200))}`;
  try {
    audio?.pause();
    audio = new Audio(url);
    audio.playbackRate = Math.max(0.5, Math.min(1, rate));
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

/** Đọc `text` bằng giọng tiếng Anh. Trả false nếu không đọc được bằng cách nào. */
export async function speak(text: string, rate = 0.9): Promise<boolean> {
  const t = text.trim();
  if (!t) return false;
  if (isNative()) {
    try {
      await FitSpeech.speak({ text: t, rate });
      return true;
    } catch {
      // Máy chưa có giọng tiếng Anh: thử cách khác bên dưới.
    }
  }
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  if (synth && typeof SpeechSynthesisUtterance !== 'undefined') {
    const voice = await englishVoice(synth);
    if (voice) {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(t);
      u.lang = voice.lang;
      u.voice = voice;
      u.rate = rate;
      synth.speak(u);
      return true;
    }
  }
  return speakOnline(t, rate);
}
