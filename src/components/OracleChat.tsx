import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MASCOT_STAGES, type MascotSkill } from '../core/mascot';
import {
  INTENT_SKILL,
  oracleReply,
  type OracleContext,
  type OracleLines,
  type PendingQuiz,
} from '../core/oracle';
import { useBackHandler } from '../hooks/useBackHandler';
import { AiError, askAi, isTransient, DEFAULT_AI_BASE, DEFAULT_AI_MODEL, loadAiKey, systemPrompt, type ChatMessage } from '../native/ai';
import { STR } from '../strings';
import MascotForm from './MascotForm';

interface Msg {
  from: 'me' | 'oracle';
  text: string;
}

/** Số tin gần nhất gửi kèm cho AI để giữ mạch hội thoại. */
const AI_CONTEXT = 12;

/** Gom lời thoại trong STR thành bộ câu cho não offline. */
function linesFromStrings(): OracleLines {
  const o = STR.oracle;
  return {
    greet: o.greet,
    why: o.why,
    thanks: o.thanks,
    mood: o.mood,
    time: o.time,
    joke: o.joke,
    insult: o.insult,
    love: o.love,
    bye: o.bye,
    unknown: o.unknown,
    who: o.who,
    help: o.help,
    locked: o.locked,
    roast: [...STR.mascot.waiting, ...STR.mascot.late, ...STR.mascot.train, ...STR.mascot.rest],
    streak: o.streak,
    body: o.body,
    quizAsk: o.quizAsk,
    quizEmpty: STR.brain.quizEmpty,
    quizRight: o.quizRight,
    quizWrong: o.quizWrong,
    tips: STR.brain.tips,
    quotes: STR.brain.quotes,
    forecast: STR.brain.forecast,
    forecastNone: STR.brain.forecastNone,
    maxed: o.forecastMaxed,
    report: STR.brain.report,
    evolveReady: o.evolveReady,
    evolveNeed: o.evolveNeed,
    skillNames: STR.evolve.skills,
  };
}

/** Gợi ý nhanh: luôn có who/help, còn lại chỉ hiện khi trí tuệ tương ứng đã mở. */
const CHIP_ORDER: (keyof typeof STR.oracle.chips)[] = [
  'who',
  'help',
  'quiz',
  'streak',
  'body',
  'tip',
  'quote',
  'forecast',
  'report',
];

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Nhịp gõ không đều cho bí ẩn: dừng lâu hơn sau dấu câu. */
function delayAfter(ch: string): number {
  if ('.!?…'.includes(ch)) return 260 + Math.random() * 160;
  if (',;:—\n'.includes(ch)) return 140 + Math.random() * 80;
  return 28 + Math.random() * 46;
}

/**
 * Gõ từng chữ một; mỗi chữ hiện ra nhấp nhô (rơi xuống, nảy nhẹ, mờ dần
 * thành rõ). Gõ xong gọi `onDone`.
 */
function Typewriter({ text, onTick, onDone }: { text: string; onTick?: () => void; onDone?: () => void }) {
  const chars = useMemo(() => Array.from(text), [text]);
  const [n, setN] = useState(() => (reducedMotion() ? chars.length : 0));
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    if (n >= chars.length) {
      doneRef.current?.();
      return;
    }
    const t = window.setTimeout(() => setN((v) => v + 1), delayAfter(chars[n - 1] ?? ''));
    return () => window.clearTimeout(t);
  }, [n, chars]);

  useEffect(() => onTick?.(), [n, onTick]);

  // Gom chữ theo từ (giữ nguyên khoảng trắng) để không ngắt dòng giữa một từ.
  const shown = chars.slice(0, n);
  const parts: { word: string; start: number }[] = [];
  shown.forEach((c, i) => {
    const last = parts[parts.length - 1];
    const isSpace = /\s/.test(c);
    if (last && !isSpace && !/\s/.test(last.word)) last.word += c;
    else if (last && isSpace && /^\s+$/.test(last.word)) last.word += c;
    else parts.push({ word: c, start: i });
  });

  return (
    <span aria-label={text}>
      {parts.map((p) =>
        /^\s+$/.test(p.word) ? (
          p.word
        ) : (
          <span key={p.start} className="oracle-word" aria-hidden="true">
            {Array.from(p.word).map((c, j) => (
              <span key={j} className="oracle-char">
                {c}
              </span>
            ))}
          </span>
        ),
      )}
      {n < chars.length && <span className="oracle-caret" aria-hidden="true" />}
    </span>
  );
}

interface Props {
  ctx: OracleContext;
  aiBaseUrl?: string;
  aiModel?: string;
  onClose: () => void;
}

/** Màn chat bí ẩn với Nhãn Thần: con mắt lớn, tín hiệu gõ dần, gợi ý theo trí tuệ đã mở. */
export default function OracleChat({ ctx, aiBaseUrl, aiModel, onClose }: Props) {
  // Mỗi lần mở là một kênh mới: không giữ hội thoại cũ.
  const [messages, setMessages] = useState<Msg[]>([]);
  // Thông báo "đã mở mắt" che màn chat tới khi bấm OK.
  const [notice, setNotice] = useState(true);
  // Màn mở mắt chạy trước thông báo; bỏ qua nếu máy tắt chuyển động.
  const [awakening, setAwakening] = useState(() => !reducedMotion());
  useEffect(() => {
    if (!awakening) return;
    try {
      navigator.vibrate?.([20, 240, 30, 380, 90]);
    } catch {
      // Máy không hỗ trợ rung.
    }
    const t = window.setTimeout(() => setAwakening(false), 2400);
    return () => window.clearTimeout(t);
  }, [awakening]);
  const [noticeTyped, setNoticeTyped] = useState(false);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  /** Lần thử lại hiện tại khi dịch vụ AI chập chờn (0 = chưa thử lại). */
  const [retry, setRetry] = useState(0);
  const [quiz, setQuiz] = useState<PendingQuiz | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lines = useMemo(linesFromStrings, []);
  const [key, setKey] = useState('');
  useEffect(() => {
    let alive = true;
    loadAiKey()
      .then((k) => alive && setKey(k))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const online = key !== '';

  useBackHandler(true, onClose);

  // Bản trước lưu lịch sử chat; giờ mỗi lần mở là kênh mới nên xoá dữ liệu cũ.
  useEffect(() => {
    try {
      localStorage.removeItem('fitplan.oracleChat');
    } catch {
      // bỏ qua
    }
  }, []);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const scrollDown = useMemo(
    () => () => {
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    },
    [],
  );
  useEffect(scrollDown, [messages, thinking, scrollDown]);

  const unlocked = ctx.evo.skills.map((s) => STR.evolve.skills[s]);
  const lockedSkills = MASCOT_STAGES.map((s) => s.skill).filter(
    (s): s is MascotSkill => !ctx.evo.skills.includes(s),
  );

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || thinking) return;
    setInput('');
    const history: Msg[] = [...messages, { from: 'me', text: t }];
    setMessages(history);

    if (!online) {
      const r = oracleReply(t, ctx, lines, quiz);
      setQuiz(r.quiz ?? null);
      setMessages([...history, { from: 'oracle', text: r.text }]);
      return;
    }

    setThinking(true);
    const chat: ChatMessage[] = [
      {
        role: 'system',
        content: systemPrompt(
          ctx,
          unlocked,
          lockedSkills.map((s) => STR.evolve.skills[s]),
        ),
      },
      ...history.slice(-AI_CONTEXT).map<ChatMessage>((m) => ({
        role: m.from === 'me' ? 'user' : 'assistant',
        content: m.text,
      })),
    ];
    try {
      const reply = await askAi(
        { baseUrl: aiBaseUrl || DEFAULT_AI_BASE, model: aiModel || DEFAULT_AI_MODEL, key },
        chat,
        setRetry,
      );
      setMessages([...history, { from: 'oracle', text: reply }]);
    } catch (e) {
      // Lỗi cấu hình (key/model/URL/hết tiền) thì nói rõ để sửa; lỗi chập chờn thì trả lời offline.
      const kind = e instanceof AiError ? e.kind : 'network';
      const r = oracleReply(t, ctx, lines, quiz);
      setQuiz(r.quiz ?? null);
      const head = isTransient(e) ? STR.oracle.netError : STR.oracle.aiError[kind];
      setMessages([...history, { from: 'oracle', text: `${head}\n${r.text}` }]);
    } finally {
      setThinking(false);
      setRetry(0);
      inputRef.current?.focus();
    }
  };

  const chips = CHIP_ORDER.filter((i) => {
    const need = INTENT_SKILL[i];
    return !need || ctx.evo.skills.includes(need);
  });

  const dismissNotice = () => {
    setNotice(false);
    setMessages([{ from: 'oracle', text: STR.oracle.greeting }]);
  };

  return createPortal(
    <div className="oracle-screen" role="dialog" aria-modal="true" aria-label={STR.oracle.title}>
      <div className="oracle-void" aria-hidden="true" />
      <header className="oracle-head">
        <button type="button" className="reading-close" onClick={onClose} aria-label={STR.oracle.close}>
          ×
        </button>
        <div className="oracle-title">
          <strong data-text={STR.oracle.title}>{STR.oracle.title}</strong>
          <span>{STR.oracle.subtitle}</span>
        </div>
      </header>

      <div className={`oracle-eye${thinking ? ' is-thinking' : ''}`}>
        <MascotForm stage={ctx.evo.index} size={150} />
        <div className="oracle-eye-meta">
          <b>{ctx.evo.stage.name}</b>
          <span className={`oracle-status${online ? ' on' : ''}`} title={online ? undefined : STR.oracle.offlineHint}>
            {online ? STR.oracle.online : STR.oracle.offline}
          </span>
        </div>
      </div>

      <div className="oracle-log" ref={listRef} aria-live="polite">
        {messages.map((m, i) => (
          <p key={i} className={`oracle-msg ${m.from}`}>
            {m.from === 'oracle' ? (
              <Typewriter text={m.text} onTick={scrollDown} />
            ) : (
              m.text
            )}
          </p>
        ))}
        {thinking && (
          <p className="oracle-msg oracle thinking">
            {retry > 0 ? STR.oracle.retrying(retry) : STR.oracle.thinking}
          </p>
        )}
      </div>

      <div className="oracle-chips" data-noswipe>
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => void send(STR.oracle.chips[c])} disabled={thinking}>
            {STR.oracle.chips[c]}
          </button>
        ))}
      </div>

      <form
        className="oracle-input"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={STR.oracle.placeholder}
          maxLength={400}
          enterKeyHint="send"
          aria-label={STR.oracle.placeholder}
        />
        <button type="submit" className="btn btn-primary" disabled={thinking || !input.trim()}>
          {STR.oracle.send}
        </button>
      </form>
      {awakening && (
        <div className="oracle-awaken" aria-hidden="true" onClick={() => setAwakening(false)}>
          <div className="awaken-rays" />
          <div className="awaken-ring r1" />
          <div className="awaken-ring r2" />
          <div className="awaken-eye">
            <MascotForm stage={ctx.evo.index} size={220} />
          </div>
          <span className="awaken-lid top" />
          <span className="awaken-lid bottom" />
          <span className="awaken-slit" />
          <div className="awaken-flash" />
        </div>
      )}
      {notice && !awakening && (
        <div className="oracle-notice" role="alertdialog" aria-modal="true">
          <div className="oracle-notice-box">
            <MascotForm stage={ctx.evo.index} size={96} />
            <p>
              <Typewriter text={STR.oracle.awaken(ctx.evo.stage.name)} onDone={() => setNoticeTyped(true)} />
            </p>
            <button
              type="button"
              className={`btn btn-primary${noticeTyped ? '' : ' is-waiting'}`}
              onClick={dismissNotice}
              autoFocus
            >
              {STR.oracle.ok}
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
