import { useMemo, useState } from 'react';
import { todayKey } from '../core/dates';
import type { VocabWord } from '../core/types';
import { STR } from '../strings';

interface Props {
  words: VocabWord[];
  onAdd: (word: VocabWord) => void;
  onDelete: (id: string) => void;
}

type SortMode = 'date' | 'alpha';

export default function ToeicCard({ words, onAdd, onDelete }: Props) {
  const [en, setEn] = useState('');
  const [vi, setVi] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [reviewWord, setReviewWord] = useState<VocabWord | null>(null);

  const sorted = useMemo(() => {
    const list = [...words];
    if (sortMode === 'alpha') list.sort((a, b) => a.en.localeCompare(b.en, 'vi'));
    else list.sort((a, b) => b.ts - a.ts);
    return list;
  }, [words, sortMode]);

  const submit = () => {
    const e = en.trim();
    const v = vi.trim();
    if (!e || !v) return;
    onAdd({
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      en: e,
      vi: v,
      addedAt: todayKey(),
      ts: Date.now(),
    });
    setEn('');
    setVi('');
  };

  const reviewRandom = () => {
    if (words.length === 0) return;
    setReviewWord(words[Math.floor(Math.random() * words.length)]);
  };

  return (
    <section className="card">
      <h2 className="card-title">{STR.toeic.title}</h2>
      <p className="muted">{STR.toeic.notifyNote}</p>

      <div className="toeic-add">
        <label className="field">
          <span>{STR.toeic.en}</span>
          <input value={en} onChange={(e) => setEn(e.target.value)} placeholder="endure" />
        </label>
        <label className="field">
          <span>{STR.toeic.vi}</span>
          <input value={vi} onChange={(e) => setVi(e.target.value)} placeholder="chịu đựng" />
        </label>
        <button type="button" className="btn btn-primary" onClick={submit}>
          {STR.toeic.add}
        </button>
      </div>

      <div className="sort-row">
        <button
          type="button"
          className={`btn${sortMode === 'date' ? ' active' : ''}`}
          onClick={() => setSortMode('date')}
        >
          {STR.toeic.sortByDate}
        </button>
        <button
          type="button"
          className={`btn${sortMode === 'alpha' ? ' active' : ''}`}
          onClick={() => setSortMode('alpha')}
        >
          {STR.toeic.sortByAlpha}
        </button>
        <button type="button" className="btn" onClick={reviewRandom}>
          {STR.toeic.reviewNow}
        </button>
      </div>

      {reviewWord && (
        <div className="review-toast">
          <span className="muted">{STR.toeic.randomWord}</span>
          <strong>{reviewWord.en}</strong>
          <span>{reviewWord.vi}</span>
          <button type="button" className="btn btn-icon" onClick={() => setReviewWord(null)}>
            ×
          </button>
        </div>
      )}

      {sorted.length === 0 ? (
        <p className="muted">{STR.toeic.empty}</p>
      ) : (
        <ul className="word-list">
          {sorted.map((w) => (
            <li key={w.id}>
              <div className="word-main">
                <strong>{w.en}</strong>
                <span>{w.vi}</span>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                aria-label={`${STR.toeic.delete} ${w.en}`}
                onClick={() => onDelete(w.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
