import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { awakenSound, voiceBlip } from '../audio/sfx';
import { STR } from '../strings';
import MascotForm from './MascotForm';

interface Msg {
  id: number;
  from: 'me' | 'oracle';
  text: string;
}

let nextMsgId = 1;
const mkMsg = (from: Msg['from'], text: string): Msg => ({ id: nextMsgId++, from, text });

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

/** Tách câu thành từng token (từ hoặc khoảng trắng) để hiện dần theo từ. */
function tokenize(text: string): string[] {
  return text.match(/\s+|\S+/g) ?? [];
}

/** Nhịp gõ không đều cho bí ẩn: dừng lâu hơn sau dấu câu. */
function delayAfter(word: string): number {
  const last = word.slice(-1);
  if ('.!?…'.includes(last)) return 240 + Math.random() * 140;
  if (',;:—'.includes(last)) return 130 + Math.random() * 70;
  return 45 + Math.min(word.length, 8) * 9 + Math.random() * 40;
}

/** Câu dài thì gõ nhanh hơn để cả câu hiện trong khoảng 4 giây. */
function speedFor(words: number): number {
  return words > 40 ? 40 / words : 1;
}

/**
 * Hiện câu trả lời theo từng từ; mỗi từ mới hiện ra nhấp nhô. Chỉ từ
 * vừa hiện mới có animation, phần đã hiện là chữ thường, nên câu dài
 * không làm chậm máy. Gõ xong gọi `onDone`.
 */
function Typewriter({ text, onTick, onDone }: { text: string; onTick?: () => void; onDone?: () => void }) {
  const tokens = useMemo(() => tokenize(text), [text]);
  const [n, setN] = useState(() => (reducedMotion() ? tokens.length : 0));
  const doneRef = useRef(onDone);
  const tickRef = useRef(onTick);
  useEffect(() => {
    doneRef.current = onDone;
    tickRef.current = onTick;
  });

  useEffect(() => {
    if (n >= tokens.length) {
      doneRef.current?.();
      return;
    }
    const prev = tokens[n - 1] ?? '';
    const wait = /^\s+$/.test(tokens[n]) ? 0 : delayAfter(prev) * speedFor(tokens.length);
    const t = window.setTimeout(() => setN((v) => v + 1), wait);
    return () => window.clearTimeout(t);
  }, [n, tokens]);

  useEffect(() => {
    tickRef.current?.();
    // Mỗi từ mới hiện ra kêu một tiếng theo giọng Nhãn Thần đang dùng.
    if (n > 0 && n <= tokens.length && !/^\s+$/.test(tokens[n - 1])) voiceBlip();
  }, [n, tokens]);

  // Từ cuối cùng vừa hiện được bọc span để chạy animation; phần trước là chữ thường.
  let lastWord = n - 1;
  while (lastWord >= 0 && /^\s+$/.test(tokens[lastWord])) lastWord--;
  const before = tokens.slice(0, Math.max(0, lastWord)).join('');
  const after = lastWord >= 0 ? tokens.slice(lastWord + 1, n).join('') : '';

  return (
    <span aria-label={text}>
      <span aria-hidden="true">
        {before}
        {lastWord >= 0 && (
          <span key={lastWord} className="oracle-word">
            {tokens[lastWord]}
          </span>
        )}
        {after}
      </span>
      {n < tokens.length && <span className="oracle-caret" aria-hidden="true" />}
    </span>
  );
}

/**
 * Một dòng tin. Tin đã gõ xong hiện chữ thường; memo để gõ phím hay
 * thêm tin mới không vẽ lại các tin cũ.
 */
const MessageRow = memo(function MessageRow({
  msg,
  typing,
  onTick,
  onDone,
}: {
  msg: Msg;
  typing: boolean;
  onTick: () => void;
  onDone: (id: number) => void;
}) {
  const done = useCallback(() => onDone(msg.id), [onDone, msg.id]);
  return (
    <p className={`oracle-msg ${msg.from}`}>
      {typing ? <Typewriter text={msg.text} onTick={onTick} onDone={done} /> : msg.text}
    </p>
  );
});

/** Ô nhập tách riêng: gõ phím chỉ vẽ lại ô này, không vẽ lại cả màn chat. */
function ChatInput({
  disabled,
  inputRef,
  onSend,
}: {
  disabled: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onSend: (text: string) => void;
}) {
  const [input, setInput] = useState('');
  return (
    <form
      className="oracle-input"
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled || !input.trim()) return;
        onSend(input);
        setInput('');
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
      <button type="submit" className="btn btn-primary" disabled={disabled || !input.trim()}>
        {STR.oracle.send}
      </button>
    </form>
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
    awakenSound();
    try {
      navigator.vibrate?.([20, 240, 30, 380, 90]);
    } catch {
      // Máy không hỗ trợ rung.
    }
    const t = window.setTimeout(() => setAwakening(false), 2400);
    return () => window.clearTimeout(t);
  }, [awakening]);
  const [noticeTyped, setNoticeTyped] = useState(false);
  /** Tin của Nhãn Thần đang gõ dở; null khi không còn tin nào đang gõ. */
  const [typingId, setTypingId] = useState<number | null>(null);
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

  // Cuộn xuống cuối, gộp nhiều lần gọi trong cùng một khung hình. Người dùng
  // đang kéo lên đọc tin cũ (cách đáy > 120 px) thì không giật xuống.
  const scrollFrame = useRef(0);
  const stickRef = useRef(true);
  const scrollDown = useCallback(() => {
    if (scrollFrame.current) return;
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = 0;
      const el = listRef.current;
      if (el && stickRef.current) el.scrollTop = el.scrollHeight;
    });
  }, []);
  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), []);
  const onLogScroll = useCallback(() => {
    const el = listRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);
  useEffect(scrollDown, [messages, thinking, scrollDown]);
  const onTypedDone = useCallback((id: number) => {
    setTypingId((cur) => (cur === id ? null : cur));
  }, []);

  /** Thêm tin của Nhãn Thần và cho nó gõ; tin đang gõ dở trước đó hiện đủ luôn. */
  const oracleSays = (history: Msg[], text: string) => {
    const m = mkMsg('oracle', text);
    setMessages([...history, m]);
    setTypingId(m.id);
  };

  const unlocked = ctx.evo.skills.map((s) => STR.evolve.skills[s]);
  const lockedSkills = MASCOT_STAGES.map((s) => s.skill).filter(
    (s): s is MascotSkill => !ctx.evo.skills.includes(s),
  );

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || thinking) return;
    stickRef.current = true;
    // Tin đang gõ dở thì hiện đủ ngay, không bị cắt giữa chừng.
    setTypingId(null);
    const history: Msg[] = [...messages, mkMsg('me', t)];
    setMessages(history);

    if (!online) {
      const r = oracleReply(t, ctx, lines, quiz);
      setQuiz(r.quiz ?? null);
      oracleSays(history, r.text);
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
      oracleSays(history, reply);
    } catch (e) {
      // Lỗi cấu hình (key/model/URL/hết tiền) thì nói rõ để sửa; lỗi chập chờn thì trả lời offline.
      const kind = e instanceof AiError ? e.kind : 'network';
      const r = oracleReply(t, ctx, lines, quiz);
      setQuiz(r.quiz ?? null);
      const head = isTransient(e) ? STR.oracle.netError : STR.oracle.aiError[kind];
      oracleSays(history, `${head}\n${r.text}`);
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
    oracleSays([], STR.oracle.greeting);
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

      <div className="oracle-log" ref={listRef} onScroll={onLogScroll} aria-live="polite">
        {messages.map((m) => (
          <MessageRow
            key={m.id}
            msg={m}
            typing={m.id === typingId}
            onTick={scrollDown}
            onDone={onTypedDone}
          />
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

      <ChatInput disabled={thinking} inputRef={inputRef} onSend={(t) => void send(t)} />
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
