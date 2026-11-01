import { useMemo, useState } from 'react';
import { bodyShapeOf, partPath } from '../core/bodyShape';
import type { BodyCheck } from '../core/types';
import { STR } from '../strings';

interface Props {
  /** Toàn bộ bản ghi InBody, khóa 'YYYY-MM'. */
  checks: Record<string, BodyCheck>;
  /** Chiều cao dự phòng khi bản ghi không có. */
  heightCm?: number;
}

const W = 100;
const H = 150;

/** Thứ tự bản ghi theo thời gian, cũ -> mới. */
function sorted(checks: Record<string, BodyCheck>): { key: string; check: BodyCheck }[] {
  return Object.entries(checks)
    .filter(([, c]) => c && c.kg > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, check]) => ({ key, check }));
}

/** 'YYYY-MM' -> 'T10/2026' */
function monthLabel(key: string): string {
  const [y, m] = key.split('-');
  return `T${Number(m)}/${y}`;
}

/**
 * Mô phỏng dáng người theo từng giai đoạn.
 *
 * Trượt qua lại giữa các tháng đã có bản ghi InBody để thấy dáng đổi
 * thế nào theo % mỡ và % cơ.
 */
export default function BodyShapeCard({ checks, heightCm }: Props) {
  const list = useMemo(() => sorted(checks), [checks]);
  const [at, setAt] = useState(() => Math.max(0, list.length - 1));

  if (list.length === 0) {
    return (
      <section className="starbox bodybox">
        <div className="starbox-head">
          <span className="starbox-title" style={{ color: 'var(--c-cyan)' }}>
            {STR.shape.title}
          </span>
        </div>
        <p className="starbox-empty">{STR.shape.empty}</p>
      </section>
    );
  }

  const idx = Math.min(at, list.length - 1);
  const current = list[idx];
  const shape = bodyShapeOf(current.check, heightCm);
  const paths = shape.parts.map((part) => ({ name: part.name, d: partPath(part, W, H) }));

  // So với bản ghi trước để hiện mũi tên thay đổi
  const prev = idx > 0 ? bodyShapeOf(list[idx - 1].check, heightCm) : null;

  return (
    <section className="starbox bodybox">
      <div className="starbox-head">
        <span className="starbox-title" style={{ color: 'var(--c-cyan)' }}>
          {STR.shape.title}
        </span>
        <span className="starbox-scale">{monthLabel(current.key)}</span>
      </div>

      <div className="bodyshape-wrap">
        <svg
          className="bodyshape"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`${STR.shape.title} ${monthLabel(current.key)}`}
        >
          <defs>
            <linearGradient id="bskin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.55" />
              <stop offset="55%" stopColor="#ff8a2b" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#38e8ff" stopOpacity="0.35" />
            </linearGradient>
            <clipPath id="bclip">
              {paths.map((p) => (
                <path key={p.name} d={p.d} />
              ))}
            </clipPath>
          </defs>

          {/* ba mảnh rời: thân, chân trái, chân phải */}
          <g fill="url(#bskin)" stroke="#a78bfa" strokeWidth="0.75" strokeOpacity="0.9">
            {paths.map((p) => (
              <path key={p.name} d={p.d} />
            ))}
          </g>

          {/* vạch chia mỡ/cơ: vẽ đè trong bóng để thấy khối */}
          <g clipPath="url(#bclip)" opacity="0.28">
            {Array.from({ length: 12 }, (_, i) => (
              <line
                key={i}
                x1="0"
                x2={W}
                y1={(H / 13) * (i + 1)}
                y2={(H / 13) * (i + 1)}
                stroke="#0b0618"
                strokeWidth="0.8"
              />
            ))}
          </g>
        </svg>

        <dl className="bodyshape-stats">
          <div>
            <dt>{STR.shape.weight}</dt>
            <dd>
              {shape.kg} <em>kg</em>
              {prev && prev.kg > 0 && <Delta from={prev.kg} to={shape.kg} unit="kg" />}
            </dd>
          </div>
          <div>
            <dt>{STR.shape.fat}</dt>
            <dd>
              {shape.fatPct > 0 ? (
                <>
                  {shape.fatPct} <em>%</em>
                  {prev && prev.fatPct > 0 && (
                    <Delta from={prev.fatPct} to={shape.fatPct} unit="%" />
                  )}
                </>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt>{STR.shape.muscle}</dt>
            <dd>
              {shape.musclePct > 0 ? (
                <>
                  {shape.musclePct} <em>%</em>
                  {prev && prev.musclePct > 0 && (
                    <Delta from={prev.musclePct} to={shape.musclePct} unit="%" />
                  )}
                </>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt>{STR.shape.smm}</dt>
            <dd>{shape.smm > 0 ? <>{shape.smm} <em>kg</em></> : '—'}</dd>
          </div>
          <div>
            <dt>BMI</dt>
            <dd>{shape.bmi > 0 ? shape.bmi : '—'}</dd>
          </div>
        </dl>
      </div>

      <p className="bodyshape-note">{shape.note}</p>

      {/* Chọn giai đoạn */}
      {list.length > 1 && (
        <>
          <input
            className="bodyshape-range"
            type="range"
            min={0}
            max={list.length - 1}
            step={1}
            value={idx}
            onChange={(e) => setAt(Number(e.target.value))}
            aria-label={STR.shape.pick}
          />
          <div className="bodyshape-marks" aria-hidden="true">
            {list.map((item, i) => (
              <span key={item.key} className={i === idx ? 'on' : ''}>
                {monthLabel(item.key)}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/** Mũi tên thay đổi so với giai đoạn trước. */
function Delta({ from, to, unit }: { from: number; to: number; unit: string }) {
  const d = Math.round((to - from) * 10) / 10;
  if (d === 0) return null;
  const down = d < 0;
  return (
    <span className={`bs-delta ${down ? 'down' : 'up'}`} title={`so với kỳ trước: ${d}${unit}`}>
      {down ? '↓' : '↑'}
      {Math.abs(d)}
    </span>
  );
}
