import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ReadingVocab } from '../core/types';
import { useBackHandler } from '../hooks/useBackHandler';
import { openExternal } from '../native/device';
import { loadArticle, type Article } from '../native/hnFeed';
import { STR } from '../strings';
import SpeakButton from './SpeakButton';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Đọc bài The Hacker News ngay trong app (bản 4.5): tải trang, tách phần
 * thân bài và hiện dạng chữ. Từ vựng của level được tô sáng, chạm để xem
 * nghĩa và nghe phát âm. Không tải được thì cho mở trên web.
 */
export default function ArticleReader({
  url,
  title,
  vocab = [],
  onClose,
}: {
  url: string;
  title: string;
  vocab?: ReadingVocab[];
  onClose: () => void;
}) {
  const [article, setArticle] = useState<Article | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [term, setTerm] = useState<ReadingVocab | null>(null);
  useBackHandler(true, onClose);

  useEffect(() => {
    let alive = true;
    loadArticle(url)
      .then((a) => alive && setArticle(a))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [url, attempt]);

  // Bảng tra: dạng xuất hiện trong bài -> từ vựng.
  const { re, lookup } = useMemo(() => {
    const map = new Map<string, ReadingVocab>();
    for (const v of vocab) {
      for (const t of [v.en, v.form]) if (t) map.set(t.toLowerCase(), v);
    }
    const terms = [...map.keys()].sort((a, b) => b.length - a.length).map(escapeRe);
    return { re: terms.length ? new RegExp(`\\b(${terms.join('|')})\\b`, 'gi') : null, lookup: map };
  }, [vocab]);

  const render = (text: string) => {
    if (!re) return text;
    return text.split(re).map((part, i) => {
      const v = i % 2 === 1 ? lookup.get(part.toLowerCase()) : undefined;
      if (!v) return part;
      return (
        <button key={i} type="button" className={`ar-term${term === v ? ' on' : ''}`} onClick={() => setTerm(v)}>
          {part}
        </button>
      );
    });
  };

  return createPortal(
    <div className="article-reader" role="dialog" aria-modal="true" aria-label={title}>
      <div className="reading-top">
        <button type="button" className="reading-close" onClick={onClose} aria-label={STR.article.close}>
          ×
        </button>
        <span className="reading-top-title">{STR.article.title}</span>
        <button
          type="button"
          className="btn ar-web"
          onClick={() => {
            openExternal(url).catch(() => {});
          }}
        >
          {STR.article.openWeb} ↗
        </button>
      </div>
      <div className="ar-body">
        <h2 className="ar-title">{article?.title || title}</h2>
        {article && (
          <p className="reading-meta">
            thehackernews.com · {STR.article.words(article.words)}
            {vocab.length > 0 && <> · {STR.article.vocabHint}</>}
          </p>
        )}
        {!article && !failed && <p className="muted ar-loading">{STR.article.loading}</p>}
        {failed && (
          <div className="ar-failed">
            <p>{STR.article.failed}</p>
            <div className="reading-result-actions">
              <button type="button" className="btn btn-ghost" onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}>
                {STR.article.retry}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  openExternal(url).catch(() => {});
                }}
              >
                {STR.article.openWeb} ↗
              </button>
            </div>
          </div>
        )}
        {article?.image && <img className="ar-image" src={article.image} alt="" loading="lazy" />}
        {article?.paragraphs.map((p, i) =>
          p.tag === 'h' ? (
            <h3 key={i}>{render(p.text)}</h3>
          ) : p.tag === 'li' ? (
            <p key={i} className="ar-li">
              • {render(p.text)}
            </p>
          ) : (
            <p key={i}>{render(p.text)}</p>
          ),
        )}
      </div>
      {term && (
        <div className="ar-pop" role="status">
          <div>
            <strong>{term.en}</strong> <em>{term.ipa}</em> <i>{term.pos}</i>
            <span>{term.vi}</span>
          </div>
          <SpeakButton text={term.en} />
          <button type="button" className="btn btn-icon" onClick={() => setTerm(null)} aria-label={STR.article.close}>
            ×
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}
