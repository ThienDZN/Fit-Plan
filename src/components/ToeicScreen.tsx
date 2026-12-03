import UiIcon from './UiIcon';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { mondayOf } from '../core/dates';
import { HK, multiplier, passWeekly, readingDoneReward, recordReadingDone } from '../core/hienkim';
import { formatClock, loadReading, scoreAnswers, timeLimitSec, wrongNumbers } from '../core/reading';
import type { HienKimState, ReadingProgress, ReadingTopic, ReadingVocab, VocabWord } from '../core/types';
import { daysToReset, fallbackWeek, mergeWeek, weekCurrent } from '../core/weekly';
import { DEFAULT_AI_BASE, DEFAULT_AI_MODEL, loadAiKey, type AiConfig } from '../native/ai';
import { cacheStale, fetchLatestTopics, loadWeekCache, saveWeekCache, type WeekCache } from '../native/hnFeed';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import ArticleReader from './ArticleReader';
import HienKimIcon from './HienKimIcon';
import RewardsPanel from './RewardsPanel';
import SpeakButton from './SpeakButton';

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
  reward = 0,
  onSave,
  onNext,
  onClose,
}: {
  lesson: ReadingTopic;
  mode: 'test' | 'review';
  nextLevel: number | null;
  /** Hiện kim nhận được vì làm xong bài (0 = đã hết lượt thưởng hôm nay). */
  reward?: number;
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

  // Bản 4.5: đọc bài ngay trong app (đồng hồ vẫn chạy).
  const [reading, setReading] = useState(false);
  const openArticle = () => setReading(true);

  // Back khi đang làm bài thì hỏi trước khi thoát.
  useBackHandler(confirm == null && !reading, () => (phase === 'test' ? setConfirm('quit') : onClose()));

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
            {STR.reading.openInTest} →
          </button>
        )}

        {phase === 'pass' && (
          <section className="reading-verdict pass" aria-live="polite">
            <strong>{STR.reading.passed}</strong>
            <span>
              {score}/{total}
            </span>
            <p>{STR.reading.passedText(nextLevel)}</p>
            {reward > 0 && (
              <p className="reading-reward">
                <HienKimIcon size={16} /> {STR.reading.doneReward(reward)}
              </p>
            )}
          </section>
        )}
        {phase === 'fail' && (
          <section className="reading-verdict fail" aria-live="polite">
            {timedOut && <p className="reading-timeup">{STR.reading.timeUp}</p>}
            <strong>{STR.reading.failed}</strong>
            <span>{STR.reading.failedText(score, total)}</span>
            <p>{STR.reading.wrongList(wrong)}</p>
            {reward > 0 && (
              <p className="reading-reward">
                <HienKimIcon size={16} /> {STR.reading.doneReward(reward)}
              </p>
            )}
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
                {STR.reading.openInTest} →
              </button>
            )}
          </div>
        )}
      </div>

      {reading && (
        <ArticleReader url={lesson.source} title={lesson.title} vocab={lesson.vocab} onClose={() => setReading(false)} />
      )}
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
/** Bộ bài có sẵn chưa tải được tin mới: thử lại sau 1 giờ. */
const RETRY_MS = 60 * 60 * 1000;

/**
 * The Hacker News theo tuần (bản 4.5): 5 level/tuần, sang tuần mới reset.
 * Bộ bài lấy theo tin mới nhất (tự cập nhật), không được thì dùng kho có sẵn.
 */
function ReadingHub({
  progress,
  savedWords,
  hk,
  today,
  aiBaseUrl,
  aiModel,
  onSave,
  onSaveWords,
  onToggleWord,
  onPassed,
  onDone,
}: {
  progress: Record<string, ReadingProgress>;
  savedWords: Set<string>;
  hk: HienKimState;
  today: string;
  aiBaseUrl?: string;
  aiModel?: string;
  onSave: (topicId: string, score: number, total: number) => void;
  onSaveWords: (vocab: ReadingVocab[]) => void;
  /** Bấm "Học": chuyển từ vào sổ từ vựng để ôn (biến khỏi danh sách bài). */
  onToggleWord: (v: ReadingVocab) => void;
  onPassed: (topic: ReadingTopic) => void;
  /** Làm xong một bài (bất kể điểm): trả về số hiện kim thưởng cố định. */
  onDone: (topic: ReadingTopic) => number;
}) {
  const [doneReward, setDoneReward] = useState(0);
  const week = mondayOf(today);
  const [cache, setCache] = useState<WeekCache | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [usesAi, setUsesAi] = useState(false);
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
  const [reader, setReader] = useState<ReadingTopic | null>(null);
  const passed = useMemo(() => hk.weekly[week] ?? [], [hk.weekly, week]);
  const passedRef = useRef(passed);
  passedRef.current = passed;
  const pool = useRef<ReadingTopic[]>([]);

  /** Tải 5 tin mới nhất, ghép vào bộ tuần (giữ level đã qua). */
  const refresh = async (base: WeekCache) => {
    setRefreshing(true);
    setRefreshFailed(false);
    try {
      const key = await loadAiKey().catch(() => '');
      const ai: AiConfig | null = key
        ? { baseUrl: aiBaseUrl || DEFAULT_AI_BASE, model: aiModel || DEFAULT_AI_MODEL, key }
        : null;
      setUsesAi(!!ai);
      const dict = pool.current.flatMap((t) => t.vocab);
      const fresh = await fetchLatestTopics(dict, ai);
      if (fresh.length === 0) throw new Error('no topics');
      const next: WeekCache = {
        week: base.week,
        source: 'feed',
        at: Date.now(),
        topics: mergeWeek(base.topics, fresh, passedRef.current),
      };
      saveWeekCache(next);
      setCache(next);
    } catch {
      const next = { ...base, at: Date.now() };
      saveWeekCache(next);
      setCache(next);
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let alive = true;
    loadReading()
      .then((list) => {
        if (!alive) return;
        pool.current = list;
        const saved = loadWeekCache();
        const current: WeekCache =
          saved && saved.week === week && saved.topics.length > 0
            ? saved
            : { week, source: 'bundled', at: 0, topics: fallbackWeek(list, today) };
        if (current !== saved) saveWeekCache(current);
        setCache(current);
        if (
          (current.source === 'bundled' && Date.now() - current.at > RETRY_MS) ||
          (saved === current && cacheStale(current))
        ) {
          void refresh(current);
        }
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // Chỉ chạy lại khi sang tuần mới.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);

  const topics = useMemo(() => cache?.topics ?? [], [cache]);
  const current = useMemo(() => weekCurrent(topics, passed), [topics, passed]);
  const selected = topics.find((t) => t.id === selectedId) ?? current ?? topics[topics.length - 1] ?? null;
  const learning = !!selected && openId === selected.id;
  const mult = multiplier(hk, today);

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
  const next = selected ? (topics.find((t) => t.level === selected.level + 1) ?? null) : null;

  if (failed) return <p className="error">{STR.reading.loadError}</p>;
  if (!cache) return <p className="muted">{STR.reading.loading}</p>;

  const done = (id: string) => passed.includes(id);
  const record = selected ? progress[selected.id] : undefined;
  const selectedDone = !!selected && done(selected.id);
  const unsaved = selected ? selected.vocab.filter((v) => !savedWords.has(v.en.toLowerCase())) : [];

  return (
    <section className="card reading-hub">
      <h2 className="card-title">{STR.reading.title}</h2>
      <p className="muted">{STR.reading.intro}</p>

      <div className="week-strip">
        <span>
          <b>{STR.reading.weekTitle(passed.length, topics.length)}</b>
          <small>{STR.reading.resetIn(daysToReset(today))}</small>
        </span>
        <span className="week-mult">
          <HienKimIcon size={16} /> {STR.hk.mult(mult)}
        </span>
      </div>
      <p className="muted week-source">
        {refreshing
          ? STR.reading.refreshing
          : cache.source === 'feed'
            ? STR.reading.sourceFeed
            : refreshFailed
              ? STR.reading.refreshFail
              : STR.reading.sourceBundled}
        {usesAi && cache.source === 'feed' && ` · ${STR.reading.refreshAi}`}
      </p>
      {cache.source === 'bundled' && !refreshing && (
        <button type="button" className="btn btn-ghost week-refresh" onClick={() => void refresh(cache)}>
          ↻ {STR.reading.refresh}
        </button>
      )}

      <div className="level-path week" role="list" aria-label={STR.reading.weekTitle(passed.length, topics.length)}>
        {topics.map((t) => {
          const ok = done(t.id);
          const isCurrent = current?.id === t.id;
          const open = ok || isCurrent;
          return (
            <button
              key={t.id}
              type="button"
              role="listitem"
              className={`lv-node${ok ? ' done' : ''}${isCurrent ? ' current' : ''}${selected?.id === t.id ? ' selected' : ''}`}
              disabled={!open}
              onClick={() => select(t.id)}
              aria-label={`Lv ${t.level}${ok ? ` · ${STR.reading.passedTag}` : open ? '' : ` · ${STR.reading.locked}`}`}
            >
              {ok ? '✓' : open ? t.level : <UiIcon name="lock" size={14} />}
            </button>
          );
        })}
      </div>
      {!current && <p className="reading-allpassed">{STR.reading.allWeek}</p>}

      {selected && (
        <div className="level-card">
          <span className="topic-tags">
            <b className="lv-badge">Lv {selected.level}</b>
            <em>{selected.topic}</em>
            <time>{selected.date.split('-').reverse().join('/')}</time>
          </span>
          <strong className="level-title">{selected.title}</strong>
          <span className="topic-progress">
            {selectedDone
              ? `✓ ${STR.reading.passedTag} · +×${HK.levelBonus.toLocaleString('vi-VN')}`
              : record
                ? STR.reading.attempts(record.attempts)
                : STR.reading.notDone}
            {' · '}
            {STR.reading.words(selected.articleWords)}
          </span>
          {!learning && (
            <button type="button" className="btn btn-primary level-start" onClick={() => setLearning(true)}>
              {selectedDone ? STR.reading.review(selected.level) : STR.reading.start(selected.level)}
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
                <SpeakButton text={v.en} />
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
            <button type="button" className="btn btn-ghost" disabled={unsaved.length === 0} onClick={() => onSaveWords(unsaved)}>
              {unsaved.length === 0 ? `✓ ${STR.reading.savedWords}` : STR.reading.saveWords(unsaved.length)}
            </button>
            <button type="button" className="btn" onClick={() => setReader(selected)}>
              {STR.reading.openArticle} →
            </button>
            {selectedDone && (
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

      {reader && <ArticleReader url={reader.source} title={reader.title} vocab={reader.vocab} onClose={() => setReader(null)} />}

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
          reward={doneReward}
          onSave={(score, total) => {
            setDoneReward(onDone(selected));
            onSave(selected.id, score, total);
            if (score === total) onPassed(selected);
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

interface Props {
  words: VocabWord[];
  reading: Record<string, ReadingProgress>;
  mastered: Record<string, number>;
  onMastered: (words: string[]) => void;
  /** Bỏ dấu đã thuộc (sai trong Thách đấu). */
  onForget: (words: string[]) => void;
  onDelete: (id: string) => void;
  onSeed: (words: VocabWord[]) => void;
  onSaveReading: (topicId: string, score: number, total: number) => void;
  hk: HienKimState;
  today: string;
  onHk: (fn: (h: HienKimState) => HienKimState | null) => void;
  aiBaseUrl?: string;
  aiModel?: string;
}

/** Tab TOEIC: The Hacker News theo tuần và mục Tiền thưởng. */
function ToeicScreen({
  words,
  reading,
  mastered,
  onMastered,
  onForget,
  onDelete,
  onSeed,
  onSaveReading,
  hk,
  today,
  onHk,
  aiBaseUrl,
  aiModel,
}: Props) {
  const [section, setSection] = useState<'reading' | 'rewards'>('reading');
  const saved = useMemo(() => new Set(words.map((w) => w.en.toLowerCase())), [words]);

  /** Lưu các từ của bài đọc vào sổ (bỏ qua từ đã có). */
  const saveWords = (vocab: ReadingVocab[]) => {
    const fresh = vocab.filter((v) => !saved.has(v.en.toLowerCase()));
    if (fresh.length === 0) return;
    const now = Date.now();
    const addedAt = today;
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
        {(['reading', 'rewards'] as const).map((s) => (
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
          hk={hk}
          today={today}
          aiBaseUrl={aiBaseUrl}
          aiModel={aiModel}
          onSave={onSaveReading}
          onSaveWords={saveWords}
          onToggleWord={(v) => {
            const hit = words.find((w) => w.en.toLowerCase() === v.en.toLowerCase());
            if (hit) onDelete(hit.id);
            else saveWords([v]);
          }}
          onPassed={(topic) => {
            // Pass cả bài: lưu từ vào sổ, tính là đã thuộc và cộng level tuần (hệ số hiện kim).
            saveWords(topic.vocab);
            onMastered(topic.vocab.map((v) => v.en));
            onHk((h) => passWeekly(h, today, topic.id));
          }}
          onDone={() => {
            const r = readingDoneReward(hk, today);
            if (r > 0) onHk((h) => recordReadingDone(h, today));
            return r;
          }}
        />
      ) : (
        <RewardsPanel words={words} mastered={mastered} hk={hk} today={today} onHk={onHk} onMastered={onMastered} onForget={onForget} />
      )}
    </>
  );
}

/** memo: tab TOEIC không vẽ lại khi gõ số liệu ở tab Gym. */
export default memo(ToeicScreen);
