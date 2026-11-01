import { useMemo, useState } from 'react';
import {
  checkArrange,
  makeQuestion,
  shuffle,
  type ArrangeQuestion,
  type ChoiceQuestion,
  type QuizKind,
  type Question,
} from '../core/quiz';
import { speak } from '../core/speech';
import type { VocabWord } from '../core/types';
import { STR } from '../strings';

interface Props {
  words: VocabWord[];
  onClose: () => void;
}

const KINDS: QuizKind[] = ['flip', 'en2vi', 'vi2en', 'arrange'];

const KIND_LABEL: Record<QuizKind, string> = {
  flip: STR.quiz.flip,
  en2vi: STR.quiz.en2vi,
  vi2en: STR.quiz.vi2en,
  arrange: STR.quiz.arrange,
};

const ROUND = 10;

/**
 * Khung ôn luyện: chọn dạng bài, làm từng câu, chấm điểm cuối lượt.
 */
export default function QuizPanel({ words, onClose }: Props) {
  const [kind, setKind] = useState<QuizKind>('flip');
  const [seed, setSeed] = useState(0);

  const questions = useMemo(
    () => makeQuestionPool(kind, words, seed),
    // seed đổi khi bấm "Lượt mới"
    [kind, words, seed],
  );

  return (
    <div className="quiz" role="dialog" aria-modal="true" aria-label={STR.quiz.title}>
      <div className="quiz-head">
        <strong className="quiz-title">{STR.quiz.title}</strong>
        <button type="button" className="quiz-close" onClick={onClose} aria-label={STR.quiz.close}>
          ×
        </button>
      </div>

      <div className="quiz-kinds" role="tablist" aria-label={STR.quiz.pickKind}>
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            className={kind === k ? 'active' : ''}
            onClick={() => {
              setKind(k);
              setSeed((s) => s + 1);
            }}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>

      <Session
        key={`${kind}-${seed}`}
        questions={questions}
        onRestart={() => setSeed((s) => s + 1)}
      />
    </div>
  );
}

/** Sinh danh sách câu hỏi cho một lượt. */
function makeQuestionPool(kind: QuizKind, words: VocabWord[], seed: number): Question[] {
  // rand nhỏ, đủ để mỗi lượt khác nhau nhưng vẫn tất định trong 1 lượt
  let n = seed * 9301 + 49297;
  const rand = () => {
    n = (n * 9301 + 49297) % 233280;
    return n / 233280;
  };
  const picked = shuffle(words, rand).slice(0, Math.min(ROUND, words.length));
  return picked.map((w) => makeQuestion(kind, w, words, rand));
}

/** Một lượt làm bài. */
function Session({
  questions,
  onRestart,
}: {
  questions: Question[];
  onRestart: () => void;
}) {
  const [at, setAt] = useState(0);
  const [right, setRight] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  const q = questions[at];

  const advance = (ok: boolean) => {
    if (ok) setRight((r) => r + 1);
    else setWrongIds((w) => [...w, q.word.en]);
    if (at + 1 >= questions.length) setDone(true);
    else setAt((a) => a + 1);
  };

  if (questions.length === 0) {
    return <p className="muted">{STR.quiz.needWords}</p>;
  }

  if (done) {
    const pct = Math.round((right / questions.length) * 100);
    return (
      <div className="quiz-result">
        <p className="quiz-score">
          <strong>{right}</strong>/{questions.length}
          <em>{pct}%</em>
        </p>
        <p className="quiz-verdict">
          {pct >= 80 ? STR.quiz.great : pct >= 50 ? STR.quiz.okay : STR.quiz.retry}
        </p>
        {wrongIds.length > 0 && (
          <div className="quiz-wrong">
            <span>{STR.quiz.wrongList}</span>
            <ul>
              {wrongIds.map((w, i) => (
                <li key={`${w}-${i}`}>{w}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="quiz-actions">
          <button type="button" className="btn btn-primary" onClick={onRestart}>
            {STR.quiz.again}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="quiz-progress">
        <span>
          {at + 1}/{questions.length}
        </span>
        <div className="quiz-bar" aria-hidden="true">
          <div style={{ width: `${(at / questions.length) * 100}%` }} />
        </div>
      </div>

      {q.kind === 'flip' && <FlipQ key={q.word.id} question={q} onNext={advance} />}
      {(q.kind === 'en2vi' || q.kind === 'vi2en') && (
        <ChoiceQ key={q.word.id} question={q} onNext={advance} />
      )}
      {q.kind === 'arrange' && <ArrangeQ key={q.word.id} question={q} onNext={advance} />}
    </>
  );
}

/** Dạng 1: lật thẻ. */
function FlipQ({
  question,
  onNext,
}: {
  question: Extract<Question, { kind: 'flip' }>;
  onNext: (ok: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const w = question.word;

  return (
    <div className="quiz-body">
      <button
        type="button"
        className={`flipcard${open ? ' open' : ''}`}
        onClick={() => {
          if (!open) setOpen(true);
          else speak(w.en);
        }}
        aria-label={open ? w.vi : w.en}
      >
        {open ? (
          <>
            <strong className="flip-vi">{w.vi}</strong>
            {w.ipa && <em className="flip-ipa">{w.ipa}</em>}
            <span className="flip-hint">{STR.quiz.tapToHear}</span>
          </>
        ) : (
          <>
            <strong className="flip-en">{w.en}</strong>
            {w.ipa && <em className="flip-ipa">{w.ipa}</em>}
            <span className="flip-hint">{STR.quiz.tapToFlip}</span>
          </>
        )}
      </button>

      {open && (
        <div className="quiz-actions two">
          <button type="button" className="btn btn-ghost" onClick={() => onNext(false)}>
            {STR.quiz.forgot}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onNext(true)}>
            {STR.quiz.remembered}
          </button>
        </div>
      )}
    </div>
  );
}

/** Dạng 2 & 3: chọn đáp án. */
function ChoiceQ({
  question,
  onNext,
}: {
  question: ChoiceQuestion;
  onNext: (ok: boolean) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const w = question.word;
  const isEn = question.kind === 'en2vi';

  const choose = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const ok = opt === question.answer;
    if (isEn) speak(w.en);
    window.setTimeout(() => onNext(ok), ok ? 550 : 1100);
  };

  return (
    <div className="quiz-body">
      <div className="quiz-prompt">
        <span>{isEn ? w.en : w.vi}</span>
        {isEn && w.ipa && <em>{w.ipa}</em>}
      </div>

      <div className="quiz-options">
        {question.options.map((opt) => {
          const state =
            picked == null
              ? ''
              : opt === question.answer
                ? ' right'
                : opt === picked
                  ? ' wrong'
                  : ' dim';
          return (
            <button
              key={opt}
              type="button"
              className={`quiz-option${state}`}
              onClick={() => choose(opt)}
              disabled={picked != null}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Dạng 4: sắp xếp mảnh thành từ đúng. */
function ArrangeQ({
  question,
  onNext,
}: {
  question: ArrangeQuestion;
  onNext: (ok: boolean) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);

  // mỗi mảnh cần một khoá duy nhất vì có thể trùng nội dung
  const bank = useMemo(
    () => question.pieces.map((p, i) => ({ id: `${i}-${p}`, text: p })),
    [question.pieces],
  );
  const [used, setUsed] = useState<string[]>([]);

  const take = (piece: { id: string; text: string }) => {
    if (checked != null) return;
    setPicked((p) => [...p, piece.text]);
    setUsed((u) => [...u, piece.id]);
  };

  const undo = () => {
    if (checked != null || picked.length === 0) return;
    setPicked((p) => p.slice(0, -1));
    setUsed((u) => u.slice(0, -1));
  };

  const check = () => {
    const ok = checkArrange(picked, question.answer);
    setChecked(ok);
    if (ok) speak(question.word.en);
    window.setTimeout(() => onNext(ok), ok ? 600 : 1200);
  };

  const hint = question.word.vi;

  return (
    <div className="quiz-body">
      {/* Không hiện phiên âm ở đây: phiên âm chứa chính các chữ cần ghép */}
      <div className="quiz-prompt small">
        <span>{hint}</span>
      </div>

      <div className={`arrange-slot${checked == null ? '' : checked ? ' right' : ' wrong'}`}>
        {picked.length === 0 ? (
          <span className="arrange-empty">{STR.quiz.pickPieces}</span>
        ) : (
          picked.map((p, i) => (
            <span key={`${p}-${i}`} className="arrange-piece placed">
              {p}
            </span>
          ))
        )}
      </div>

      <div className="arrange-bank">
        {bank.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`arrange-piece${used.includes(b.id) ? ' used' : ''}`}
            onClick={() => take(b)}
            disabled={used.includes(b.id) || checked != null}
          >
            {b.text}
          </button>
        ))}
      </div>

      {checked != null && (
        <p className={`arrange-verdict ${checked ? 'right' : 'wrong'}`}>
          {checked ? STR.quiz.correct : `${STR.quiz.answerIs} ${question.answer}`}
        </p>
      )}

      <div className="quiz-actions two">
        <button type="button" className="btn btn-ghost" onClick={undo} disabled={checked != null}>
          {STR.quiz.undo}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={check}
          disabled={picked.length === 0 || checked != null}
        >
          {STR.quiz.check}
        </button>
      </div>
    </div>
  );
}
