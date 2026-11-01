/**
 * Phát âm từ tiếng Anh bằng Web Speech API.
 *
 * Trên Android WebView (bản APK), giọng đọc phụ thuộc máy có cài
 * Google Text-to-Speech hay không. Nếu không có, `speak()` trả về
 * false để UI báo cho người dùng thay vì im lặng.
 */

/** Giọng tiếng Anh tốt nhất có trên máy. */
function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  // ưu tiên en-US, sau đó en-GB, sau đó bất kỳ giọng en nào
  const byLang = (lang: string) =>
    voices.find((v) => v.lang.replace('_', '-').toLowerCase() === lang);
  return (
    byLang('en-us') ??
    byLang('en-gb') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
    null
  );
}

/** Có phát âm được không. */
export function canSpeak(): boolean {
  return typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined';
}

/**
 * Đọc to một từ.
 *
 * @returns true nếu đã gửi lệnh đọc, false nếu trình duyệt/máy không hỗ trợ.
 */
export function speak(text: string, rate = 0.9): boolean {
  if (!canSpeak() || !text.trim()) return false;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = rate;
    u.pitch = 1;
    const voice = pickVoice();
    if (voice) u.voice = voice;
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

/**
 * Một số máy Android nạp danh sách giọng bất đồng bộ.
 * Gọi hàm này sớm để danh sách sẵn sàng khi người dùng bấm loa.
 */
export function warmUpVoices(): void {
  if (!canSpeak()) return;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    window.speechSynthesis.getVoices();
  });
}
