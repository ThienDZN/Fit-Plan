import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { daysToEvolve, MASCOT_STAGES, type Evolution, type MascotSkill } from '../core/mascot';
import type { DayKind, WeekRecap } from '../core/summary';
import type { VocabWord } from '../core/types';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import MascotForm from './MascotForm';

/** Màn hình đang mở — Nhãn Thần khịa theo chỗ. */
export type MascotPlace = 'gymmer' | 'stats' | 'toeic';

/** Mọi số liệu Nhãn Thần cần để nói. */
export interface MascotContext {
  place: MascotPlace;
  today: DayKind;
  hour: number;
  words: VocabWord[];
  streak: number;
  passed: number;
  levels: number;
  evo: Evolution;
  /** Số từ test đúng 7 ngày qua. */
  lastWeek: number;
  recap: WeekRecap;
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

/** Tự nói lại mỗi 4 phút. */
const IDLE_MS = 240_000;
const SHOW_MS = 7_000;
/** Câu có đáp án thì để lâu hơn cho kịp chạm. */
const SHOW_ANSWER_MS = 14_000;

/** Nhãn Thần nổi ở góc màn hình; chạm để nghe nói, chạm bong bóng để xem đáp án. */
export default function MascotFloat({ ctx }: { ctx: MascotContext }) {
  const [talking, setTalking] = useState(false);
  const [line, setLine] = useState<Line>({ text: '' });
  const [revealed, setRevealed] = useState(false);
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
    <div className={`mascot-float mood-${mood}${talking ? ' talking' : ''}`}>
      {talking && (
        <p
          className="mascot-bubble"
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
        className="mascot-btn"
        onClick={() => (talking ? setTalking(false) : speak())}
        aria-label={STR.mascot.name}
      >
        <MascotForm stage={stage} size={64} still />
      </button>
    </div>,
    document.body,
  );
}

/** Màn tiến hóa: dạng cũ mờ đi, dạng mới hiện ra kèm trí tuệ vừa mở. */
export function EvolveOverlay({ stage, onClose }: { stage: number; onClose: () => void }) {
  useBackHandler(true, onClose);
  const info = MASCOT_STAGES[stage];

  useEffect(() => {
    try {
      navigator.vibrate?.([40, 60, 40, 60, 160]);
    } catch {
      // Máy không hỗ trợ rung.
    }
  }, []);

  return createPortal(
    <div className="evolve-overlay" role="dialog" aria-modal="true" aria-label={STR.evolve.evolved}>
      <div className="evolve-flash" aria-hidden="true" />
      <div className="evolve-card">
        <div className="evolve-from" aria-hidden="true">
          <MascotForm stage={Math.max(0, stage - 1)} size={70} still />
        </div>
        <div className="evolve-new">
          <MascotForm stage={stage} size={190} />
        </div>
        <strong className="evolve-title">{STR.evolve.evolved}</strong>
        <span className="evolve-name">{STR.evolve.becomes(info.name)}</span>
        <p className="evolve-skill">
          <b>{STR.evolve.newSkill}</b> {STR.evolve.skills[info.skill]}
        </p>
        <button type="button" className="btn btn-primary" onClick={onClose} autoFocus>
          {STR.evolve.ok}
        </button>
      </div>
    </div>,
    document.body,
  );
}
