/**
 * Âm thanh của app, tổng hợp bằng Web Audio (không cần file âm thanh).
 *
 * App gọi `configureSound` mỗi khi cài đặt / shop đổi; các nơi khác chỉ
 * gọi `sfx('...')` hoặc `voiceBlip()`. Chưa có thao tác chạm nào thì
 * trình duyệt chưa cho phát — lúc đó lời gọi bị bỏ qua, không lỗi.
 */

export type Sfx =
  | 'tap'
  | 'open'
  | 'confirm'
  | 'success'
  | 'fail'
  | 'coin'
  | 'purchase'
  | 'error'
  | 'rankup'
  | 'milestone'
  | 'evolve'
  | 'message';

/** Bộ giọng Nhãn Thần mua trong shop; undefined = giọng mặc định. */
export type VoiceId =
  | 'voice-radar'
  | 'voice-crystal'
  | 'voice-mech'
  | 'voice-void'
  | 'voice-chime'
  | 'voice-alien'
  | 'voice-pixel'
  | 'voice-whale'
  | 'voice-wave'
  | 'voice-bubble';

/** Thang ngũ cung cho Hộp nhạc: chữ nào cũng ra nốt hợp nhau. */
const MUSIC_BOX = [1047, 1175, 1319, 1568, 1760, 2093];
let chimeStep = 0;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let voice: string | undefined;
let lastBlip = 0;

export function configureSound(opts: { enabled: boolean; voice?: string }) {
  enabled = opts.enabled;
  voice = opts.voice;
}

function audio(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!ctx) {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.2;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

interface Tone {
  freq: number;
  /** Tần số cuối (trượt dần), mặc định giữ nguyên. */
  to?: number;
  type?: OscillatorType;
  dur: number;
  gain?: number;
  delay?: number;
  attack?: number;
  /** Lọc thông thấp (Hz) cho tiếng đục hơn. */
  lowpass?: number;
  detune?: number;
  /** Nút đích (mặc định master); dùng để đưa qua reverb. */
  out?: AudioNode;
}

function tone(a: AudioContext, t: Tone) {
  const start = a.currentTime + (t.delay ?? 0);
  const end = start + t.dur;
  const osc = a.createOscillator();
  osc.type = t.type ?? 'sine';
  osc.frequency.setValueAtTime(t.freq, start);
  if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, end);
  if (t.detune) osc.detune.value = t.detune;
  const g = a.createGain();
  const peak = t.gain ?? 0.5;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + (t.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  let node: AudioNode = osc;
  if (t.lowpass) {
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = t.lowpass;
    osc.connect(f);
    node = f;
  }
  node.connect(g).connect(t.out ?? master!);
  osc.start(start);
  osc.stop(end + 0.02);
}

function noise(
  a: AudioContext,
  dur: number,
  gain = 0.3,
  delay = 0,
  cutoff = 800,
  type: BiquadFilterType = 'highpass',
  out?: AudioNode,
  /** true: to dần rồi tắt đột ngột (kiểu cymbal ngược, dồn trước cú nổ). */
  swell = false,
) {
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (swell ? (i / len) ** 2 : 1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = cutoff;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(out ?? master!);
  src.start(a.currentTime + delay);
}

let reverbIn: GainNode | null = null;

/**
 * Bus "điện ảnh": tín hiệu đi thẳng ra loa + qua reverb (phản hồi xung tự
 * tạo, đuôi ~2,6 giây) cho cảm giác không gian rộng, dày tiếng.
 */
function epicBus(a: AudioContext): GainNode {
  if (reverbIn) return reverbIn;
  const input = a.createGain();
  input.gain.value = 1.5;
  const conv = a.createConvolver();
  const len = Math.floor(a.sampleRate * 2.6);
  const ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  conv.buffer = ir;
  const wet = a.createGain();
  wet.gain.value = 0.32;
  input.connect(master!);
  input.connect(conv).connect(wet).connect(master!);
  reverbIn = input;
  return input;
}

/** Tiếng rung FM (tần số dao động theo LFO) cho giọng ngoài hành tinh. */
function fm(a: AudioContext, freq: number, rate: number, depth: number, dur: number, gain: number) {
  const t = a.currentTime;
  const osc = a.createOscillator();
  osc.frequency.value = freq;
  const lfo = a.createOscillator();
  lfo.frequency.value = rate;
  const lfoGain = a.createGain();
  lfoGain.gain.value = depth;
  lfo.connect(lfoGain).connect(osc.frequency);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master!);
  osc.start(t);
  lfo.start(t);
  osc.stop(t + dur + 0.02);
  lfo.stop(t + dur + 0.02);
}

/** Tiếng kim loại: vài hoạ âm không đều (kiểu chuông/đe), tắt nhanh. */
function metal(a: AudioContext, f: number, delay: number, dur: number, gain: number) {
  [1, 2.76, 5.4].forEach((k, i) =>
    tone(a, { freq: f * k, type: 'sine', dur: dur / (1 + i * 0.6), gain: gain / (1 + i * 1.2), delay, attack: 0.002 }),
  );
}

/** Chuỗi nốt (Hz) cách đều nhau. */
function arp(a: AudioContext, notes: number[], step: number, base: Omit<Tone, 'freq'>) {
  notes.forEach((freq, i) => tone(a, { ...base, freq, delay: (base.delay ?? 0) + i * step }));
}

export function sfx(name: Sfx) {
  const a = audio();
  if (!a) return;
  // Âm dịu: chỉ sine/triangle, có lọc bớt tần số cao, không tiếng rè.
  switch (name) {
    case 'tap':
      tone(a, { freq: 520, to: 440, type: 'sine', dur: 0.05, gain: 0.12 });
      break;
    case 'open':
      tone(a, { freq: 440, to: 660, type: 'sine', dur: 0.12, gain: 0.15 });
      break;
    case 'confirm':
      tone(a, { freq: 523, type: 'triangle', dur: 0.1, gain: 0.22, lowpass: 2500 });
      tone(a, { freq: 784, type: 'triangle', dur: 0.2, gain: 0.22, lowpass: 2500, delay: 0.08 });
      break;
    case 'success':
      arp(a, [523, 659, 784, 1047], 0.075, { type: 'triangle', dur: 0.25, gain: 0.2, lowpass: 3000 });
      break;
    case 'fail':
      tone(a, { freq: 220, to: 110, type: 'sine', dur: 0.45, gain: 0.25 });
      tone(a, { freq: 165, to: 82, type: 'triangle', dur: 0.5, gain: 0.14, lowpass: 800, delay: 0.05 });
      break;
    case 'coin':
      tone(a, { freq: 1319, type: 'sine', dur: 0.07, gain: 0.12 });
      tone(a, { freq: 1760, type: 'sine', dur: 0.2, gain: 0.12, delay: 0.07 });
      break;
    case 'purchase':
      arp(a, [784, 988, 1175, 1568], 0.06, { type: 'sine', dur: 0.3, gain: 0.16 });
      break;
    case 'error':
      tone(a, { freq: 220, type: 'triangle', dur: 0.09, gain: 0.14, lowpass: 900 });
      tone(a, { freq: 185, type: 'triangle', dur: 0.12, gain: 0.14, lowpass: 900, delay: 0.11 });
      break;
    case 'rankup':
      rankUpSound('metal', 8, 0.4, 0.13, 1.51);
      break;
    case 'milestone':
      arp(a, [659, 784, 988, 1319], 0.09, { type: 'triangle', dur: 0.4, gain: 0.2, lowpass: 3000 });
      tone(a, { freq: 110, to: 60, type: 'sine', dur: 0.35, gain: 0.35 });
      break;
    case 'evolve':
      evolveSound(1.3, 8, 1.45, 0.11, 2.4);
      break;
    case 'message':
      blip(a, voice, 1);
      break;
  }
}

export type RankMaterial = 'metal' | 'crystal' | 'arcane' | 'fire' | 'legend';

/**
 * Âm thanh lên rank khớp với hiệu ứng lắp ráp: mỗi mảnh khớp một tiếng theo
 * chất liệu, lúc khoá thì một tiếng chốt lớn, rồi giai điệu chiến thắng nhẹ.
 */
export function rankUpSound(mat: RankMaterial, pieces: number, snap0: number, step: number, lock: number) {
  const a = audio();
  if (!a) return;
  const out = epicBus(a);
  const PENTA = [1568, 1760, 2093, 2349, 2637, 3136];

  // 1. Lắp ráp: trống trầm kiểu taiko mỗi mảnh khớp + lớp chất liệu nhẹ bên trên.
  for (let i = 0; i < pieces; i++) {
    const t = snap0 + i * step;
    const k = 0.6 + (i / pieces) * 0.5; // dồn mạnh dần
    tone(a, { freq: 72, to: 44, type: 'sine', dur: 0.28, gain: 0.5 * k, delay: t, attack: 0.003, out });
    noise(a, 0.1, 0.18 * k, t, 320, 'lowpass', out);
    switch (mat) {
      case 'metal':
      case 'legend':
        metal(a, 420 + Math.random() * 80, t, 0.25, 0.08);
        break;
      case 'crystal':
        tone(a, { freq: PENTA[i % PENTA.length], type: 'sine', dur: 0.5, gain: 0.05, delay: t, attack: 0.003, out });
        break;
      case 'arcane':
        tone(a, { freq: 300 + i * 40, to: 600 + i * 60, type: 'sine', dur: 0.25, gain: 0.05, delay: t, attack: 0.05, out });
        break;
      case 'fire':
        noise(a, 0.2, 0.08, t, 900, 'lowpass', out);
        break;
    }
  }

  // 2. Dồn lực trước cú khoá: tiếng rít to dần rồi cắt phụt.
  const riseFrom = snap0 + 0.2;
  noise(a, lock - riseFrom, 0.14, riseFrom, 2500, 'highpass', out, true);
  tone(a, { freq: 110, to: 220, type: 'triangle', dur: lock - riseFrom, gain: 0.08, delay: riseFrom, attack: lock - riseFrom - 0.05, lowpass: 900, out });

  // 3. Khoá: cú nổ sub-bass + rung nền + "BRAAM" trầm kiểu trailer phim.
  tone(a, { freq: 85, to: 26, type: 'sine', dur: 1.8, gain: 0.95, delay: lock, attack: 0.004, out });
  tone(a, { freq: 170, to: 55, type: 'triangle', dur: 0.35, gain: 0.45, delay: lock, attack: 0.002, out });
  noise(a, 1.1, 0.45, lock, 260, 'lowpass', out);
  noise(a, 0.25, 0.12, lock, 1800, 'lowpass', out);
  [55, 55.4, 82.4, 110, 110.6].forEach((f) =>
    tone(a, { freq: f, type: 'sawtooth', dur: 2.4, gain: 0.1, delay: lock + 0.02, attack: 0.06, lowpass: 650, out }),
  );

  // Chữ ký chất liệu ngay sau cú khoá.
  switch (mat) {
    case 'metal':
      metal(a, 660, lock + 0.02, 1.5, 0.12);
      break;
    case 'crystal':
      [1047, 1319, 1568, 2093].forEach((f, i) =>
        tone(a, { freq: f, type: 'sine', dur: 1.8, gain: 0.06, delay: lock + 0.05 + i * 0.03, out }),
      );
      break;
    case 'arcane':
      [262, 330, 392, 523].forEach((f) =>
        tone(a, { freq: f, type: 'triangle', dur: 2, gain: 0.07, delay: lock, attack: 0.2, lowpass: 1500, out }),
      );
      break;
    case 'fire':
      noise(a, 0.9, 0.2, lock + 0.05, 600, 'lowpass', out);
      break;
    case 'legend':
      noise(a, 1.6, 0.3, lock + 0.08, 500, 'lowpass', out);
      tone(a, { freq: 41, to: 30, type: 'sine', dur: 2.2, gain: 0.6, delay: lock + 0.1, out });
      break;
  }

  // 4. Hợp âm hùng tráng + giai điệu kèn đi lên.
  const win = lock + 0.35;
  [131, 196, 262, 330, 392].forEach((f) =>
    tone(a, { freq: f, type: 'sawtooth', dur: 2.6, gain: 0.05, delay: win, attack: 0.25, lowpass: 1400, out }),
  );
  arp(a, [392, 523, 659, 784], 0.13, { type: 'triangle', dur: 0.55, gain: 0.14, lowpass: 2600, delay: win + 0.1, out });
  tone(a, { freq: 1047, type: 'triangle', dur: 1.8, gain: 0.13, lowpass: 2600, delay: win + 0.65, out });
  tone(a, { freq: 523, type: 'triangle', dur: 1.8, gain: 0.1, lowpass: 2000, delay: win + 0.65, out });
}

/**
 * Âm thanh tiến hóa, khớp từng pha của EvolveOverlay:
 *  tụ lực (rung nền trầm dâng lên, tim đập dồn, điện xẹt) → lắp ráp (trống
 *  trầm mỗi mảnh) → bùng nổ (sub-bass, rung nền, "BRAAM") → hợp xướng sáng.
 */
export function evolveSound(chargeEnd: number, pieces: number, snap0: number, step: number, lock: number) {
  const a = audio();
  if (!a) return;
  const out = epicBus(a);

  // 1. Tụ lực: nền trầm dâng dần + nhịp tim nhanh dần + tiếng điện xẹt.
  tone(a, { freq: 45, to: 90, type: 'sawtooth', dur: chargeEnd + 0.1, gain: 0.16, attack: chargeEnd - 0.1, lowpass: 420, out });
  tone(a, { freq: 90, to: 180, type: 'sine', dur: chargeEnd + 0.1, gain: 0.12, attack: chargeEnd - 0.1, out });
  noise(a, chargeEnd, 0.12, 0, 1800, 'highpass', out, true);
  let t = 0;
  let gap = 0.42;
  while (t < chargeEnd - 0.05) {
    tone(a, { freq: 62, to: 40, type: 'sine', dur: 0.16, gain: 0.45, delay: t, attack: 0.003, out });
    t += gap;
    gap = Math.max(0.13, gap * 0.72);
  }
  for (let i = 0; i < 5; i++) {
    noise(a, 0.05, 0.06, 0.35 + i * 0.19 + Math.random() * 0.05, 3000, 'highpass', out);
  }
  // Dạng cũ tan: một hơi hút ngược ngắn.
  noise(a, 0.18, 0.12, chargeEnd - 0.18, 900, 'lowpass', out, true);

  // 2. Lắp ráp: trống trầm mỗi mảnh, mạnh dần.
  for (let i = 0; i < pieces; i++) {
    const at = snap0 + i * step;
    const k = 0.6 + (i / pieces) * 0.5;
    tone(a, { freq: 80, to: 46, type: 'sine', dur: 0.24, gain: 0.45 * k, delay: at, attack: 0.003, out });
    noise(a, 0.08, 0.14 * k, at, 400, 'lowpass', out);
    tone(a, { freq: 880 + i * 110, type: 'sine', dur: 0.18, gain: 0.03, delay: at, out });
  }
  noise(a, lock - snap0, 0.12, snap0, 2600, 'highpass', out, true);

  // 3. Bùng nổ năng lượng.
  tone(a, { freq: 90, to: 24, type: 'sine', dur: 2, gain: 1, delay: lock, attack: 0.004, out });
  tone(a, { freq: 180, to: 60, type: 'triangle', dur: 0.4, gain: 0.45, delay: lock, attack: 0.002, out });
  noise(a, 1.3, 0.5, lock, 240, 'lowpass', out);
  noise(a, 0.4, 0.14, lock, 2000, 'lowpass', out);
  [49, 49.4, 73.4, 98, 98.6].forEach((f) =>
    tone(a, { freq: f, type: 'sawtooth', dur: 2.6, gain: 0.11, delay: lock + 0.02, attack: 0.06, lowpass: 620, out }),
  );

  // Hợp xướng sáng mở ra sau cú nổ (dạng mới hiện thân).
  const glow = lock + 0.4;
  [262, 330, 392, 494, 587].forEach((f, i) =>
    tone(a, { freq: f, type: 'triangle', dur: 2.8, gain: 0.055, delay: glow + i * 0.05, attack: 0.35, lowpass: 2200, out }),
  );
  arp(a, [784, 988, 1175, 1568], 0.12, { type: 'sine', dur: 0.9, gain: 0.07, delay: glow + 0.3, out });
}

/**
 * Âm thanh Nhãn Thần mở mắt (khớp hoạt ảnh trong kênh chat, ~2,4s):
 *  0–0,6s khe sáng: nền trầm dâng + 2 nhịp tim;
 *  0,6–1,25s mí mắt mở: tiếng rền như cửa đá trượt + rít dồn;
 *  1,25s mắt mở hẳn: cú nổ trầm + hợp âm huyền bí + lấp lánh.
 */
export function awakenSound() {
  const a = audio();
  if (!a) return;
  const out = epicBus(a);
  tone(a, { freq: 41, to: 62, type: 'sawtooth', dur: 1.3, gain: 0.14, attack: 1, lowpass: 380, out });
  tone(a, { freq: 82, to: 124, type: 'sine', dur: 1.3, gain: 0.1, attack: 1, out });
  [0.08, 0.42].forEach((t, i) => {
    tone(a, { freq: 60, to: 38, type: 'sine', dur: 0.2, gain: 0.5 + i * 0.1, delay: t, attack: 0.003, out });
    tone(a, { freq: 55, to: 36, type: 'sine', dur: 0.18, gain: 0.35, delay: t + 0.16, attack: 0.003, out });
  });
  // Mí mắt mở: tiếng rền đá trượt (nhiễu lọc thấp to dần) + rít dồn.
  noise(a, 0.65, 0.3, 0.6, 520, 'lowpass', out, true);
  noise(a, 0.65, 0.09, 0.6, 2400, 'highpass', out, true);
  // Mắt mở hẳn.
  const t = 1.25;
  tone(a, { freq: 88, to: 26, type: 'sine', dur: 1.6, gain: 0.9, delay: t, attack: 0.004, out });
  noise(a, 0.9, 0.35, t, 260, 'lowpass', out);
  [55, 55.5, 82.4, 110].forEach((f) =>
    tone(a, { freq: f, type: 'sawtooth', dur: 1.8, gain: 0.09, delay: t + 0.02, attack: 0.05, lowpass: 600, out }),
  );
  [220, 330, 440, 494, 659].forEach((f, i) =>
    tone(a, { freq: f, type: 'triangle', dur: 2.2, gain: 0.05, delay: t + 0.1 + i * 0.04, attack: 0.25, lowpass: 2000, out }),
  );
  arp(a, [1319, 1760, 2093, 2637], 0.09, { type: 'sine', dur: 0.6, gain: 0.05, delay: t + 0.2, out });
  // Vòng sóng thứ hai.
  tone(a, { freq: 70, to: 40, type: 'sine', dur: 0.4, gain: 0.35, delay: 1.4, attack: 0.003, out });
}

/** Một tiếng "tín hiệu" theo bộ giọng; `k` 0–1 đổi cao độ cho đỡ đều. */
function blip(a: AudioContext, v: string | undefined, k: number) {
  const jitter = 0.9 + k * 0.2;
  switch (v as VoiceId | undefined) {
    case 'voice-radar':
      tone(a, { freq: 1100 * jitter, type: 'sine', dur: 0.05, gain: 0.06, attack: 0.003 });
      break;
    case 'voice-crystal':
      tone(a, { freq: 1760 * jitter, type: 'sine', dur: 0.14, gain: 0.06 });
      tone(a, { freq: 2637 * jitter, type: 'sine', dur: 0.18, gain: 0.025 });
      break;
    case 'voice-mech':
      tone(a, { freq: 170 * jitter, type: 'triangle', dur: 0.07, gain: 0.12, lowpass: 700 });
      break;
    case 'voice-void':
      tone(a, { freq: 196 * jitter, type: 'sine', dur: 0.22, gain: 0.12 });
      tone(a, { freq: 196 * jitter, type: 'sine', dur: 0.22, gain: 0.08, detune: 15 });
      break;
    case 'voice-chime': {
      // Đi lên/xuống theo bậc để nghe thành giai điệu thay vì nốt ngẫu nhiên.
      chimeStep = (chimeStep + (k > 0.5 ? 1 : MUSIC_BOX.length - 1)) % MUSIC_BOX.length;
      const f = MUSIC_BOX[chimeStep];
      tone(a, { freq: f, type: 'sine', dur: 0.5, gain: 0.07, attack: 0.002 });
      tone(a, { freq: f * 2, type: 'sine', dur: 0.25, gain: 0.02, attack: 0.002 });
      break;
    }
    case 'voice-alien':
      fm(a, 520 * jitter, 7 + k * 6, 60, 0.16, 0.08);
      break;
    case 'voice-pixel':
      [0, 0.035, 0.07].forEach((d, i) =>
        tone(a, { freq: 660 * jitter * [1, 1.26, 1.5][i], type: 'triangle', dur: 0.035, gain: 0.07, delay: d, lowpass: 2400, attack: 0.002 }),
      );
      break;
    case 'voice-whale':
      tone(a, { freq: 150 * jitter, to: 230 * jitter, type: 'sine', dur: 0.35, gain: 0.12, attack: 0.06 });
      tone(a, { freq: 300 * jitter, to: 460 * jitter, type: 'sine', dur: 0.3, gain: 0.03, attack: 0.06 });
      break;
    case 'voice-wave':
      // Sóng vỗ: tiếng xì nước đục (nhiễu lọc thấp) dâng rồi tan + tiếng ì trầm của biển.
      noise(a, 0.3, 0.1, 0, 520 + k * 520, 'lowpass');
      tone(a, { freq: 110 * jitter, to: 84 * jitter, type: 'sine', dur: 0.3, gain: 0.07, attack: 0.07 });
      break;
    case 'voice-bubble':
      // Bong bóng nổi: nốt sine trượt lên nhanh ("bloop"), đôi khi vỡ thành hai bóng.
      tone(a, { freq: 360 * jitter, to: 900 * jitter, type: 'sine', dur: 0.09, gain: 0.11, attack: 0.004 });
      if (k > 0.55) tone(a, { freq: 520 * jitter, to: 1250 * jitter, type: 'sine', dur: 0.07, gain: 0.07, delay: 0.045, attack: 0.004 });
      break;
    default:
      tone(a, { freq: 820 * jitter, to: 700 * jitter, type: 'sine', dur: 0.05, gain: 0.06 });
  }
}

/** Gọi cho mỗi từ Nhãn Thần gõ ra; tự giãn nhịp để không ồn. */
export function voiceBlip() {
  const now = performance.now();
  if (now - lastBlip < 70) return;
  lastBlip = now;
  const a = audio();
  if (a) blip(a, voice, Math.random());
}

/** Nghe thử một bộ giọng trong shop (kể cả chưa mua). */
export function previewVoice(id: string) {
  const a = audio();
  if (!a) return;
  for (let i = 0; i < 5; i++) {
    window.setTimeout(() => {
      const b = audio();
      if (b) blip(b, id, Math.random());
    }, i * 110);
  }
}

/** Tiếng viên đá rơi xuống nước (hiệu ứng Sóng chạm): "tõm" trầm, nước bắn, rồi một bong bóng nổi. */
export function stoneDrop() {
  const a = audio();
  if (!a) return;
  const k = Math.random();
  tone(a, { freq: 560 + k * 140, to: 150, type: 'sine', dur: 0.17, gain: 0.11, attack: 0.003 });
  noise(a, 0.22, 0.05, 0, 1400, 'lowpass');
  noise(a, 0.1, 0.022, 0.015, 3200, 'highpass');
  tone(a, { freq: 300 + k * 80, to: 760 + k * 120, type: 'sine', dur: 0.08, gain: 0.05, delay: 0.09 + k * 0.03, attack: 0.004 });
}
