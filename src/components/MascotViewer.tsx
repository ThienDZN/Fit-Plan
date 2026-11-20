import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MASCOT_STAGES } from '../core/mascot';
import { levelSteps } from './levelConfig';
import { useBackHandler } from '../hooks/useBackHandler';
import { sfx } from '../audio/sfx';
import { STR } from '../strings';
import { SkinContext } from './cosmetics';
import MascotForm from './MascotForm';

interface Props {
  /** Cấp đang đạt; dải dưới cùng cho xem mọi cấp Lv1 → Lv8. */
  stage: number;
  /** Skin cần xem (id trong shop); undefined = dáng gốc. */
  skin: string | undefined;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

/** Vài lớp mờ rất sát nhau: cạnh mỏng, dẹt như tấm hologram (không dày như mặt đồng hồ). */
const EDGE = 3;
const GAP = 1.2;

/**
 * Xem Nhãn Thần phóng to, kéo để xoay 360° như một tấm hologram trong
 * suốt: không có nền thân tối, cạnh mỏng vài lớp mờ, mặt sau soi gương mờ.
 * Vuốt qua lại để xoay; nhả tay thì xoay tiếp theo quán tính; để yên thì tự xoay chậm.
 * Chỉ dùng transform nên mượt cả trên máy yếu.
 */
export default function MascotViewer({ stage: reached, skin, title, subtitle, onClose }: Props) {
  const [stage, setStage] = useState(reached);
  useBackHandler(true, onClose);
  // Phóng to theo màn hình: ~82% bề ngang, tối đa 320px.
  const [SIZE] = useState(() => Math.round(Math.min(320, window.innerWidth * 0.82)));
  const objRef = useRef<HTMLDivElement>(null);
  // Mở ra là nhìn thẳng mặt trước.
  const st = useRef({ ry: 0, rx: -8, vy: 0, vx: 0, down: false, px: 0, py: 0, lastT: 0, idleSince: 0 });

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Vòng vẽ: quán tính khi vừa thả tay, tự xoay khi để yên.
  /**
   * Đứng yên (mặc định): không tự xoay; vuốt tay vẫn xoay 360° và trôi theo
   * quán tính rồi dừng. Bật "Tự xoay" thì để yên một lúc sẽ tự quay chậm.
   */
  const [still, setStill] = useState(true);
  const stillRef = useRef(true);
  /** Góc đích khi vừa bật Đứng yên (mặt trước gần nhất); vuốt tay thì bỏ đích. */
  const holdTarget = useRef<number | null>(null);
  useEffect(() => {
    stillRef.current = still;
    if (still) {
      const s = st.current;
      s.vy = 0;
      s.vx = 0;
      holdTarget.current = Math.round(s.ry / 360) * 360;
    }
  }, [still]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      const s = st.current;
      if (!s.down && stillRef.current && holdTarget.current != null) {
        // Vừa bật Đứng yên: quay êm về mặt trước gần nhất.
        s.ry += (holdTarget.current - s.ry) * 0.12 * (dt / 16);
        s.rx += (-8 - s.rx) * 0.12 * (dt / 16);
      } else if (!s.down) {
        s.ry += s.vy * dt;
        s.rx += s.vx * dt;
        s.vy *= Math.pow(0.94, dt / 16);
        s.vx *= Math.pow(0.9, dt / 16);
        if (Math.abs(s.vy) < 0.001) s.vy = 0;
        if (Math.abs(s.vx) < 0.001) s.vx = 0;
        // Nghiêng dọc từ từ trở về gần ngang để dễ nhìn.
        s.rx += (-8 - s.rx) * 0.04 * (dt / 16);
        // Chế độ Tự xoay: để yên một lúc thì tự xoay chậm.
        if (!stillRef.current && Math.abs(s.vy) < 0.02 && now - s.idleSince > 1200) s.ry += 0.025 * dt;
      }
      const obj = objRef.current;
      if (obj) {
        obj.style.transform = `rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg)`;
        // Lớp cạnh chỉ hiện khi nghiêng sang bên: nhìn thẳng thì mặt trước nét, không bóng chồng.
        const side = Math.abs(Math.sin((s.ry * Math.PI) / 180));
        obj.style.setProperty('--edge', (0.22 * side).toFixed(3));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onDown = (e: React.PointerEvent) => {
    const s = st.current;
    s.down = true;
    s.px = e.clientX;
    s.py = e.clientY;
    s.lastT = performance.now();
    s.vy = 0;
    s.vx = 0;
    holdTarget.current = null;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = st.current;
    if (!s.down) return;
    const now = performance.now();
    const dx = e.clientX - s.px;
    const dy = e.clientY - s.py;
    const dt = Math.max(1, now - s.lastT);
    s.ry += dx * 0.6;
    s.rx = Math.max(-60, Math.min(60, s.rx - dy * 0.4));
    s.vy = s.vy * 0.6 + ((dx * 0.6) / dt) * 0.4;
    s.vx = s.vx * 0.6 + ((-dy * 0.4) / dt) * 0.4;
    s.px = e.clientX;
    s.py = e.clientY;
    s.lastT = now;
  };
  // Dải cấp: kéo/vuốt ngang để lướt; kéo xong không tính là bấm chọn cấp.
  const strip = useRef({ down: false, x: 0, left: 0, moved: false });
  const stripRef = useRef<HTMLDivElement>(null);
  const onStripDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !stripRef.current) return;
    strip.current = { down: true, x: e.clientX, left: stripRef.current.scrollLeft, moved: false };
  };
  const onStripMove = (e: React.PointerEvent) => {
    const g = strip.current;
    if (!g.down || !stripRef.current) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > 5) g.moved = true;
    stripRef.current.scrollLeft = g.left - dx;
  };
  const onStripUp = () => {
    strip.current.down = false;
  };

  const onUp = () => {
    const s = st.current;
    s.down = false;
    s.idleSince = performance.now();
  };


  return createPortal(
    <div
      className="mviewer"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header className="mviewer-head">
        <div>
          <strong>{title}</strong>
          <span className="mviewer-lvname">
            Lv{stage + 1} · {MASCOT_STAGES[stage]?.name}
          </span>
          {subtitle && <span>{subtitle}</span>}
        </div>
        <button
          type="button"
          className={`mviewer-still${still ? ' on' : ''}`}
          onClick={() => {
            sfx('tap');
            setStill((v) => !v);
          }}
          aria-pressed={still}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {still ? <path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" /> : <path d="M9 6v12M15 6v12" />}
          </svg>
          {still ? STR.viewer.rotate : STR.viewer.hold}
        </button>
        <button type="button" className="reading-close" onClick={onClose} aria-label={STR.viewer.close}>
          ×
        </button>
      </header>

      <div
        className="mviewer-stage"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <div className="mviewer-floor" aria-hidden="true" />
        <SkinContext.Provider value={skin}>
          <div className="mviewer-obj" ref={objRef} style={{ width: SIZE, height: SIZE }}>
            {Array.from({ length: EDGE }, (_, i) => (
              <div
                key={i}
                className="mviewer-layer edge"
                style={{ transform: `translateZ(${-(i + 1) * GAP}px)` }}
                aria-hidden="true"
              >
                <MascotForm stage={stage} size={SIZE} still hollow bare />
              </div>
            ))}
            <div className="mviewer-layer back" style={{ transform: `rotateY(180deg) translateZ(${(EDGE + 1) * GAP}px)` }} aria-hidden="true">
              <MascotForm stage={stage} size={SIZE} still hollow bare />
            </div>
            <div className="mviewer-layer front" style={{ transform: 'translateZ(0.5px)' }}>
              <MascotForm stage={stage} size={SIZE} hollow />
            </div>
          </div>
        </SkinContext.Provider>
      </div>

      {/* Dải cấp tiến hóa: bấm để xem trước các cấp sau mà lấy động lực. */}
      <SkinContext.Provider value={skin}>
        <div
          className="mviewer-levels"
          role="tablist"
          aria-label={STR.viewer.levels}
          ref={stripRef}
          onPointerDown={onStripDown}
          onPointerMove={onStripMove}
          onPointerUp={onStripUp}
          onPointerLeave={onStripUp}
          onClickCapture={(e) => {
            if (strip.current.moved) {
              e.stopPropagation();
              strip.current.moved = false;
            }
          }}
        >
          {MASCOT_STAGES.map((st, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === stage}
              className={`mviewer-lv${i === stage ? ' on' : ''}${i > reached ? ' future' : ''}`}
              onClick={() => {
                sfx('tap');
                setStage(i);
              }}
            >
              <MascotForm stage={i} size={44} still />
              <b>Lv{i + 1}</b>
              <span>{i === reached ? STR.viewer.reached : i > reached ? STR.viewer.notYet : STR.viewer.passed}</span>
              <em>{st.name.replace(/^Nhãn Thần\s*/, '')}</em>
            </button>
          ))}
        </div>
      </SkinContext.Provider>

      {/* Cấp đang xem mở thêm gì. */}
      <section className="mviewer-perk" aria-live="polite">
        <header>
          <b>
            Lv{stage + 1} · {MASCOT_STAGES[stage]?.name}
          </b>
          <span className={stage > reached ? 'future' : ''}>{STR.viewer.need(MASCOT_STAGES[stage]?.cost ?? 0)}</span>
        </header>
        <ul>
          <li>
            <em>{STR.viewer.perkEffect}</em>{' '}
            {stage === 0 ? STR.viewer.perks[0].effect : levelSteps(skin)[stage - 1]?.label}
          </li>
          <li>
            <em>{STR.viewer.perkBubble}</em> {STR.viewer.perks[stage]?.bubble}
          </li>
          <li>
            <em>{STR.viewer.perkSkill}</em> {STR.evolve.skills[MASCOT_STAGES[stage]?.skill ?? 'roast']}
          </li>
        </ul>
      </section>
    </div>,
    document.body,
  );
}
