import UiIcon from './UiIcon';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { checkListen, checkSpell, type DuelQuestion, type ListenQuestion, type SpellQuestion } from '../core/challenge';
import { speak } from '../native/speech';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import HienKimIcon from './HienKimIcon';
import SpeakButton from './SpeakButton';

const LETTERS = ['A', 'B', 'C', 'D'];

/** Ô chữ kiểu Duolingo: bấm chữ bên dưới để điền lên, bấm ô đã điền để trả chữ về. */
function SpellBoard({
  q,
  locked,
  onDone,
}: {
  q: SpellQuestion;
  locked: boolean;
  onDone: (ok: boolean) => void;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const words = q.answer.split(' ');
  const need = words.reduce((s, w) => s + w.length, 0);
  const letters = picked.map((i) => q.tiles[i]);
  let k = 0;

  return (
    <div className="spell">
      <div className="spell-slots" aria-live="polite">
        {words.map((w, wi) => (
          <span className="spell-word" key={wi}>
            {w.split('').map((_, ci) => {
              const at = k++;
              const ch = letters[at];
              return (
                <button
                  key={ci}
                  type="button"
                  className={`spell-slot${ch ? ' filled' : ''}${locked ? (checkSpell(q, letters) ? ' right' : ' wrong') : ''}`}
                  disabled={locked || !ch}
                  onClick={() => setPicked((p) => p.filter((_, i) => i !== at))}
                >
                  {ch ?? ''}
                </button>
              );
            })}
          </span>
        ))}
      </div>
      <div className="spell-tiles">
        {q.tiles.map((t, i) => (
          <button
            key={i}
            type="button"
            className="spell-tile"
            disabled={locked || picked.includes(i) || picked.length >= need}
            onClick={() => {
              sfx('tap');
              setPicked((p) => [...p, i]);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {!locked && (
        <div className="spell-actions">
          <button type="button" className="btn btn-ghost" disabled={picked.length === 0} onClick={() => setPicked([])}>
            {STR.duel.clear}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={picked.length < need}
            onClick={() => onDone(checkSpell(q, letters))}
          >
            {STR.duel.check}
          </button>
        </div>
      )}
    </div>
  );
}

/** Nghe câu rồi bấm ô từ bỏ lên khung theo đúng thứ tự; bấm từ trong khung để trả về. */
function ListenBoard({
  q,
  locked,
  onDone,
}: {
  q: ListenQuestion;
  locked: boolean;
  onDone: (ok: boolean) => void;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const words = picked.map((i) => q.tiles[i]);
  const play = (rate: number) => void speak(q.text, rate);
  // Vào câu là đọc luôn một lần.
  useEffect(() => {
    play(0.9);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const ok = locked && checkListen(q, words);

  return (
    <div className="listen">
      <div className="listen-play">
        <button type="button" className="listen-btn" onClick={() => play(0.9)} aria-label={STR.duel.listenPlay}>
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" fillOpacity="0.3" />
            <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
          </svg>
        </button>
        <button type="button" className="listen-btn slow" onClick={() => play(0.6)} aria-label={STR.duel.listenSlow}>
          <UiIcon name="turtle" size={18} />
          <small>{STR.duel.listenSlow}</small>
        </button>
      </div>
      <div className={`listen-line${locked ? (ok ? ' right' : ' wrong') : ''}`} aria-live="polite">
        {words.length === 0 && !locked && <span className="listen-hint">{STR.duel.listenHint}</span>}
        {picked.map((ti, at) => (
          <button
            key={`${ti}-${at}`}
            type="button"
            className="word-tile placed"
            disabled={locked}
            onClick={() => setPicked((p) => p.filter((_, i) => i !== at))}
          >
            {q.tiles[ti]}
          </button>
        ))}
      </div>
      <div className="listen-bank">
        {q.tiles.map((t, i) => (
          <button
            key={i}
            type="button"
            className="word-tile"
            disabled={locked || picked.includes(i)}
            onClick={() => {
              sfx('tap');
              setPicked((p) => [...p, i]);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {!locked && (
        <div className="spell-actions">
          <button type="button" className="btn btn-ghost" disabled={picked.length === 0} onClick={() => setPicked([])}>
            {STR.duel.clear}
          </button>
          <button type="button" className="btn btn-primary" disabled={picked.length === 0} onClick={() => onDone(checkListen(q, words))}>
            {STR.duel.check}
          </button>
        </div>
      )}
    </div>
  );
}

function promptLabel(q: DuelQuestion): string {
  switch (q.kind) {
    case 'spell':
      return STR.duel.spell;
    case 'listen':
      return STR.duel.listen;
    case 'sentence':
      return STR.duel.sentence;
    case 'synonym':
      return STR.duel.synonym;
    case 'domain':
      return STR.duel.domain;
    case 'en2vi':
      return STR.drill.en2vi;
    default:
      return STR.duel.meaning;
  }
}

export interface DuelResult {
  correct: number;
  total: number;
}

/**
 * Màn chơi chung cho Khiêu chiến (mode 'practice') và Thách đấu ('duel').
 * Trả lời đúng từ chưa thuộc thì báo `onCorrect` để tính từ mới.
 * Hết câu thì gọi `onFinish` một lần; cha trả về số hiện kim đã thưởng.
 */
export default function DuelGame({
  mode,
  questions,
  onCorrect,
  onWrong,
  onFinish,
  onClose,
}: {
  mode: 'practice' | 'duel';
  questions: DuelQuestion[];
  onCorrect: (en: string) => void;
  /** Trả lời sai (Thách đấu: bỏ dấu đã thuộc của từ). */
  onWrong?: (en: string) => void;
  onFinish: (r: DuelResult) => number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [spellOk, setSpellOk] = useState<boolean | null>(null);
  const [correct, setCorrect] = useState(0);
  const [reward, setReward] = useState<number | null>(null);
  const [quitAsk, setQuitAsk] = useState(false);
  /** Từ bị mất dấu đã thuộc trong lượt này. */
  const [forgot, setForgot] = useState<string[]>([]);
  const total = questions.length;
  const finished = index >= total;
  const q = questions[index];
  const board = q?.kind === 'spell' || q?.kind === 'listen';
  const answered = q ? (board ? spellOk != null : picked != null) : false;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const close = () => (mode === 'duel' && !finished ? setQuitAsk(true) : onClose());
  useBackHandler(!quitAsk, close);
  useBackHandler(quitAsk, () => setQuitAsk(false));

  const mark = (ok: boolean) => {
    if (ok) {
      setCorrect((n) => n + 1);
      onCorrect(q.word.en);
      sfx('confirm');
    } else {
      sfx('fail');
      if (onWrong) {
        onWrong(q.word.en);
        setForgot((f) => (f.includes(q.word.en) ? f : [...f, q.word.en]));
      }
    }
  };

  const next = () => {
    setPicked(null);
    setSpellOk(null);
    const ni = index + 1;
    setIndex(ni);
    if (ni >= total && reward == null) setReward(onFinish({ correct, total }));
  };

  const pass = useMemo(() => (mode === 'duel' ? 0.8 : 0.6), [mode]);
  const won = total > 0 && correct / total >= pass;

  return createPortal(
    <div className={`drill-screen duel-screen ${mode}`} role="dialog" aria-modal="true">
      <div className="reading-top">
        <button type="button" className="reading-close" onClick={close} aria-label={STR.duel.close}>
          ×
        </button>
        <span className="reading-top-title">
          {mode === 'duel' ? STR.duel.title : STR.duel.practiceTitle}
          {!finished && ` · ${index + 1}/${total}`}
        </span>
        {!finished && <span className="duel-score">✓ {correct}</span>}
      </div>
      {!finished && (
        <div className="reading-timebar duel-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${index / Math.max(1, total)})` }} />
        </div>
      )}
      <div key={index} className="drill-body duel-body">
        {finished ? (
          <section className={`reading-verdict ${won ? 'pass' : 'fail'}`}>
            <strong>
              {mode === 'duel'
                ? won
                  ? STR.duel.passDuel
                  : STR.duel.failDuel
                : won
                  ? STR.duel.passPractice
                  : STR.duel.failPractice}
            </strong>
            <span>{STR.duel.result(correct, total)}</span>
            {reward != null && reward > 0 && (
              <p className="duel-reward">
                <HienKimIcon size={22} /> {STR.duel.reward(reward)}
              </p>
            )}
            {forgot.length > 0 && (
              <p className="duel-forgot">
                {STR.duel.forgot(forgot.length)} <b>{forgot.join(', ')}</b>
              </p>
            )}
            <div className="reading-result-actions drill-actions">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                {STR.duel.close}
              </button>
            </div>
          </section>
        ) : (
          <>
            <p className="drill-kind">{promptLabel(q)}</p>
            {q.kind === 'listen' ? (
              <ListenBoard
                q={q}
                locked={spellOk != null}
                onDone={(ok) => {
                  setSpellOk(ok);
                  mark(ok);
                }}
              />
            ) : q.kind === 'spell' ? (
              <>
                <div className="drill-prompt">
                  <strong>{q.word.vi}</strong>
                  {q.word.pos && <em>{q.word.pos}</em>}
                </div>
                <SpellBoard
                  q={q}
                  locked={spellOk != null}
                  onDone={(ok) => {
                    setSpellOk(ok);
                    mark(ok);
                  }}
                />
              </>
            ) : (
              <>
                <div className={`drill-prompt${q.kind === 'sentence' ? ' sentence' : ''}`}>
                  <strong>{q.prompt}</strong>
                  {(q.kind === 'synonym' || q.kind === 'domain' || q.kind === 'en2vi') && (
                    <span className="drill-prompt-meta">
                      {q.word.ipa && <em>{q.word.ipa}</em>}
                      <SpeakButton text={q.word.en} />
                    </span>
                  )}
                  {q.kind === 'sentence' && <SpeakButton text={q.prompt} />}
                </div>
                <div className="rq-options">
                  {q.options.map((opt, i) => {
                    const state =
                      picked == null ? '' : opt === q.answer ? ' correct' : opt === picked ? ' drill-wrong' : '';
                    return (
                      <button
                        key={opt}
                        type="button"
                        className={`rq-opt${state}`}
                        disabled={picked != null}
                        onClick={() => {
                          setPicked(opt);
                          mark(opt === q.answer);
                        }}
                      >
                        <span className="rq-letter">{LETTERS[i]}</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {answered && (
              <div className="duel-feedback">
                {(board ? spellOk : picked === q.answer) ? (
                  <p className="duel-ok">{STR.duel.right}</p>
                ) : (
                  <>
                    <p className="duel-bad">
                      {STR.duel.wrongIs(q.kind === 'spell' ? q.word.en : q.kind === 'listen' ? q.text : q.answer)}
                    </p>
                    {onWrong && <p className="duel-forgot">{STR.duel.lostTick(q.word.en)}</p>}
                  </>
                )}
                {q.kind === 'listen' && (
                  <p className="duel-word listen-vi">
                    <strong>{q.text}</strong> <SpeakButton text={q.text} />
                    <span>{q.vi}</span>
                  </p>
                )}
                {q.kind === 'spell' && (
                  <p className="duel-word">
                    <strong>{q.word.en}</strong> {q.word.ipa && <em>{q.word.ipa}</em>} <SpeakButton text={q.word.en} />
                  </p>
                )}
                <button type="button" className="btn btn-primary reading-start" onClick={next}>
                  {index + 1 < total ? STR.duel.next : STR.duel.finish}
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {quitAsk &&
        createPortal(
          <div className="reading-confirm" onClick={(e) => e.target === e.currentTarget && setQuitAsk(false)}>
            <div className="reading-confirm-box" role="alertdialog" aria-modal="true">
              <h3>{STR.duel.quitTitle}</h3>
              <p>{STR.duel.quitText}</p>
              <div className="reading-confirm-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setQuitAsk(false)}>
                  {STR.duel.keep}
                </button>
                <button type="button" className="btn btn-danger" onClick={onClose}>
                  {STR.duel.quit}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>,
    document.body,
  );
}
