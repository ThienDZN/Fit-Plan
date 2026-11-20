import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { daysToEvolve, type MascotSkill } from '../core/mascot';
import type { OracleContext } from '../core/oracle';
import { STR } from '../strings';
import MascotForm from './MascotForm';

/** Màn hình đang mở — Nhãn Thần khịa theo chỗ. */
export type MascotPlace = 'gymmer' | 'stats' | 'toeic' | 'mascot';

/** Mọi số liệu Nhãn Thần cần để nói. */
export interface MascotContext extends OracleContext {
  place: MascotPlace;
}

interface Line {
  text: string;
  /** Câu trả lời / bản dịch, hiện khi chạm vào bong bóng. */
  answer?: string;
}

const pick = <T,>(list: T[], n: number): T => list[Math.abs(n) % list.length];

/** Các câu Nhãn Thần có thể nói với một trí tuệ (skill). */
function linesFor(skill: MascotSkill, ctx: MascotContext, seed: number): Line[] {
  const b = STR.brain;
  switch (skill) {
    case 'roast': {
      const mood =
        ctx.today === 'train'
          ? STR.mascot.train
          : ctx.today === 'rest'
            ? STR.mascot.rest
            : ctx.hour >= 18
              ? STR.mascot.late
              : STR.mascot.waiting;
      const place =
        ctx.place === 'stats' ? STR.mascot.stats : ctx.place === 'toeic' ? STR.mascot.toeic : [];
      return [...mood, ...place].map((text) => ({ text }));
    }
    case 'quiz': {
      if (ctx.words.length === 0) return [{ text: b.quizEmpty }];
      const w = pick(ctx.words, seed * 7 + 3);
      return [{ text: b.quiz(w.en), answer: w.vi }];
    }
    case 'stats':
      return [
        { text: b.statsStreak(ctx.streak) },
        { text: b.statsLevels(ctx.passed, ctx.levels) },
        { text: ctx.evo.next ? b.statsToNext(ctx.evo.toNext, ctx.evo.next.name) : b.statsMax },
      ];
    case 'tips':
      return b.tips.map((text) => ({ text }));
    case 'quotes':
      return b.quotes.map(([text, answer]) => ({ text, answer }));
    case 'forecast': {
      const days = daysToEvolve(ctx.evo.toNext, ctx.lastWeek);
      return [
        {
          text: ctx.evo.next
            ? days == null
              ? b.forecastNone
              : b.forecast(ctx.lastWeek, days)
            : b.statsMax,
        },
        { text: b.forecastStreak(ctx.streak) },
      ];
    }
    case 'report':
      return [{ text: b.report(ctx.recap.trained, ctx.recap.rested, ctx.recap.missed, ctx.recap.burn) }];
    case 'supreme':
      return b.supreme.map((text) => ({ text }));
  }
}

/**
 * Chọn câu thứ `n`: xoay vòng qua các trí tuệ đã mở (trí tuệ mới nhất được
 * gấp đôi lượt). Đủ nguyên liệu tiến hóa thì cứ hai câu nhắc một lần.
 */
function lineAt(ctx: MascotContext, n: number): Line {
  if (ctx.evo.canEvolve && ctx.evo.next && n % 2 === 0) return { text: STR.brain.ready(ctx.evo.next.name) };
  const skills = ctx.evo.skills;
  const turns = skills.length > 1 ? [...skills, skills[skills.length - 1]] : skills;
  return pick(linesFor(pick(turns, n), ctx, n), Math.floor(n / turns.length));
}

/** Biên độ con ngươi (đơn vị hình vẽ): ngang rộng hơn dọc vì mắt hình hạt hạnh nhân. */
const LOOK_X = 9;
const LOOK_Y = 5;

/**
 * Mắt sống cho Nhãn Thần nổi: nhìn theo chỗ người dùng chạm / rê chuột /
 * cuộn trang, rảnh thì đảo mắt ngẫu nhiên, thỉnh thoảng chớp. Ghi thẳng
 * biến CSS lên phần tử nên không vẽ lại React.
 */
function useLivingEyes(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let lastInput = 0;
    let idle = 0;
    const lastScroll = new WeakMap<EventTarget, number>();
    let scrollReset = 0;

    const set = (x: number, y: number) => {
      el.style.setProperty('--look-x', `${(x * LOOK_X).toFixed(1)}px`);
      el.style.setProperty('--look-y', `${(y * LOOK_Y).toFixed(1)}px`);
    };

    /** Nhìn về điểm (cx, cy) trên màn hình. */
    const lookAt = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2);
      const dy = cy - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy) || 1;
      // Gần thì liếc nhẹ, xa thì nhìn hẳn sang.
      const k = Math.min(1, len / 160);
      set((dx / len) * k, (dy / len) * k);
      lastInput = performance.now();
    };

    const blink = () => {
      const svg = el.querySelector('.mascot-form');
      if (!svg) return;
      svg.classList.remove('blink-now');
      void (svg as HTMLElement).getBoundingClientRect();
      svg.classList.add('blink-now');
      window.setTimeout(() => svg.classList.remove('blink-now'), 240);
    };

    const onDown = (e: PointerEvent) => {
      lookAt(e.clientX, e.clientY);
      if (Math.random() < 0.3) blink();
    };
    let moveFrame = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || moveFrame) return;
      moveFrame = requestAnimationFrame(() => {
        moveFrame = 0;
        lookAt(e.clientX, e.clientY);
      });
    };
    // Bắt sự kiện cuộn của cả trang lẫn các khung cuộn bên trong (tab vuốt ngang...).
    const onScroll = (e: Event) => {
      const t = e.target;
      if (!t) return;
      const node = t === document ? document.scrollingElement : (t as Element);
      if (!node) return;
      const y = node.scrollTop;
      const dir = Math.sign(y - (lastScroll.get(t) ?? y));
      lastScroll.set(t, y);
      if (!dir) return;
      // Cuộn xuống thì mắt nhìn xuống theo nội dung, cuộn lên thì nhìn lên.
      set(-0.25, dir * 0.9);
      lastInput = performance.now();
      window.clearTimeout(scrollReset);
      scrollReset = window.setTimeout(() => set(0, 0), 700);
    };

    // Rảnh: mỗi 1,6–4 giây đảo mắt sang một hướng ngẫu nhiên hoặc về giữa.
    const wander = () => {
      if (performance.now() - lastInput > 2500 && !document.hidden) {
        if (Math.random() < 0.3) set(0, 0);
        else {
          const a = Math.random() * Math.PI * 2;
          const k = 0.5 + Math.random() * 0.5;
          set(Math.cos(a) * k, Math.sin(a) * k);
        }
      }
      idle = window.setTimeout(wander, 1600 + Math.random() * 2400);
    };
    idle = window.setTimeout(wander, 1200);

    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => {
      window.clearTimeout(idle);
      window.clearTimeout(scrollReset);
      cancelAnimationFrame(moveFrame);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, [ref]);
}

const POS_KEY = 'fitplan.mascotPos';
const SIZE = 64;
const MARGIN = 8;

/** Vị trí đã lưu, theo tỉ lệ màn hình (0–1) để xoay máy vẫn đúng chỗ. */
function loadPos(): { fx: number; fy: number } | null {
  try {
    const v = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null') as { fx: number; fy: number } | null;
    return v && Number.isFinite(v.fx) && Number.isFinite(v.fy) ? v : null;
  } catch {
    return null;
  }
}

function clampPx(x: number, y: number) {
  return {
    x: Math.max(MARGIN, Math.min(window.innerWidth - SIZE - MARGIN, x)),
    y: Math.max(MARGIN, Math.min(window.innerHeight - SIZE - MARGIN, y)),
  };
}

/** Toạ độ góc trái trên (px) của Nhãn Thần; mặc định góc phải dưới. */
function posPx(p: { fx: number; fy: number } | null) {
  if (!p) return clampPx(window.innerWidth - SIZE - 12, window.innerHeight - SIZE - 16);
  return clampPx(p.fx * window.innerWidth, p.fy * window.innerHeight);
}

/** Tự nói lại mỗi 4 phút. */
const IDLE_MS = 240_000;
const SHOW_MS = 7_000;
/** Câu có đáp án thì để lâu hơn cho kịp chạm. */
const SHOW_ANSWER_MS = 14_000;

/** Nhãn Thần nổi ở góc màn hình; chạm để nghe nói, chạm bong bóng để xem đáp án. */
/** Chạm vào Nhãn Thần mở kênh chat; bong bóng thoại vẫn tự hiện theo nhịp. */
export default function MascotFloat({ ctx, onOpen }: { ctx: MascotContext; onOpen: () => void }) {
  const [talking, setTalking] = useState(false);
  const [line, setLine] = useState<Line>({ text: '' });
  const [revealed, setRevealed] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  useLivingEyes(btnRef);

  // ---- Kéo thả: giữ và kéo để dời Nhãn Thần đi bất kỳ đâu, chạm nhẹ thì mở chat ----
  const [pos, setPos] = useState(() => posPx(loadPos()));
  const [dragging, setDragging] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ id: -1, sx: 0, sy: 0, ox: 0, oy: 0, moved: false, x: 0, y: 0 });

  useEffect(() => {
    const onResize = () => setPos(posPx(loadPos()));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false, x: pos.x, y: pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 8) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      setTalking(false);
    }
    const p = clampPx(d.ox + dx, d.oy + dy);
    d.x = p.x;
    d.y = p.y;
    // Ghi thẳng transform khi kéo (không vẽ lại React mỗi khung hình).
    if (boxRef.current) boxRef.current.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0)`;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    d.id = -1;
    if (!d.moved) return;
    setDragging(false);
    setPos({ x: d.x, y: d.y });
    try {
      localStorage.setItem(POS_KEY, JSON.stringify({ fx: d.x / window.innerWidth, fy: d.y / window.innerHeight }));
    } catch {
      // không lưu được thì lần sau về chỗ cũ
    }
    const lines = STR.mascot.dragged;
    setLine({ text: lines[Math.floor(Math.random() * lines.length)] });
    setRevealed(false);
    setTalking(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setTalking(false), SHOW_MS);
  };

  // Bong bóng thoại mở về phía còn trống của màn hình.
  const onLeft = pos.x + SIZE / 2 < window.innerWidth / 2;
  const onTop = pos.y + SIZE / 2 < window.innerHeight * 0.4;
  // Mỗi ngày bắt đầu ở một câu khác nhau.
  const [startSeed] = useState(() => new Date().getDate());
  const counter = useRef(startSeed);
  const hideTimer = useRef(0);
  const ctxRef = useRef(ctx);

  useEffect(() => {
    ctxRef.current = ctx;
  }, [ctx]);

  const speak = () => {
    const next = lineAt(ctxRef.current, counter.current++);
    setLine(next);
    setRevealed(false);
    setTalking(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setTalking(false), next.answer ? SHOW_ANSWER_MS : SHOW_MS);
  };
  const speakRef = useRef(speak);
  useEffect(() => {
    speakRef.current = speak;
  });

  const { place, today } = ctx;
  const stage = ctx.evo.index;

  // Đổi màn hình, đổi tình trạng hôm nay hoặc vừa tiến hóa -> nói một câu.
  useEffect(() => {
    const t = window.setTimeout(() => speakRef.current(), 1200);
    return () => window.clearTimeout(t);
  }, [place, today, stage]);

  useEffect(() => {
    const t = window.setInterval(() => speakRef.current(), IDLE_MS);
    return () => {
      window.clearInterval(t);
      window.clearTimeout(hideTimer.current);
    };
  }, []);

  const mood = today === 'train' ? 'train' : today === 'rest' ? 'rest' : 'waiting';

  return createPortal(
    <div
      ref={boxRef}
      className={`mascot-float free mood-${mood}${talking ? ' talking' : ''}${dragging ? ' dragging' : ''}${onLeft ? ' side-left' : ''}${onTop ? ' side-top' : ''}`}
      // Làm tròn pixel: layer will-change đặt ở toạ độ lẻ sẽ bị nhoè.
      style={{ transform: `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)` }}
    >
      {talking && (
        <p
          className={`mascot-bubble lv-${stage}`}
          role="status"
          onClick={() => (line.answer && !revealed ? setRevealed(true) : setTalking(false))}
        >
          <b>{ctx.evo.stage.name}</b>
          {line.text}
          {line.answer && revealed && <span className="mascot-answer">{line.answer}</span>}
        </p>
      )}
      <button
        type="button"
        ref={btnRef}
        className="mascot-btn"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={() => {
          // Vừa kéo xong thì không mở chat.
          if (drag.current.moved) {
            drag.current.moved = false;
            return;
          }
          setTalking(false);
          onOpen();
        }}
        aria-label={STR.mascot.name}
      >
        <MascotForm stage={stage} size={64} still alive />
      </button>
    </div>,
    document.body,
  );
}

