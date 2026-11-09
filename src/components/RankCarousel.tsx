import { useCallback, useEffect, useRef, useState } from 'react';
import { RANKS, rankFor } from '../core/rank';
import RankBadge from './RankBadge';
import { RANK_PALETTES } from './rankPalette';

interface Props {
  currentRank: number;
  totalKcal: number;
}

const STRIDE = 116; // ITEM_WIDTH 100 + GAP 16 (khớp CSS .rank-item / .rank-strip)

const clamp = (n: number) => Math.max(0, Math.min(RANKS.length - 1, n));

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Tiếng "tick" ngắn kiểu quay hộp, chỉ khi người dùng cho phép. */
function tick(pitch = 660) {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = pitch;
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
    window.setTimeout(() => void ctx.close(), 200);
  } catch {
    /* âm thanh là tuỳ chọn, bỏ qua nếu trình duyệt chặn */
  }
}

/** Rung nhẹ khi một rank vào giữa — phản hồi kiểu quay hộp trên điện thoại. */
function buzz(ms = 8) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* thiết bị không hỗ trợ rung thì bỏ qua */
  }
}

export default function RankCarousel({ currentRank, totalKcal }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [centerIndex, setCenterIndex] = useState(currentRank);
  const centerIndexRef = useRef(currentRank);
  const soundRef = useRef(false);
  /** Người dùng đã tự chạm/lướt — chỉ khi đó mới rung (không rung lúc mở màn hình). */
  const touchedRef = useRef(false);

  const drag = useRef({
    active: false,
    startX: 0,
    startScroll: 0,
    lastX: 0,
    lastT: 0,
    velocity: 0,
    raf: 0,
    moved: false,
  });

  const scrollToIndex = useCallback((i: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = clamp(i);
    el.scrollTo({ left: idx * STRIDE, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, []);

  // (giữ để dùng cho nút điều hướng bàn phím bên dưới)

  /**
   * Phóng to ô gần tâm, mờ dần về hai mép — hiệu ứng "quay" chính.
   * Vị trí ô tính từ chỉ số (i * STRIDE) thay vì đọc offsetLeft để không
   * ép trình duyệt tính lại layout mỗi khung hình; z-index và data-center
   * chỉ ghi khi ô giữa đổi.
   */
  const applyCenter = useCallback(() => {
    const c = scrollRef.current;
    if (!c) return;
    const left = c.scrollLeft;
    const span = c.clientWidth / 2 + 30;
    const idx = clamp(Math.round(left / STRIDE));
    const changed = idx !== centerIndexRef.current;

    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      const t = Math.min(1, Math.abs(i * STRIDE - left) / span);
      el.style.transform = `scale(${(1.3 - 0.55 * t).toFixed(3)})`;
      el.style.opacity = (1 - 0.62 * t).toFixed(3);
      if (changed || el.dataset.center == null) {
        const isCenter = i === idx;
        el.style.zIndex = isCenter ? '2' : '1';
        el.dataset.center = isCenter ? 'true' : 'false';
      }
    });

    if (changed) {
      centerIndexRef.current = idx;
      setCenterIndex(idx);
      if (!reducedMotion()) {
        if (soundRef.current) tick(560 + idx * 45);
        if (touchedRef.current) buzz(8);
      }
    }
  }, []);

  /** Gộp nhiều sự kiện scroll trong một khung hình thành một lần vẽ. */
  const scrollRaf = useRef(0);
  const onScroll = useCallback(() => {
    if (drag.current.active || scrollRaf.current) return;
    scrollRaf.current = window.requestAnimationFrame(() => {
      scrollRaf.current = 0;
      applyCenter();
    });
  }, [applyCenter]);

  /** Tắt scroll-snap khi tự cuộn bằng JS, bật lại khi xong để không bị giật ngược. */
  const setSnap = (on: boolean) => {
    const c = scrollRef.current;
    if (c) c.style.scrollSnapType = on ? '' : 'none';
  };

  useEffect(() => {
    const c = scrollRef.current;
    if (!c) return;
    c.scrollTo({ left: currentRank * STRIDE, behavior: reducedMotion() ? 'auto' : 'smooth' });
    centerIndexRef.current = currentRank;
    setCenterIndex(currentRank);
    // vệt sáng quét một lần khi mở bảng rank
    soundRef.current = true;
    const t = window.setTimeout(() => {
      soundRef.current = false;
    }, 900);
    window.requestAnimationFrame(applyCenter);
    return () => window.clearTimeout(t);
  }, [currentRank, applyCenter]);

  const settleTo = useCallback((target: number) => {
    const c = scrollRef.current;
    if (!c) return;
    const idx = clamp(target);
    const from = c.scrollLeft;
    const to = idx * STRIDE;
    if (reducedMotion() || Math.abs(to - from) < 1) {
      c.scrollLeft = to;
      drag.current.active = false;
      applyCenter();
      setSnap(true);
      return;
    }
    // tự chạy nốt quãng đường còn lại rồi bám đúng ô
    const t0 = performance.now();
    const dur = 260;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - (1 - k) ** 3;
      c.scrollLeft = from + (to - from) * eased;
      applyCenter();
      if (k < 1) drag.current.raf = window.requestAnimationFrame(step);
      else {
        drag.current.active = false;
        setSnap(true);
      }
    };
    drag.current.raf = window.requestAnimationFrame(step);
  }, [applyCenter]);

  /** Quán tính sau khi nhả tay: chạy chậm dần rồi bám về ô gần nhất. */
  const momentum = useCallback(() => {
    const c = scrollRef.current;
    if (!c) return;
    let v = drag.current.velocity;
    const decay = 0.955;
    const minV = 0.06; // px/ms

    const step = () => {
      const el = scrollRef.current;
      if (!el) return;
      v *= decay;
      el.scrollLeft -= v * 16;
      applyCenter();

      const maxScroll = el.scrollWidth - el.clientWidth;
      if (el.scrollLeft <= 0 || el.scrollLeft >= maxScroll) {
        settleTo(Math.round(el.scrollLeft / STRIDE));
        return;
      }
      if (Math.abs(v) < minV) {
        // dùng vận tốc còn lại để đoán ô người dùng muốn tới
        const projected = el.scrollLeft - v * 16 * 6;
        settleTo(Math.round(projected / STRIDE));
        return;
      }
      drag.current.raf = window.requestAnimationFrame(step);
    };
    drag.current.raf = window.requestAnimationFrame(step);
  }, [applyCenter, settleTo]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    touchedRef.current = true;
    const c = scrollRef.current;
    // Cảm ứng để trình duyệt tự cuộn (mượt hơn); chỉ tự kéo khi dùng chuột.
    if (!c || e.pointerType !== 'mouse') return;
    window.cancelAnimationFrame(drag.current.raf);
    setSnap(false);
    drag.current = {
      active: true,
      startX: e.clientX,
      startScroll: c.scrollLeft,
      lastX: e.clientX,
      lastT: performance.now(),
      velocity: 0,
      raf: 0,
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const c = scrollRef.current;
      if (!c || !drag.current.active) return;
      const now = performance.now();
      const dt = now - drag.current.lastT;
      const dx = e.clientX - drag.current.lastX;
      c.scrollLeft = drag.current.startScroll - (e.clientX - drag.current.startX);
      if (dt > 0) {
        // làm mượt vận tốc để cú hất tay không bị giật
        drag.current.velocity = drag.current.velocity * 0.75 + (-dx / dt) * 0.25;
      }
      if (Math.abs(e.clientX - drag.current.startX) > 6) drag.current.moved = true;
      drag.current.lastX = e.clientX;
      drag.current.lastT = now;
      applyCenter();
    },
    [applyCenter],
  );

  const onPointerUp = useCallback(() => {
    if (!drag.current.active) return;
    const v = drag.current.velocity;
    if (Math.abs(v * 16) < 0.4) {
      // nhả tay chậm: bám ngay về ô gần nhất
      drag.current.active = false;
      const c = scrollRef.current;
      settleTo(c ? Math.round(c.scrollLeft / STRIDE) : centerIndexRef.current);
      return;
    }
    momentum();
  }, [momentum, settleTo]);

  /** Bấm vào một ô thì đưa ô đó ra giữa. */
  const onItemClick = useCallback(
    (i: number) => {
      if (drag.current.moved) {
        drag.current.moved = false; // bỏ qua cú bấm sinh ra từ thao tác lướt
        return;
      }
      touchedRef.current = true;
      scrollToIndex(i);
    },
    [scrollToIndex],
  );

  const centerRank = RANKS[centerIndex];
  const { current: cur } = rankFor(totalKcal);
  const curIndex = RANKS.indexOf(cur);
  const isCenterNext = centerIndex > curIndex;
  const progressToCenter =
    isCenterNext && centerRank.minKcal > cur.minKcal
      ? Math.round(((totalKcal - cur.minKcal) / (centerRank.minKcal - cur.minKcal)) * 100)
      : null;

  return (
    <div className="rank-strip-wrap">
      <div className="rank-strip-head">
        <span className="rank-strip-label">Hành trình rank</span>
        <span className="rank-strip-count">
          {centerIndex + 1}/{RANKS.length}
        </span>
      </div>

      <div className="rank-strip-row">
        <div className="rank-strip-viewport">
          <div
            ref={scrollRef}
            className="rank-strip"
            onScroll={onScroll}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                scrollToIndex(centerIndex - 1);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                scrollToIndex(centerIndex + 1);
              }
            }}
            tabIndex={0}
            role="listbox"
            aria-label="Chọn rank"
          >
            {RANKS.map((rk, i) => {
              const achieved = rk.minKcal <= totalKcal;
              const isCurrent = i === currentRank;
              return (
                <button
                  key={rk.key}
                  ref={(el) => {
                    itemRefs.current[i] = el;
                  }}
                  type="button"
                  className="rank-item"
                  style={{ '--glow': RANK_PALETTES[i].glow } as React.CSSProperties}
                  onClick={() => onItemClick(i)}
                  aria-label={`Rank ${rk.name}`}
                  aria-current={isCurrent ? 'true' : undefined}
                >
                  <span className="rank-item-badge">
                    <RankBadge rank={i} size={72} dim={!achieved && !isCurrent} />
                  </span>
                  <span className="rank-item-name">{rk.name}</span>
                  <span className="rank-item-kcal">
                    {rk.minKcal.toLocaleString('vi-VN')} kcal
                  </span>
                  <span className="rank-item-status">
                    {isCurrent
                      ? 'Hiện tại'
                      : achieved
                        ? '✓ Đã đạt'
                        : `còn ${(rk.minKcal - totalKcal).toLocaleString('vi-VN')} kcal`}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="rank-strip-caret" aria-hidden="true" />
        </div>
      </div>

      <div className="rank-center-info">
        <strong style={{ color: RANK_PALETTES[centerIndex].light }}>{centerRank.name}</strong>
        <span>
          {centerRank.minKcal.toLocaleString('vi-VN')} kcal
          {progressToCenter != null
            ? ` · đạt ${progressToCenter}%`
            : centerIndex === currentRank
              ? ' · rank hiện tại'
              : ' · đã đạt'}
        </span>
      </div>
    </div>
  );
}
