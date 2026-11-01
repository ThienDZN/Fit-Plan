import { useEffect, useMemo, useState } from 'react';
import { warmUpVoices } from '../core/speech';
import type { ToeicSkill, VocabWord } from '../core/types';
import { TOEIC_LIBRARY } from '../data/toeic';
import { STR } from '../strings';
import QuizPanel from './QuizPanel';
import SpeakerButton from './SpeakerButton';

interface Props {
  words: VocabWord[];
  onAdd: (word: VocabWord) => void;
  onDelete: (id: string) => void;
  /** Nạp các từ có sẵn vào danh sách của người dùng. */
  onSeed: (words: VocabWord[]) => void;
}

type SortMode = 'date' | 'alpha';
type Filter = 'all' | ToeicSkill;

export default function ToeicCard({ words, onAdd, onDelete, onSeed }: Props) {
  const [en, setEn] = useState('');
  const [vi, setVi] = useState('');
  const [ipa, setIpa] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [filter, setFilter] = useState<Filter>('all');
  const [quizOpen, setQuizOpen] = useState(false);

  // Nạp sẵn danh sách giọng đọc của máy.
  useEffect(() => {
    warmUpVoices();
  }, []);

  const sorted = useMemo(() => {
    const list = words.filter((w) => filter === 'all' || w.skill === filter);
    if (sortMode === 'alpha') list.sort((a, b) => a.en.localeCompare(b.en, 'vi'));
    else list.sort((a, b) => b.ts - a.ts);
    return list;
  }, [words, sortMode, filter]);

  const counts = useMemo(() => {
    let listening = 0;
    let reading = 0;
    for (const w of words) {
      if (w.skill === 'listening') listening++;
      else if (w.skill === 'reading') reading++;
    }
    return { listening, reading, all: words.length };
  }, [words]);

  const submit = () => {
    const e = en.trim();
    const v = vi.trim();
    if (!e || !v) return;
    onAdd({
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      en: e,
      vi: v,
      ipa: ipa.trim() || undefined,
      addedAt: new Date().toISOString().slice(0, 10),
      ts: Date.now(),
    });
    setEn('');
    setVi('');
    setIpa('');
  };

  /** Các từ trong thư viện mà danh sách hiện tại chưa có. */
  const missing = useMemo(() => {
    const have = new Set(words.map((w) => w.en.toLowerCase()));
    return TOEIC_LIBRARY.filter((e) => !have.has(e.en.toLowerCase()));
  }, [words]);

  const seedLibrary = () => {
    if (missing.length === 0) return;
    const now = Date.now();
    onSeed(
      missing.map((e, i): VocabWord => ({
        id: `lib-${e.skill}-${now.toString(36)}-${i}`,
        en: e.en,
        vi: e.vi,
        ipa: e.ipa,
        pos: e.pos,
        skill: e.skill,
        addedAt: new Date().toISOString().slice(0, 10),
        ts: now + i,
      })),
    );
  };


  return (
    <section className="card">
      <h2 className="card-title">{STR.toeic.title}</h2>
      <p className="muted">{STR.toeic.notifyNote}</p>

      {missing.length > 0 && (
        <button type="button" className="btn btn-seed" onClick={seedLibrary}>
          {STR.toeic.seedLibrary} ({missing.length})
        </button>
      )}

      <div className="skill-tabs" role="tablist" aria-label={STR.toeic.filter}>
        {(['all', 'listening', 'reading'] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            className={filter === f ? 'active' : ''}
            onClick={() => setFilter(f)}
          >
            {f === 'all'
              ? STR.toeic.filterAll
              : f === 'listening'
                ? STR.toeic.filterListening
                : STR.toeic.filterReading}
            <em>{counts[f]}</em>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="btn btn-primary toeic-practice"
        onClick={() => setQuizOpen(true)}
        disabled={sorted.length === 0}
      >
        {STR.toeic.practice}
      </button>

      {quizOpen && <QuizPanel words={sorted} onClose={() => setQuizOpen(false)} />}

      <div className="toeic-add">
        <label className="field">
          <span>{STR.toeic.en}</span>
          <input value={en} onChange={(e) => setEn(e.target.value)} placeholder="endure" />
        </label>
        <label className="field">
          <span>{STR.toeic.vi}</span>
          <input value={vi} onChange={(e) => setVi(e.target.value)} placeholder="chịu đựng" />
        </label>
        <label className="field">
          <span>{STR.toeic.ipa}</span>
          <input value={ipa} onChange={(e) => setIpa(e.target.value)} placeholder="/ɪnˈdjʊər/" />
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
      </div>

      {sorted.length === 0 ? (
        <p className="muted">{STR.toeic.empty}</p>
      ) : (
        <ul className="word-list">
          {sorted.map((w) => (
            <li key={w.id}>
              <div className="word-main">
                <span className="word-en">
                  <strong>{w.en}</strong>
                  <SpeakerButton text={w.en} size={17} />
                </span>
                {(w.ipa || w.pos || w.skill) && (
                  <span className="word-meta">
                    {w.ipa && <em className="word-ipa">{w.ipa}</em>}
                    {w.pos && <em className="word-pos">{w.pos}</em>}
                    {w.skill && (
                      <em className={`word-skill ${w.skill}`}>
                        {w.skill === 'listening'
                          ? STR.toeic.shortListening
                          : STR.toeic.shortReading}
                      </em>
                    )}
                  </span>
                )}
                <span className="word-vi">{w.vi}</span>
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
