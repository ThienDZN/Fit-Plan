import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { makeDuel, type DuelQuestion } from '../core/challenge';
import {
  duelReward,
  earn,
  HK,
  multiplier,
  practiceReward,
  practiceStatus,
  recordPractice,
  startDuel,
  weeklyPassed,
} from '../core/hienkim';
import { makeDrill } from '../core/quiz';
import type { HienKimState, VocabWord } from '../core/types';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import DuelGame from './DuelGame';
import HienKimIcon from './HienKimIcon';
import SpeakButton from './SpeakButton';

function DuelConfirm({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  useBackHandler(true, onNo);
  return createPortal(
    <div className="reading-confirm" onClick={(e) => e.target === e.currentTarget && onNo()}>
      <div className="reading-confirm-box" role="alertdialog" aria-modal="true" aria-label={STR.rewards.duelConfirmTitle}>
        <h3>{STR.rewards.duelConfirmTitle}</h3>
        <p>{STR.rewards.duelConfirm(HK.duelFee)}</p>
        <div className="reading-confirm-actions">
          <button type="button" className="btn btn-ghost" onClick={onNo}>
            {STR.rewards.no}
          </button>
          <button type="button" className="btn btn-primary" onClick={onYes} autoFocus>
            {STR.rewards.yes}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Dải số dư hiện kim + hệ số tuần, dùng ở Tiền thưởng và tab Nhãn Thần. */
export function HkWallet({ hk, today }: { hk: HienKimState; today: string }) {
  const mult = multiplier(hk, today);
  return (
    <div className="hk-wallet">
      <HienKimIcon size={30} />
      <span className="hk-wallet-main">
        <small>{STR.hk.name}</small>
        <strong>{hk.balance.toLocaleString('vi-VN')}</strong>
      </span>
      <span className="hk-wallet-side">
        <b className={mult > 1 ? 'boost' : ''}>{STR.hk.mult(mult)}</b>
        <small>{STR.hk.multHint(weeklyPassed(hk, today), HK.weeklyLevels)}</small>
        <small>{hk.freeDay === today ? `✓ ${STR.hk.dailyGot}` : STR.hk.daily(HK.dailyFree)}</small>
      </span>
    </div>
  );
}

type Game = { mode: 'practice' | 'duel'; questions: DuelQuestion[] } | null;

/**
 * Mục Tiền thưởng (thay Từ vựng, bản 4.5): Khiêu chiến (dễ, chọn số câu,
 * thưởng ít, giới hạn lượt) và Thách đấu (tốn vé, khó, thưởng lớn), kèm
 * danh sách từ đã học có nút nghe phát âm.
 */
export default function RewardsPanel({
  words,
  mastered,
  hk,
  today,
  onHk,
  onMastered,
  onForget,
}: {
  words: VocabWord[];
  mastered: Record<string, number>;
  hk: HienKimState;
  today: string;
  onHk: (fn: (h: HienKimState) => HienKimState | null) => void;
  onMastered: (words: string[]) => void;
  onForget: (words: string[]) => void;
}) {
  const [count, setCount] = useState<number>(10);
  const [game, setGame] = useState<Game>(null);
  const [asking, setAsking] = useState(false);
  const [sort, setSort] = useState<'date' | 'alpha'>('date');
  const masteredSet = useMemo(() => new Set(Object.keys(mastered)), [mastered]);
  const known = useMemo(() => words.filter((w) => masteredSet.has(w.en.toLowerCase())), [words, masteredSet]);
  const status = practiceStatus(hk, mastered, today);
  const mult = multiplier(hk, today);
  const sorted = useMemo(() => {
    const list = [...words];
    if (sort === 'alpha') list.sort((a, b) => a.en.localeCompare(b.en, 'vi'));
    else list.sort((a, b) => b.ts - a.ts);
    return list;
  }, [words, sort]);

  const startPractice = () => {
    if (!status.canPlay || words.length < 4) return;
    sfx('open');
    const qs = makeDrill(words, masteredSet, count).map<DuelQuestion>((q) => ({
      kind: q.kind === 'en2vi' ? 'en2vi' : 'meaning',
      word: q.word,
      prompt: q.prompt,
      options: q.options,
      answer: q.answer,
    }));
    setGame({ mode: 'practice', questions: qs });
  };

  const startDuelGame = () => {
    setAsking(false);
    if (hk.balance < HK.duelFee || known.length < HK.duelMinWords) return;
    sfx('open');
    onHk((h) => startDuel(h, today));
    setGame({ mode: 'duel', questions: makeDuel(known) });
  };

  return (
    <section className="card rewards">
      <h2 className="card-title">{STR.rewards.tab}</h2>
      <HkWallet hk={hk} today={today} />

      <div className="rw-card practice">
        <div className="rw-head">
          <h3>{STR.rewards.practiceTitle}</h3>
          <span className="rw-chip">{STR.rewards.practiceReward(HK.practicePerCorrect * mult)}</span>
        </div>
        <p className="muted">{STR.rewards.practiceDesc}</p>
        <div className="rw-count" role="radiogroup" aria-label={STR.rewards.practiceCount}>
          <span>{STR.rewards.practiceCount}</span>
          {HK.practiceCounts.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={count === n}
              className={`btn${count === n ? ' active' : ''}`}
              onClick={() => setCount(n)}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="rw-status">{STR.rewards.practiceLeft(status.played, status.limit)}</p>
        {status.limit != null && (
          <p className="muted rw-sub">{STR.rewards.practiceUnlockHint(status.newWords, HK.newWordsUnlock)}</p>
        )}
        {!status.canPlay && (
          <p className="rw-warn">{STR.rewards.practiceLocked(HK.newWordsUnlock - status.newWords)}</p>
        )}
        <button
          type="button"
          className="btn btn-primary rw-go"
          disabled={!status.canPlay || words.length < 4}
          onClick={startPractice}
        >
          {words.length < 4 ? STR.drill.needWords : STR.rewards.practiceStart(Math.min(count, words.length))}
        </button>
      </div>

      <div className="rw-card duel">
        <div className="rw-head">
          <h3>{STR.rewards.duelTitle}</h3>
          <span className="rw-chip gold">
            <HienKimIcon size={14} /> {STR.rewards.duelFee(HK.duelFee)}
          </span>
        </div>
        <p className="muted">{STR.rewards.duelDesc}</p>
        <p className="rw-status">{STR.rewards.duelPrize(Math.round(HK.duelReward * mult))}</p>
        {known.length < HK.duelMinWords && (
          <p className="rw-warn">{STR.rewards.duelNeed(known.length, HK.duelMinWords)}</p>
        )}
        {known.length >= HK.duelMinWords && hk.balance < HK.duelFee && <p className="rw-warn">{STR.hk.notEnough}</p>}
        <button
          type="button"
          className="btn rw-go rw-duel-go"
          disabled={known.length < HK.duelMinWords || hk.balance < HK.duelFee}
          onClick={() => setAsking(true)}
        >
          {STR.rewards.duelStart}
        </button>
      </div>

      <div className="sort-row">
        <span className="muted">
          {STR.rewards.wordsTitle} · {STR.drill.allWords(words.length)}
        </span>
        <button type="button" className={`btn${sort === 'date' ? ' active' : ''}`} onClick={() => setSort('date')}>
          {STR.toeic.sortByDate}
        </button>
        <button type="button" className={`btn${sort === 'alpha' ? ' active' : ''}`} onClick={() => setSort('alpha')}>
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
                <SpeakButton text={w.en} />
              </li>
            );
          })}
        </ul>
      )}

      {asking && <DuelConfirm onYes={startDuelGame} onNo={() => setAsking(false)} />}
      {game && (
        <DuelGame
          key={game.mode}
          mode={game.mode}
          questions={game.questions}
          onCorrect={(en) => onMastered([en])}
          // Thách đấu: sai câu nào thì từ đó mất dấu đã thuộc, phải ôn lại.
          onWrong={game.mode === 'duel' ? (en) => onForget([en]) : undefined}
          onFinish={({ correct, total }) => {
            if (game.mode === 'practice') {
              // Làm xong lượt nào cũng có phần thưởng cố định, cộng thêm thưởng đúng câu.
              const r = practiceReward(correct, total, mult) + HK.practiceDone;
              onHk((h) => recordPractice(h, today, r));
              return r;
            }
            const r = duelReward(correct, total, mult);
            onHk((h) => earn(h, today, r));
            return r;
          }}
          onClose={() => setGame(null)}
        />
      )}
    </section>
  );
}
