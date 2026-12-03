import { useContext, useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { evolveSound } from '../audio/sfx';
import { MASCOT_STAGES } from '../core/mascot';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import { SkinContext } from './cosmetics';
import { OCEAN_SKIN } from './levelConfig';
import MascotForm from './MascotForm';
import { SKIN_PALETTES } from './skins';

/** Mốc thời gian (giây). */
const CHARGE_END = 1.3;
const PIECES = 8;
const SNAP0 = 1.45;
const STEP = 0.11;
const LOCK = SNAP0 + (PIECES - 1) * STEP + 0.18;
const SIZE = 190;

interface Fx {
  streaks: CSSProperties[];
  pieces: CSSProperties[];
  sparks: CSSProperties[];
  dust: CSSProperties[];
  /** Bong bóng nổi lên toàn màn (chỉ dùng cho skin Đại Dương). */
  bubbles: CSSProperties[];
}

function makeFx(): Fx {
  const streaks = Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2 + Math.random() * 0.3;
    const d = 170 + Math.random() * 120;
    return {
      '--sx': `${Math.cos(a) * d}px`,
      '--sy': `${Math.sin(a) * d}px`,
      '--rot': `${(a * 180) / Math.PI + 90}deg`,
      animationDelay: `${Math.random() * 0.55}s`,
    } as CSSProperties;
  });
  const pieces = Array.from({ length: PIECES }, (_, i) => {
    const a0 = (i / PIECES) * 360;
    const a1 = ((i + 1) / PIECES) * 360;
    const p = (deg: number) => {
      const r = (deg * Math.PI) / 180;
      return `${50 + Math.cos(r) * 75}% ${50 + Math.sin(r) * 75}%`;
    };
    const mid = (((a0 + a1) / 2) * Math.PI) / 180;
    const d = 220 + Math.random() * 80;
    return {
      clipPath: `polygon(50% 50%, ${p(a0)}, ${p((a0 + a1) / 2)}, ${p(a1)})`,
      '--fx': `${Math.cos(mid) * d}px`,
      '--fy': `${Math.sin(mid) * d}px`,
      '--fr': `${Math.round(Math.random() * 240 - 120)}deg`,
      animationDelay: `${SNAP0 + i * STEP - 0.38}s, ${LOCK + 0.04}s`,
    } as CSSProperties;
  });
  const sparks: CSSProperties[] = [];
  for (let i = 0; i < PIECES; i++) {
    const mid = ((i + 0.5) / PIECES) * Math.PI * 2;
    for (let k = 0; k < 4; k++) {
      const a = mid + (Math.random() - 0.5) * 1.2;
      const d = 40 + Math.random() * 60;
      sparks.push({
        left: `${Math.cos(mid) * 46}px`,
        top: `${Math.sin(mid) * 46}px`,
        '--dx': `${Math.cos(a) * d}px`,
        '--dy': `${Math.sin(a) * d}px`,
        '--rot': `${(a * 180) / Math.PI}deg`,
        animationDelay: `${SNAP0 + i * STEP}s`,
      } as CSSProperties);
    }
  }
  // Bụi năng lượng sau bùng nổ: trôi chậm ra ngoài rồi tan (không văng kiểu hoạt hình).
  const dust = Array.from({ length: 26 }, () => {
    const a = Math.random() * Math.PI * 2;
    const d = 110 + Math.random() * 170;
    return {
      '--dx': `${Math.cos(a) * d}px`,
      '--dy': `${Math.sin(a) * d}px`,
      '--s': `${0.5 + Math.random() * 1.1}`,
      animationDelay: `${LOCK + Math.random() * 0.25}s`,
      animationDuration: `${1.6 + Math.random() * 1.4}s`,
    } as CSSProperties;
  });
  const bubbles = Array.from({ length: 18 }, () => {
    const size = 6 + Math.random() * 18;
    return {
      left: `${3 + Math.random() * 94}%`,
      width: `${size.toFixed(1)}px`,
      height: `${size.toFixed(1)}px`,
      animationDuration: `${5 + Math.random() * 5}s`,
      animationDelay: `${(Math.random() * 5).toFixed(2)}s`,
      '--drift': `${(Math.random() * 40 - 20).toFixed(0)}px`,
    } as CSSProperties;
  });
  return { streaks, pieces, sparks, dust, bubbles };
}

/**
 * Màn tiến hóa ba pha:
 *  1. Tụ lực (0–1,3s): dạng cũ rung, sáng dần; năng lượng hút về tâm thành
 *     hai đợt, vòng năng lượng co lại, tia điện chập chờn quanh thân.
 *  2. Lắp ráp: dạng cũ tan thành ánh sáng, 8 mảnh của dạng mới bay vào khớp.
 *  3. Bùng nổ năng lượng: lõi sáng loé, sóng xung kích, tia sáng toả và bụi
 *     năng lượng trôi chậm — kiểu ánh sáng thật, không phải nổ hoạt hình.
 * Chỉ animate transform/opacity để mượt trên máy yếu.
 */
export default function EvolveOverlay({ stage, onClose }: { stage: number; onClose: () => void }) {
  useBackHandler(true, onClose);
  const info = MASCOT_STAGES[stage];
  const skin = useContext(SkinContext);
  const sk = skin ? SKIN_PALETTES[skin] : undefined;
  const ocean = skin === OCEAN_SKIN;
  const [fx] = useState(makeFx);
  const [canClose, setCanClose] = useState(false);

  useEffect(() => {
    evolveSound(CHARGE_END, PIECES, SNAP0, STEP, LOCK);
    try {
      const tick = Array.from({ length: PIECES }, () => [10, Math.round(STEP * 1000) - 10]).flat();
      navigator.vibrate?.([30, 120, 30, 100, 40, 80, 50, 60, 60, 40, 80, Math.round((SNAP0 - CHARGE_END) * 1000), ...tick, 80, 400]);
    } catch {
      // Máy không hỗ trợ rung.
    }
    const t = window.setTimeout(() => setCanClose(true), (LOCK + 0.8) * 1000);
    return () => window.clearTimeout(t);
  }, []);

  const style = {
    '--ev-main': sk?.accent ?? '#7cf7ff',
    '--ev-glow': sk?.aura ?? '#3fa5b4',
    '--ev-light': sk?.lid[1] ?? '#e8fbff',
    '--ev-charge': `${CHARGE_END}s`,
    '--ev-lock': `${LOCK}s`,
  } as CSSProperties;

  return createPortal(
    <div className={`evo2${ocean ? ' evo-ocean' : ''}`} role="dialog" aria-modal="true" aria-label={STR.evolve.evolved} style={style}>
      <div className="evo2-rays" aria-hidden="true" />
      <div className="evo2-vignette" aria-hidden="true" />

      {ocean && (
        <div className="evo-ocean-fx" aria-hidden="true">
          <div className="evo-sunrays" />
          <div className="evo-caustics" />
          {fx.bubbles.map((b, i) => (
            <span key={i} className="evo-bub" style={b} />
          ))}
          <img className="evo-jelly" src={`${import.meta.env.BASE_URL}sua-cong-nghe.svg`} alt="" draggable={false} />
        </div>
      )}

      <div className="evo2-stage">
        {ocean ? (
          /* Khung kính hiện đại: viền chuyển màu xoay, góc HUD, tiêu đề nhỏ, thẻ cấp độ và kỹ năng. */
          <div className="evo-panel">
            <i className="evo-corner tl" aria-hidden="true" />
            <i className="evo-corner tr" aria-hidden="true" />
            <i className="evo-corner bl" aria-hidden="true" />
            <i className="evo-corner br" aria-hidden="true" />
            <div className="evo-head" aria-hidden="true">
              <span>{STR.evolve.title}</span>
              <span className="evo-live">● {STR.evolve.ocean}</span>
            </div>
          <div className="evo2-center" aria-hidden="true">
            {/* Pha 1: tụ lực */}
            <div className="evo2-ring r1" />
            <div className="evo2-ring r2" />
            <div className="evo2-ring r3" />
            <div className="evo2-streaks">
              {fx.streaks.map((s, i) => (
                <span key={i} style={s} />
              ))}
            </div>
            <svg className="evo2-arcs" viewBox="-110 -110 220 220">
              <polyline points="-70,-30 -52,-38 -58,-18 -38,-26 -44,-6" />
              <polyline points="66,24 50,34 56,14 36,22 42,2" />
              <polyline points="-20,72 -8,52 -26,56 -12,36" />
              <polyline points="18,-74 6,-54 24,-58 10,-38" />
            </svg>
            <div className="evo2-old">
              <MascotForm stage={Math.max(0, stage - 1)} size={SIZE} still hollow />
            </div>

            {/* Pha 2: lắp ráp */}
            <div className="evo2-assembly">
              {fx.pieces.map((s, i) => (
                <div key={i} className="evo2-piece" style={s}>
                  <MascotForm stage={stage} size={SIZE} still hollow />
                </div>
              ))}
              <div className="evo2-sparks">
                {fx.sparks.map((s, i) => (
                  <span key={i} style={s} />
                ))}
              </div>
            </div>

            {/* Pha 3: bùng nổ năng lượng */}
            <div className="evo2-core" />
            <div className="evo2-shock s1" />
            <div className="evo2-shock s2" />
            <div className="evo2-dust">
              {fx.dust.map((s, i) => (
                <span key={i} style={s} />
              ))}
            </div>
            <div className="evo2-new">
              <MascotForm stage={stage} size={SIZE} hollow />
            </div>
          </div>
            <div className="evo2-card">
              <span className="evo-kicker">{STR.evolve.evolved}</span>
              <div className="evo-lv">
                <small>{STR.evolve.lv}</small>
                <b>{stage + 1}</b>
              </div>
              <h2 className="evo-name">{info.name}</h2>
              <div className="evo-pips" aria-hidden="true">
                {MASCOT_STAGES.map((_, i) => (
                  <i key={i} className={i < stage ? 'on' : i === stage ? 'on cur' : ''} />
                ))}
              </div>
              <p className="evo-skill">
                <b>{STR.evolve.newSkill}</b>
                {STR.evolve.skills[info.skill]}
              </p>
              <button type="button" className="evo-ok" onClick={onClose} disabled={!canClose}>
                {STR.evolve.ok}
              </button>
            </div>
          </div>
        ) : (
          <>
        <div className="evo2-center" aria-hidden="true">
          {/* Pha 1: tụ lực */}
          <div className="evo2-ring r1" />
          <div className="evo2-ring r2" />
          <div className="evo2-ring r3" />
          <div className="evo2-streaks">
            {fx.streaks.map((s, i) => (
              <span key={i} style={s} />
            ))}
          </div>
          <svg className="evo2-arcs" viewBox="-110 -110 220 220">
            <polyline points="-70,-30 -52,-38 -58,-18 -38,-26 -44,-6" />
            <polyline points="66,24 50,34 56,14 36,22 42,2" />
            <polyline points="-20,72 -8,52 -26,56 -12,36" />
            <polyline points="18,-74 6,-54 24,-58 10,-38" />
          </svg>
          <div className="evo2-old">
            <MascotForm stage={Math.max(0, stage - 1)} size={SIZE} still hollow />
          </div>

          {/* Pha 2: lắp ráp */}
          <div className="evo2-assembly">
            {fx.pieces.map((s, i) => (
              <div key={i} className="evo2-piece" style={s}>
                <MascotForm stage={stage} size={SIZE} still hollow />
              </div>
            ))}
            <div className="evo2-sparks">
              {fx.sparks.map((s, i) => (
                <span key={i} style={s} />
              ))}
            </div>
          </div>

          {/* Pha 3: bùng nổ năng lượng */}
          <div className="evo2-core" />
          <div className="evo2-shock s1" />
          <div className="evo2-shock s2" />
          <div className="evo2-dust">
            {fx.dust.map((s, i) => (
              <span key={i} style={s} />
            ))}
          </div>
          <div className="evo2-new">
            <MascotForm stage={stage} size={SIZE} hollow />
          </div>
        </div>
        <div className="evo2-text">
          <strong className="evolve-title">{STR.evolve.evolved}</strong>
          <span className="evolve-name">{STR.evolve.becomes(info.name)}</span>
          <p className="evolve-skill">
            <b>{STR.evolve.newSkill}</b> {STR.evolve.skills[info.skill]}
          </p>
          <button type="button" className="btn btn-primary evo2-ok" onClick={onClose} disabled={!canClose}>
            {STR.evolve.ok}
          </button>
        </div>
          </>
        )}
      </div>
      <div className="evo2-flash" aria-hidden="true" />
    </div>,
    document.body,
  );
}
