import { useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { HK, skillCorrect } from '../core/hienkim';
import { TRANSLATE_STAGE } from '../core/mascot';
import { makeSentence, type SentenceQuestion } from '../core/sentences';
import type { HienKimState, VocabWord } from '../core/types';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import HienKimIcon from './HienKimIcon';
import MascotForm from './MascotForm';
import SpeakButton from './SpeakButton';

const LETTERS = ['A', 'B', 'C', 'D'];

/**
 * Kỹ năng Lv6 "Dịch câu": Nhãn Thần tự bật lên giữa màn hình (không cần
 * bấm), ghép các từ đã học thành câu và bắt chọn bản dịch đúng. Một câu
 * mỗi lần hiện; đúng +1 hiện kim (tối đa 15/ngày). Tắt được ở tab Nhãn Thần.
 */
export default function TranslatePopup({
  words,
  hk,
  today,
  onHk,
  onClose,
}: {
  words: VocabWord[];
  hk: HienKimState;
  today: string;
  onHk: (fn: (h: HienKimState) => HienKimState | null) => void;
  onClose: () => void;
}) {
  const [q] = useState<SentenceQuestion | null>(() => makeSentence(words));
  const [picked, setPicked] = useState<string | null>(null);
  const [got, setGot] = useState(0);
  useBackHandler(true, onClose);

  if (!q) return null;
  const todayGot = hk.skill[today] ?? 0;

  const answer = (opt: string) => {
    if (picked != null) return;
    setPicked(opt);
    if (opt === q.answer) {
      sfx('confirm');
      const [, n] = skillCorrect(hk, today);
      setGot(n);
      if (n > 0) onHk((h) => skillCorrect(h, today)[0]);
    } else sfx('fail');
  };

  return createPortal(
    <div className="tp-overlay" onClick={(e) => e.target === e.currentTarget && picked != null && onClose()}>
      <div className="tp-card" role="dialog" aria-modal="true" aria-label={STR.skill.title}>
        <div className="tp-head">
          <MascotForm stage={TRANSLATE_STAGE} size={52} />
          <div>
            <strong>{STR.skill.popupTitle}</strong>
            <small>
              <HienKimIcon size={12} /> {STR.skill.today(todayGot, HK.skillDailyCap)}
            </small>
          </div>
          <button type="button" className="reading-close tp-close" onClick={onClose} aria-label={STR.skill.close}>
            ×
          </button>
        </div>
        <div className="drill-prompt sentence">
          <strong>{q.en}</strong>
          <SpeakButton text={q.en} />
        </div>
        <div className="rq-options">
          {q.options.map((opt, i) => {
            const state = picked == null ? '' : opt === q.answer ? ' correct' : opt === picked ? ' drill-wrong' : '';
            return (
              <button key={opt} type="button" className={`rq-opt${state}`} disabled={picked != null} onClick={() => answer(opt)}>
                <span className="rq-letter">{LETTERS[i]}</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
        {picked != null && (
          <div className="duel-feedback">
            {picked === q.answer ? <p className="duel-ok">{STR.skill.right(got)}</p> : <p className="duel-bad">{STR.skill.wrong}</p>}
            <p className="muted skill-used">
              {STR.skill.used}{' '}
              {q.words.map((w) => (
                <span key={w.id} className="skill-word">
                  <b>{w.en}</b> = {w.vi}
                </span>
              ))}
            </p>
            <button type="button" className="btn btn-primary reading-start" onClick={onClose}>
              {STR.skill.close}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
