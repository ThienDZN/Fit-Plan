import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { rankUpSound, type RankMaterial } from '../audio/sfx';
import { RANKS } from '../core/rank';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import RankBadge from './RankBadge';
import { RANK_PALETTES } from './rankPalette';

interface Props {
  name: string;
  rank: number;
  onClose: () => void;
}

/** Chất liệu của từng rank quyết định cách huy hiệu được lắp ráp. */
const MATERIAL: RankMaterial[] = ['metal', 'metal', 'metal', 'metal', 'crystal', 'arcane', 'fire', 'legend'];

/** Số mảnh ghép và nhịp khớp (giây). */
const PIECES = 8;
const SNAP0 = 0.4;
const STEP = 0.13;
/** Thời điểm mảnh cuối khớp xong → huy hiệu "khoá" lại. */
const LOCK = SNAP0 + (PIECES - 1) * STEP + 0.2;
const SPARKS_PER_SNAP = 6;

interface Fx {
  pieces: CSSProperties[];
  sparks: CSSProperties[];
  embers: CSSProperties[];
}

/** Toạ độ ngẫu nhiên của mảnh ghép và hạt, tạo một lần khi mở màn. */
function makeFx(): Fx {
  const pieces = Array.from({ length: PIECES }, (_, i) => {
    const a0 = (i / PIECES) * 360;
    const a1 = ((i + 1) / PIECES) * 360;
    const p = (deg: number) => {
      const r = (deg * Math.PI) / 180;
      return `${50 + Math.cos(r) * 75}% ${50 + Math.sin(r) * 75}%`;
    };
    const mid = (((a0 + a1) / 2) * Math.PI) / 180;
    const d = 230 + Math.random() * 90;
    const snap = SNAP0 + i * STEP;
    return {
      clipPath: `polygon(50% 50%, ${p(a0)}, ${p((a0 + a1) / 2)}, ${p(a1)})`,
      '--fx': `${Math.cos(mid) * d}px`,
      '--fy': `${Math.sin(mid) * d}px`,
      '--fr': `${Math.round(Math.random() * 360 - 180)}deg`,
      animationDelay: `${snap - 0.42}s, ${LOCK + 0.05}s`,
    } as CSSProperties;
  });
  // Mỗi lần một mảnh khớp: vài tia bắn ra từ mép mảnh đó.
  const sparks: CSSProperties[] = [];
  for (let i = 0; i < PIECES; i++) {
    const mid = ((i + 0.5) / PIECES) * Math.PI * 2;
    for (let k = 0; k < SPARKS_PER_SNAP; k++) {
      const a = mid + (Math.random() - 0.5) * 1.4;
      const d = 50 + Math.random() * 70;
      sparks.push({
        left: `${Math.cos(mid) * 34}px`,
        top: `${Math.sin(mid) * 34}px`,
        '--dx': `${Math.cos(a) * d}px`,
        '--dy': `${Math.sin(a) * d}px`,
        '--rot': `${(a * 180) / Math.PI}deg`,
        animationDelay: `${SNAP0 + i * STEP}s`,
      } as CSSProperties);
    }
  }
  const embers = Array.from({ length: 10 }, () => ({
    left: `${Math.random() * 100}%`,
    '--drift': `${Math.random() * 60 - 30}px`,
    animationDelay: `${LOCK + Math.random() * 2.5}s`,
    animationDuration: `${2.8 + Math.random() * 2}s`,
  })) as CSSProperties[];
  return { pieces, sparks, embers };
}

/**
 * Màn lên rank: huy hiệu rank mới được lắp ráp từ 8 mảnh theo chất liệu
 * của rank (rèn kim loại, kết tinh, ma pháp, lửa, huyền thoại), khớp xong
 * thì khoá lại bằng chớp sáng và sóng xung kích rồi hiện tên rank.
 * Chỉ dùng transform/opacity cho chuyển động để máy yếu vẫn mượt.
 * Chạm để đóng; tự đóng sau 6,5 giây.
 */
export default function RankUpOverlay({ name, rank, onClose }: Props) {
  useBackHandler(true, onClose);
  const pal = RANK_PALETTES[rank] ?? RANK_PALETTES[0];
  const mat = MATERIAL[rank] ?? 'metal';
  const prevName = rank > 0 ? RANKS[rank - 1]?.name : null;
  const [fx] = useState(makeFx);

  useEffect(() => {
    rankUpSound(mat, PIECES, SNAP0, STEP, LOCK);
    try {
      const tick = Array.from({ length: PIECES }, () => [12, Math.round(STEP * 1000) - 12]).flat();
      navigator.vibrate?.([Math.round(SNAP0 * 1000), ...tick, 60, 220]);
    } catch {
      // Máy không hỗ trợ rung.
    }
    const t = window.setTimeout(onClose, 6500);
    return () => window.clearTimeout(t);
  }, [onClose, mat]);

  const style = {
    '--rk-main': pal.main,
    '--rk-glow': pal.glow,
    '--rk-light': pal.light,
    '--rk-core': pal.core,
    '--rk-lock': `${LOCK}s`,
  } as CSSProperties;

  return createPortal(
    <div className={`rankup rankup-epic mat-${mat}`} role="dialog" aria-modal="true" style={style} onClick={onClose}>
      <div className="rk-rays" aria-hidden="true" />
      <div className="rk-vignette" aria-hidden="true" />
      {mat === 'metal' && <div className="rk-forge" aria-hidden="true" />}
      {mat === 'fire' && (
        <div className="rk-fire" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}
      {(mat === 'fire' || mat === 'legend' || mat === 'metal') && (
        <div className="rk-embers" aria-hidden="true">
          {fx.embers.map((s, i) => (
            <span key={i} style={s} />
          ))}
        </div>
      )}
      {mat === 'legend' && (
        <svg className="rk-bolts" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points="18,0 26,22 20,24 31,48 25,50 38,78" />
          <polyline points="82,0 74,18 80,21 68,44 75,47 61,72" />
        </svg>
      )}
      <div className="rk-flash" aria-hidden="true" />

      <div className="rk-stage">
        <div className="rk-banner" data-text="RANK UP" aria-hidden="true">
          RANK UP
        </div>
        <div className="rk-emblem">
          <div className="rk-glow" aria-hidden="true" />
          {mat === 'arcane' && (
            <svg className="rk-runes" viewBox="0 0 200 200" aria-hidden="true">
              <circle cx="100" cy="100" r="92" />
              <circle cx="100" cy="100" r="78" className="inner" />
              <polygon points="100,14 175,143 25,143" />
              <polygon points="100,186 25,57 175,57" />
            </svg>
          )}
          <svg className="rk-hex" viewBox="0 0 200 200" aria-hidden="true">
            <polygon points="100,6 181,53 181,147 100,194 19,147 19,53" />
          </svg>
          <div className="rk-wave" aria-hidden="true" />
          <div className="rk-assembly" aria-hidden="true">
            {fx.pieces.map((s, i) => (
              <div key={i} className="rk-piece" style={s}>
                <RankBadge rank={rank} size={136} className="rank-still" />
              </div>
            ))}
            <div className="rk-whole">
              <RankBadge rank={rank} size={136} />
            </div>
            <div className="rk-sparks">
              {fx.sparks.map((s, i) => (
                <span key={i} style={s} />
              ))}
            </div>
          </div>
        </div>
        <div className="rk-congrats">{STR.rank.congrats}</div>
        <div className="rk-name" aria-label={name}>
          {Array.from(name).map((c, i) => (
            <span key={i} style={{ animationDelay: `${LOCK + 0.35 + i * 0.06}s` }} aria-hidden="true">
              {c === ' ' ? ' ' : c}
            </span>
          ))}
        </div>
        <div className="rk-sub">
          <span className="rk-mat">{STR.rank.material[mat]}</span>
          {prevName ? (
            <span>
              <s>{prevName}</s> <b aria-hidden="true">→</b> <strong>{name}</strong>
            </span>
          ) : (
            <span>{STR.rank.rankUp}</span>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
