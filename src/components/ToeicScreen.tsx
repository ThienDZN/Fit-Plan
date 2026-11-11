import { memo, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { evolution, type Evolution } from '../core/mascot';
import { makeDrill, type ChoiceQuestion } from '../core/quiz';
import {
  currentTopic,
  formatClock,
  loadReading,
  passedCount,
  scoreAnswers,
  sortByLevel,
  timeLimitSec,
  wrongNumbers,
} from '../core/reading';
import type { ReadingProgress, ReadingTopic, ReadingVocab, VocabWord } from '../core/types';
import { useBackHandler } from '../hooks/useBackHandler';
import { openExternal } from '../native/device';
import { STR } from '../strings';
import MascotForm from './MascotForm';
import MascotViewer from './MascotViewer';
import SkinPicker from './SkinPicker';
import { SkinContext } from './cosmetics';

const LETTERS = ['A', 'B', 'C', 'D'];

/** Hộp thoại xác nhận dùng chung trong màn bài đọc. */
function ConfirmBox({
  title,
  text,
  yes,
  no,
  onYes,
  onNo,
}: {
  title: string;
  text: string;
  yes: string;
  no: string;
  onYes: () => void;
  onNo: () => void;
}) {
  useBackHandler(true, onNo);
  return createPortal(
    <div className="reading-confirm" onClick={(e) => e.target === e.currentTarget && onNo()}>
      <div className="reading-confirm-box" role="alertdialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="reading-confirm-actions">
          <button type="button" className="btn btn-ghost" onClick={onNo}>
            {no}
          </button>
          <button type="button" className="btn btn-primary" onClick={onYes} autoFocus>
            {yes}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

type TestPhase = 'test' | 'pass' | 'fail' | 'review';

/**
 * Bài test của một level: đồng hồ đếm ngược, tự nộp khi hết giờ, phải đúng
 * hết mới pass. Sai thì xoá đáp án và chỉ ra câu sai để làm lại.
 */
function ReadingTest({
  lesson,
  mode,
  nextLevel,
  onSave,
  onNext,
  onClose,
}: {
  lesson: ReadingTopic;
  mode: 'test' | 'review';
  nextLevel: number | null;
  onSave: (score: number, total: number) => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const total = lesson.questions.length;
  const limit = useMemo(() => timeLimitSec(lesson), [lesson]);
  const [phase, setPhase] = useState<TestPhase>(mode === 'review' ? 'review' : 'test');
  const [answers, setAnswers] = useState<(number | null)[]>(() => lesson.questions.map(() => null));
  const [wrong, setWrong] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [deadline, setDeadline] = useState(() => Date.now() + limit * 1000);
  const [left, setLeft] = useState(limit);
  const [timedOut, setTimedOut] = useState(false);
  const [confirm, setConfirm] = useState<'submit' | 'quit' | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const answered = answers.filter((a) => a != null).length;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const retry = () => {
    setAnswers(lesson.questions.map(() => null));
    setWrong([]);
    setTimedOut(false);
    setDeadline(Date.now() + limit * 1000);
    setLeft(limit);
    setPhase('test');
    bodyRef.current?.scrollTo({ top: 0 });
  };

  const submit = (byTimer: boolean) => {
    setConfirm(null);
    setTimedOut(byTimer);
    const s = scoreAnswers(lesson, answers);
    setScore(s);
    onSave(s, total);
    if (s === total) {
      setPhase('pass');
    } else {
      setWrong(wrongNumbers(lesson, answers));
      setAnswers(lesson.questions.map(() => null));
      setPhase('fail');
    }
    bodyRef.current?.scrollTo({ top: 0 });
  };
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });

  useEffect(() => {
    if (phase !== 'test') return;
    const id = window.setInterval(() => {
      const sec = (deadline - Date.now()) / 1000;
      setLeft(Math.max(0, sec));
      if (sec <= 0) submitRef.current(true);
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, deadline]);

  // Back khi đang làm bài thì hỏi trước khi thoát.
  useBackHandler(confirm == null, () => (phase === 'test' ? setConfirm('quit') : onClose()));

  const openArticle = () => {
    openExternal(lesson.source).catch(() => {});
  };

  const showAnswers = phase === 'pass' || phase === 'review';
  const shown = phase === 'review' ? lesson.questions.map((q) => q.answer) : answers;

  return createPortal(
    <div className="reading-screen" role="dialog" aria-modal="true" aria-label={lesson.title}>
      <div className="reading-top">
        <button
          type="button"
          className="reading-close"
          onClick={() => (phase === 'test' ? setConfirm('quit') : onClose())}
          aria-label={STR.reading.close}
        >
          ×
        </button>
        {phase === 'test' ? (
          <div className={`reading-timer${left <= 60 ? ' low' : ''}`} role="timer">
            <span>{STR.reading.timeLeft}</span>
            <strong>{formatClock(left)}</strong>
            <em>{STR.reading.answered(answered, total)}</em>
          </div>
        ) : (
          <span className="reading-top-title">
            <b className="lv-badge">Lv {lesson.level}</b> {lesson.topic}
          </span>
        )}
      </div>
      {phase === 'test' && (
        <div className="reading-timebar" aria-hidden="true">
          <span style={{ transform: `scaleX(${left / limit})` }} />
        </div>
      )}

      <div className="reading-body" ref={bodyRef}>
        <header className="reading-head">
          <h2>{lesson.title}</h2>
          <p className="reading-meta">
            {lesson.date.split('-').reverse().join('/')} · {STR.reading.words(lesson.articleWords)}
          </p>
        </header>

        {phase === 'test' && (
          <button type="button" className="btn reading-open" onClick={openArticle}>
            {STR.reading.openInTest} ↗
          </button>
        )}

        {phase === 'pass' && (
          <section className="reading-verdict pass" aria-live="polite">
            <strong>{STR.reading.passed}</strong>
            <span>
              {score}/{total}
            </span>
            <p>{STR.reading.passedText(nextLevel)}</p>
          </section>
        )}
        {phase === 'fail' && (
          <section className="reading-verdict fail" aria-live="polite">
            {timedOut && <p className="reading-timeup">{STR.reading.timeUp}</p>}
            <strong>{STR.reading.failed}</strong>
            <span>{STR.reading.failedText(score, total)}</span>
            <p>{STR.reading.wrongList(wrong)}</p>
          </section>
        )}
        {phase === 'review' && <h3 className="reading-review-title">{STR.reading.reviewTitle}</h3>}

        <ol className="reading-questions">
          {lesson.questions.map((q, qi) => {
            const picked = shown[qi];
            const isWrong = phase === 'fail' && wrong.includes(qi + 1);
            const readOnly = phase !== 'test';
            return (
              <li key={qi} className={isWrong ? 'wrong' : showAnswers ? 'right' : ''}>
                <p className="rq-q">
                  <b>{qi + 1}.</b> {q.q}
                  {isWrong && <span className="rq-wrong-tag">✗ {STR.reading.wrongTag}</span>}
                </p>
                <div className="rq-options" role="radiogroup" aria-label={`Question ${qi + 1}`}>
                  {q.options.map((opt, oi) => (
                    <button
                      key={oi}
                      type="button"
                      role="radio"
                      aria-checked={picked === oi}
                      className={`rq-opt${picked === oi ? ' picked' : ''}${showAnswers && oi === q.answer ? ' correct' : ''}`}
                      disabled={readOnly}
                      onClick={() => setAnswers((list) => list.map((a, i) => (i === qi ? oi : a)))}
                    >
                      <span className="rq-letter">{LETTERS[oi]}</span>
                      <span>{opt}</span>
                    </button>
                  ))}
                </div>
                {showAnswers && (
                  <p className="rq-explain">
                    <b>{STR.reading.explain}:</b> {q.explain}
                  </p>
                )}
              </li>
            );
          })}
        </ol>

        {phase === 'test' && (
          <button
            type="button"
            className="btn btn-primary reading-start"
            onClick={() => (answered < total ? setConfirm('submit') : submit(false))}
          >
            {STR.reading.submit}
          </button>
        )}
        {phase === 'fail' && (
          <div className="reading-result-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {STR.reading.backToTopics}
            </button>
            <button type="button" className="btn btn-primary" onClick={retry}>
              {STR.reading.retry}
            </button>
          </div>
        )}
        {(phase === 'pass' || phase === 'review') && (
          <div className="reading-result-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {STR.reading.backToTopics}
            </button>
            {phase === 'pass' && nextLevel ? (
              <button type="button" className="btn btn-primary" onClick={onNext}>
                {STR.reading.nextLevel(nextLevel)}
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={openArticle}>
                {STR.reading.openInTest} ↗
              </button>
            )}
          </div>
        )}
      </div>

      {confirm === 'submit' && (
        <ConfirmBox
          title={STR.reading.submit}
          text={STR.reading.unanswered(total - answered)}
          yes={STR.reading.submitAnyway}
          no={STR.reading.keepGoing}
          onYes={() => submit(false)}
          onNo={() => setConfirm(null)}
        />
      )}
      {confirm === 'quit' && (
        <ConfirmBox
          title={STR.reading.quitTitle}
          text={STR.reading.quitText}
          yes={STR.reading.quit}
          no={STR.reading.keepGoing}
          onYes={onClose}
          onNo={() => setConfirm(null)}
        />
      )}
    </div>,
    document.body,
  );
}

/** Level đang mở phần học từ vựng, nhớ qua lần mở app sau. */
const OPEN_KEY = 'fitplan.readingOpen';

/** Danh sách level The Hacker News + phần học từ vựng của level đang chọn. */
function ReadingHub({
  progress,
  savedWords,
  onSave,
  onSaveWords,
  onToggleWord,
  onPassed,
}: {
  progress: Record<string, ReadingProgress>;
  savedWords: Set<string>;
  onSave: (topicId: string, score: number, total: number) => void;
  onSaveWords: (vocab: ReadingVocab[]) => void;
  /** Bấm "Học": chuyển từ vào sổ từ vựng để ôn (biến khỏi danh sách bài). */
  onToggleWord: (v: ReadingVocab) => void;
  onPassed: (vocab: ReadingVocab[]) => void;
}) {
  const [topics, setTopics] = useState<ReadingTopic[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(OPEN_KEY);
    } catch {
      return null;
    }
  });
  const [askStart, setAskStart] = useState(false);
  const [testMode, setTestMode] = useState<'test' | 'review' | null>(null);

  useEffect(() => {
    let alive = true;
    loadReading()
      .then((list) => alive && setTopics(sortByLevel(list)))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const current = useMemo(() => (topics ? currentTopic(topics, progress) : null), [topics, progress]);
  const selected = topics?.find((t) => t.id === selectedId) ?? current;
  const passed = topics
    ? passedCount(
        progress,
        topics.map((t) => t.id),
      )
    : 0;
  const learning = !!selected && openId === selected.id;

  const setLearning = (on: boolean) => {
    const id = on && selected ? selected.id : null;
    setOpenId(id);
    try {
      if (id) localStorage.setItem(OPEN_KEY, id);
      else localStorage.removeItem(OPEN_KEY);
    } catch {
      // Không lưu được thì chỉ nhớ trong lần mở này.
    }
  };
  const select = (id: string) => setSelectedId(id);
  const next = selected && topics ? (topics.find((t) => t.level === selected.level + 1) ?? null) : null;

  if (failed) return <p className="error">{STR.reading.loadError}</p>;
  if (!topics) return <p className="muted">{STR.reading.loading}</p>;

  const record = selected ? progress[selected.id] : undefined;
  const unsaved = selected ? selected.vocab.filter((v) => !savedWords.has(v.en.toLowerCase())) : [];

  return (
    <section className="card reading-hub">
      <h2 className="card-title">{STR.reading.title}</h2>
      <p className="muted">{STR.reading.intro}</p>

      <div className="level-path" role="list" aria-label={STR.reading.passedOf(passed, topics.length)}>
        {topics.map((t) => {
          const done = !!progress[t.id]?.passed;
          const isCurrent = current?.id === t.id;
          const open = done || isCurrent;
          return (
            <button
              key={t.id}
              type="button"
              role="listitem"
              className={`lv-node${done ? ' done' : ''}${isCurrent ? ' current' : ''}${selected?.id === t.id ? ' selected' : ''}`}
              disabled={!open}
              onClick={() => select(t.id)}
              aria-label={`Lv ${t.level}${done ? ` · ${STR.reading.passedTag}` : open ? '' : ` · ${STR.reading.locked}`}`}
            >
              {done ? '✓' : open ? t.level : '🔒'}
            </button>
          );
        })}
      </div>
      <p className="level-count">{STR.reading.passedOf(passed, topics.length)}</p>
      {!current && <p className="reading-allpassed">{STR.reading.allPassed}</p>}

      {selected && (
        <div className="level-card">
          <span className="topic-tags">
            <b className="lv-badge">Lv {selected.level}</b>
            <em>{selected.topic}</em>
            <time>{selected.date.split('-').reverse().join('/')}</time>
          </span>
          <strong className="level-title">{selected.title}</strong>
          <span className="topic-progress">
            {record?.passed
              ? `✓ ${STR.reading.passedTag} · ${STR.reading.attempts(record.attempts)}`
              : record
                ? STR.reading.attempts(record.attempts)
                : STR.reading.notDone}
            {' · '}
            {STR.reading.words(selected.articleWords)}
          </span>
          {!learning && (
            <button type="button" className="btn btn-primary level-start" onClick={() => setLearning(true)}>
              {record?.passed ? STR.reading.review(selected.level) : STR.reading.start(selected.level)}
            </button>
          )}
        </div>
      )}

      {selected && learning && (
        <section className="reading-vocab" aria-label={STR.reading.learnHead(selected.vocab.length)}>
          <h3>{STR.reading.learnHead(selected.vocab.length)}</h3>
          <p className="muted">{STR.reading.learnHint}</p>
          {unsaved.length === 0 && <p className="rv-done">{STR.reading.allLearned}</p>}
          <ul>
            {unsaved.map((v) => (
              <li key={v.en}>
                <div className="rv-word">
                  <strong>{v.form && v.form !== v.en ? `${v.en} (${v.form})` : v.en}</strong>
                  <em>{v.ipa}</em>
                  <i>{v.pos}</i>
                </div>
                <span className="rv-vi">{v.vi}</span>
                <button
                  type="button"
                  className="rv-learn"
                  onClick={() => {
                    sfx('confirm');
                    onToggleWord(v);
                  }}
                  aria-label={`${STR.reading.learn}: ${v.en}`}
                >
                  {STR.reading.learn}
                </button>
              </li>
            ))}
          </ul>
          <div className="reading-vocab-actions">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={unsaved.length === 0}
              onClick={() => onSaveWords(unsaved)}
            >
              {unsaved.length === 0 ? `✓ ${STR.reading.savedWords}` : STR.reading.saveWords(unsaved.length)}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                openExternal(selected.source).catch(() => {});
              }}
            >
              {STR.reading.openArticle} ↗
            </button>
            {record?.passed && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSelectedId(selected.id);
                  setTestMode('review');
                }}
              >
                {STR.reading.showAnswers}
              </button>
            )}
          </div>
          <button type="button" className="btn btn-primary reading-start" onClick={() => setAskStart(true)}>
            {STR.reading.startTest}
            <small>
              {Math.round(timeLimitSec(selected) / 60)} min · {selected.questions.length} questions
            </small>
          </button>
        </section>
      )}

      {askStart && selected && (
        <ConfirmBox
          title={STR.reading.readyTitle}
          text={STR.reading.readyText(Math.round(timeLimitSec(selected) / 60), selected.questions.length)}
          yes={STR.reading.readyStart}
          no={STR.reading.readyBack}
          onYes={() => {
            setSelectedId(selected.id);
            setAskStart(false);
            setTestMode('test');
          }}
          onNo={() => setAskStart(false)}
        />
      )}

      {testMode && selected && (
        <ReadingTest
          key={`${selected.id}-${testMode}`}
          lesson={selected}
          mode={testMode}
          nextLevel={next?.level ?? null}
          onSave={(score, total) => {
            onSave(selected.id, score, total);
            if (score === total) onPassed(selected.vocab);
          }}
          onNext={() => {
            setTestMode(null);
            if (next) select(next.id);
          }}
          onClose={() => {
            setTestMode(null);
            setSelectedId(null);
          }}
        />
      )}
    </section>
  );
}

/** Thẻ tiến hóa Nhãn Thần: dạng hiện tại, nguyên liệu và nút Nâng cấp. */
interface SkinProps {
  /** Skin đã sở hữu. */
  ownedSkins: readonly string[];
  /** Mặc skin `id`; null = dáng gốc. */
  onPickSkin: (id: string | null) => void;
}

function EvolveCard({
  evo,
  mastered,
  onEvolve,
  ownedSkins,
  onPickSkin,
}: { evo: Evolution; mastered: number; onEvolve: () => void } & SkinProps) {
  const skin = useContext(SkinContext);
  const [viewing, setViewing] = useState(false);
  const [picking, setPicking] = useState(false);
  return (
    <div className="evo-card">
      {viewing && (
        <MascotViewer
          stage={evo.index}
          skin={skin}
          title={evo.stage.name}
          subtitle={`${STR.viewer.current}: ${skin ? (STR.shop.items[skin]?.name ?? skin) : STR.viewer.defaultSkin}`}
          onClose={() => setViewing(false)}
        />
      )}
      {picking && (
        <SkinPicker
          stage={evo.index}
          owned={ownedSkins}
          equipped={skin}
          onPick={onPickSkin}
          onClose={() => setPicking(false)}
        />
      )}
      <div className="evo-hero">
        <button
          type="button"
          className="evo-view"
          onClick={() => {
            sfx('open');
            setViewing(true);
          }}
          aria-label={STR.viewer.tapToView}
          title={STR.viewer.tapToView}
        >
          <MascotForm stage={evo.index} size={132} />
        </button>
        <div className="evo-info">
          <span className="streak-label">{STR.evolve.title}</span>
          <strong>{evo.stage.name}</strong>
          <span className="muted">{STR.evolve.material(mastered)}</span>
          <span className="streak-bar" aria-hidden="true">
            <span style={{ width: `${Math.round(evo.progress * 100)}%` }} />
          </span>
          <span className="streak-sub">
            {evo.next
              ? evo.canEvolve
                ? STR.evolve.upgradeReady(evo.next.name)
                : STR.evolve.toNext(evo.toNext, evo.next.name)
              : STR.evolve.maxed}
          </span>
        </div>
      </div>
      <button
        type="button"
        className="btn btn-ghost evo-skin-btn"
        onClick={() => {
          sfx('open');
          setPicking(true);
        }}
      >
        {STR.skinPicker.open}
        <small>{skin ? (STR.shop.items[skin]?.name ?? skin) : STR.viewer.defaultSkin}</small>
      </button>
      {evo.next && (
        <button
          type="button"
          className={`btn evo-upgrade${evo.canEvolve ? ' ready' : ''}`}
          disabled={!evo.canEvolve}
          onClick={onEvolve}
        >
          <span>{STR.evolve.upgrade}</span>
          {!evo.canEvolve && <small>{STR.evolve.upgradeNeed(evo.toNext)}</small>}
        </button>
      )}
      <p className="muted evo-hint">{STR.evolve.hint}</p>
    </div>
  );
}

/** Ôn nhanh 10 câu trắc nghiệm từ sổ từ vựng; trả lời đúng = thêm nguyên liệu tiến hóa. */
function Drill({
  words,
  mastered,
  stage,
  onCorrect,
  onClose,
}: {
  words: VocabWord[];
  mastered: Set<string>;
  stage: number;
  onCorrect: (en: string) => void;
  onClose: () => void;
}) {
  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState<ChoiceQuestion[]>(() => makeDrill(words, mastered));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const [newWords, setNewWords] = useState(0);
  // Đã đủ nguyên liệu từ trước lượt này thì không báo lại.
  const [readyBefore] = useState(() => evolution(stage, mastered.size).canEvolve);

  useBackHandler(true, onClose);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const finished = index >= questions.length;
  const q = questions[index];

  const answer = (opt: string) => {
    if (picked != null) return;
    setPicked(opt);
    if (opt === q.answer) {
      setCorrect((n) => n + 1);
      if (!mastered.has(q.word.en.toLowerCase())) setNewWords((n) => n + 1);
      onCorrect(q.word.en);
    }
  };

  const again = () => {
    setRound((n) => n + 1);
    setQuestions(makeDrill(words, mastered));
    setIndex(0);
    setPicked(null);
    setCorrect(0);
    setNewWords(0);
  };

  const readyNow = evolution(stage, mastered.size).canEvolve;

  return createPortal(
    <div className="drill-screen" role="dialog" aria-modal="true" aria-label={STR.drill.title}>
      <div className="reading-top">
        <button type="button" className="reading-close" onClick={onClose} aria-label={STR.drill.close}>
          ×
        </button>
        <span className="reading-top-title">
          {STR.drill.title}
          {!finished && ` · ${index + 1}/${questions.length}`}
        </span>
      </div>
      <div key={round} className="drill-body">
        {questions.length === 0 ? (
          <p className="muted">{STR.drill.needWords}</p>
        ) : finished ? (
          <section className="reading-verdict pass">
            <strong>
              {correct}/{questions.length}
            </strong>
            <p>{STR.drill.result(newWords)}</p>
            {readyNow && !readyBefore && <p className="drill-rankup">{STR.drill.rankUp}</p>}
            <div className="reading-result-actions drill-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                {STR.drill.close}
              </button>
              <button type="button" className="btn btn-primary" onClick={again}>
                {STR.drill.again}
              </button>
            </div>
          </section>
        ) : (
          <>
            <p className="drill-kind">{q.kind === 'en2vi' ? STR.drill.en2vi : STR.drill.vi2en}</p>
            <div className="drill-prompt">
              <strong>{q.prompt}</strong>
              {q.kind === 'en2vi' && q.word.ipa && <em>{q.word.ipa}</em>}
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
                    onClick={() => answer(opt)}
                  >
                    <span className="rq-letter">{LETTERS[i]}</span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            {picked != null && (
              <button
                type="button"
                className="btn btn-primary reading-start"
                onClick={() => {
                  setPicked(null);
                  setIndex((n) => n + 1);
                }}
              >
                {index + 1 < questions.length ? STR.drill.next : STR.drill.finish}
              </button>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Sổ từ vựng: thẻ tiến hóa, nút Ôn nhanh và danh sách từ. */
function VocabBook({
  words,
  mastered,
  evo,
  onEvolve,
  onMastered,
  ownedSkins,
  onPickSkin,
}: {
  words: VocabWord[];
  mastered: Record<string, number>;
  evo: Evolution;
  onEvolve: () => void;
  onMastered: (words: string[]) => void;
} & SkinProps) {
  const [sort, setSort] = useState<'date' | 'alpha'>('date');
  const [drilling, setDrilling] = useState(false);
  const masteredSet = useMemo(() => new Set(Object.keys(mastered)), [mastered]);
  const sorted = useMemo(() => {
    const list = [...words];
    if (sort === 'alpha') list.sort((a, b) => a.en.localeCompare(b.en, 'vi'));
    else list.sort((a, b) => b.ts - a.ts);
    return list;
  }, [words, sort]);

  return (
    <section className="card">
      <EvolveCard
        evo={evo}
        mastered={masteredSet.size}
        onEvolve={onEvolve}
        ownedSkins={ownedSkins}
        onPickSkin={onPickSkin}
      />
      <button
        type="button"
        className="btn btn-primary toeic-practice"
        onClick={() => setDrilling(true)}
        disabled={words.length < 4}
      >
        {STR.drill.start}
      </button>
      {drilling && (
        <Drill
          words={words}
          mastered={masteredSet}
          stage={evo.index}
          onCorrect={(en) => onMastered([en])}
          onClose={() => setDrilling(false)}
        />
      )}

      <div className="sort-row">
        <span className="muted">{STR.drill.allWords(words.length)}</span>
        <button
          type="button"
          className={`btn${sort === 'date' ? ' active' : ''}`}
          onClick={() => setSort('date')}
        >
          {STR.toeic.sortByDate}
        </button>
        <button
          type="button"
          className={`btn${sort === 'alpha' ? ' active' : ''}`}
          onClick={() => setSort('alpha')}
        >
          {STR.toeic.sortByAlpha}
        </button>
      </div>

      {sorted.length === 0 ? (
        <p className="muted">{STR.toeic.empty}</p>
      ) : (
        <ul className="word-list">
          {sorted.map((w) => {
            const ok = masteredSet.has(w.en.toLowerCase());
            return (
              <li key={w.id} className={ok ? 'mastered' : ''}>
                <div className="word-main">
                  <span className="word-en">
                    <strong>{w.en}</strong>
                    {ok && (
                      <em className="word-ok" title={STR.drill.masteredTag}>
                        ✓
                      </em>
                    )}
                  </span>
                  {(w.ipa || w.pos) && (
                    <span className="word-meta">
                      {w.ipa && <em className="word-ipa">{w.ipa}</em>}
                      {w.pos && <em className="word-pos">{w.pos}</em>}
                    </span>
                  )}
                  <span className="word-vi">{w.vi}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

interface Props {
  words: VocabWord[];
  reading: Record<string, ReadingProgress>;
  mastered: Record<string, number>;
  onMastered: (words: string[]) => void;
  evo: Evolution;
  onEvolve: () => void;
  onDelete: (id: string) => void;
  onSeed: (words: VocabWord[]) => void;
  onSaveReading: (topicId: string, score: number, total: number) => void;
  ownedSkins: readonly string[];
  onPickSkin: (id: string | null) => void;
}

/** Tab TOEIC: bài đọc The Hacker News theo level và sổ từ vựng. */
function ToeicScreen({
  words,
  reading,
  mastered,
  onMastered,
  evo,
  onEvolve,
  onDelete,
  onSeed,
  onSaveReading,
  ownedSkins,
  onPickSkin,
}: Props) {
  const [section, setSection] = useState<'reading' | 'vocab'>('reading');
  const saved = useMemo(() => new Set(words.map((w) => w.en.toLowerCase())), [words]);

  /** Lưu các từ của bài đọc vào sổ (bỏ qua từ đã có). */
  const saveWords = (vocab: ReadingVocab[]) => {
    const fresh = vocab.filter((v) => !saved.has(v.en.toLowerCase()));
    if (fresh.length === 0) return;
    const now = Date.now();
    const addedAt = new Date().toISOString().slice(0, 10);
    onSeed(
      fresh.map((v, i) => ({
        id: `rd-${now.toString(36)}-${i}`,
        en: v.en,
        vi: v.vi,
        ipa: v.ipa,
        pos: v.pos,
        skill: 'reading',
        addedAt,
        ts: now + i,
      })),
    );
  };

  return (
    <>
      <div className="seg-mode toeic-sections" role="tablist" aria-label="Mục TOEIC">
        {(['reading', 'vocab'] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={section === s}
            className={section === s ? 'active' : ''}
            onClick={() => setSection(s)}
          >
            {s === 'reading' ? STR.reading.tabReading : STR.reading.tabVocab}
          </button>
        ))}
      </div>
      {section === 'reading' ? (
        <ReadingHub
          progress={reading}
          savedWords={saved}
          onSave={onSaveReading}
          onSaveWords={saveWords}
          onToggleWord={(v) => {
            const hit = words.find((w) => w.en.toLowerCase() === v.en.toLowerCase());
            if (hit) onDelete(hit.id);
            else saveWords([v]);
          }}
          onPassed={(vocab) => {
            // Pass cả bài: lưu từ vào sổ và tính luôn là đã test đúng.
            saveWords(vocab);
            onMastered(vocab.map((v) => v.en));
          }}
        />
      ) : (
        <VocabBook
          words={words}
          mastered={mastered}
          evo={evo}
          onEvolve={onEvolve}
          onMastered={onMastered}
          ownedSkins={ownedSkins}
          onPickSkin={onPickSkin}
        />
      )}
    </>
  );
}

/** memo: tab TOEIC không vẽ lại khi gõ số liệu ở tab Gym. */
export default memo(ToeicScreen);
