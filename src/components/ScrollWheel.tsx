import { useCallback, useEffect, useRef, type ReactNode } from 'react';

export interface WheelOption {
  value: number;
  label: string;
}

interface Props {
  label: string;
  value: number;
  options: WheelOption[];
  disabled?: boolean;
  /** Trả về icon cho từng giá trị (tuỳ chọn) — dùng cho cột bài tập. */
  icon?: (value: number) => ReactNode;
  onChange: (value: number) => void;
}

/*
 * Bánh lăn dọc kiểu chọn ngày giờ trên điện thoại:
 * kéo lên/xuống để chọn, ô giữa là giá trị đang chọn, nhả tay thì bám về giữa.
 */
const ITEM_HEIGHT = 44;
const VISIBLE = 3; // số ô nhìn thấy, ô giữa là ô được chọn

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function ScrollWheel({
  label,
  value,
  options,
  disabled = false,
  icon,
  onChange,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const lastRef = useRef(value);
  const dragging = useRef(false);
  const programmatic = useRef(false);
  const pointer = useRef({ y: 0, scroll: 0, lastY: 0, lastT: 0, velocity: 0, raf: 0, moved: false });

  const indexOf = options.findIndex((o) => o.value === value);

  /** Đưa ô đang chọn ra giữa (không dùng smooth khi vừa kéo để tránh giật). */
  const snapTo = useCallback(
    (index: number, smooth = true) => {
      const el = scrollRef.current;
      if (!el) return;
      const top = Math.max(0, Math.min(options.length - 1, index)) * ITEM_HEIGHT;
      if (Math.abs(el.scrollTop - top) < 1) return;
      programmatic.current = true;
      el.scrollTo({ top, behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
      window.setTimeout(() => {
        programmatic.current = false;
      }, 320);
    },
    [options.length],
  );

  useEffect(() => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    lastRef.current = value;
    if (!dragging.current) snapTo(indexOf);
  }, [value, indexOf, snapTo]);

  /** Phát ra giá trị mới sau khi người dùng ngừng lăn một nhịp. */
  const commit = useCallback(
    (next: number) => {
      if (next === lastRef.current) return;
      lastRef.current = next;
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => onChange(next), 140);
    },
    [onChange],
  );

  const handleScroll = useCallback(() => {
    // Bỏ qua sự kiện scroll do chính snapTo() gây ra, nếu không nó sẽ
    // ghi đè giá trị vừa bấm bằng ô cũ.
    if (programmatic.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const index = Math.round(el.scrollTop / ITEM_HEIGHT);
    const clamped = Math.max(0, Math.min(options.length - 1, index));
    const next = options[clamped]?.value;
    if (next !== undefined) commit(next);
  }, [options, commit]);

  /** Quán tính sau khi nhả tay, rồi bám đúng ô gần nhất. */
  const momentum = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const p = pointer.current;
    const step = () => {
      const node = scrollRef.current;
      if (!node) return;
      p.velocity *= 0.94;
      node.scrollTop -= p.velocity * 16;

      const maxScroll = node.scrollHeight - node.clientHeight;
      if (Math.abs(p.velocity) < 0.05 || node.scrollTop <= 0 || node.scrollTop >= maxScroll) {
        dragging.current = false;
        const idx = Math.max(0, Math.min(options.length - 1, Math.round(node.scrollTop / ITEM_HEIGHT)));
        snapTo(idx);
        handleScroll();
        return;
      }
      p.raf = window.requestAnimationFrame(step);
    };
    p.raf = window.requestAnimationFrame(step);
  }, [options.length, snapTo, handleScroll]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    const el = scrollRef.current;
    if (!el || disabled) return;
    window.cancelAnimationFrame(pointer.current.raf);
    dragging.current = true;
    pointer.current = {
      y: e.clientY,
      scroll: el.scrollTop,
      lastY: e.clientY,
      lastT: performance.now(),
      velocity: 0,
      raf: 0,
      // Bấm nhẹ (không kéo) phải để sự kiện click của ô đi tiếp.
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }, [disabled]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const el = scrollRef.current;
    if (!el || !dragging.current) return;
    const now = performance.now();
    const dt = now - pointer.current.lastT;
    const dy = e.clientY - pointer.current.lastY;
    if (Math.abs(e.clientY - pointer.current.y) > 3) pointer.current.moved = true;
    el.scrollTop = pointer.current.scroll - (e.clientY - pointer.current.y);
    if (dt > 0) {
      pointer.current.velocity = pointer.current.velocity * 0.75 + (dy / dt) * 0.25;
    }
    pointer.current.lastY = e.clientY;
    pointer.current.lastT = now;
    handleScroll();
  }, [handleScroll]);

  const onPointerUp = useCallback(() => {
    if (!dragging.current) return;
    // Bấm gọn một ô: nhường cho onClick của ô đó, không bám lại vị trí.
    if (!pointer.current.moved) {
      dragging.current = false;
      return;
    }
    const el = scrollRef.current;
    const v = pointer.current.velocity ?? 0;
    if (!el || Math.abs(v * 16) < 0.4) {
      dragging.current = false;
      snapTo(Math.round(el ? el.scrollTop / ITEM_HEIGHT : 0));
      handleScroll();
      return;
    }
    momentum();
  }, [momentum, snapTo, handleScroll]);

  const moveBy = useCallback(
    (delta: number) => {
      const current = indexOf >= 0 ? indexOf : 0;
      const next = Math.max(0, Math.min(options.length - 1, current + delta));
      const opt = options[next];
      if (opt) {
        onChange(opt.value);
        snapTo(next);
      }
    },
    [indexOf, options, onChange, snapTo],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        moveBy(e.key === 'ArrowUp' ? -1 : 1);
      }
    },
    [moveBy],
  );

  return (
    <div className={`wheel${disabled ? ' disabled' : ''}`}>
      <div className="wheel-label">{label}</div>
      <div className="wheel-track">
        <span className="wheel-band" aria-hidden="true" />
        <div
          ref={scrollRef}
          className="wheel-scroll"
          role="listbox"
          aria-label={label}
          tabIndex={disabled ? -1 : 0}
          aria-activedescendant={`${label}-${value}`}
          onScroll={handleScroll}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={handleKeyDown}
          style={{ height: ITEM_HEIGHT * VISIBLE }}
        >
          <div
            className="wheel-pad"
            aria-hidden="true"
            style={{ height: ITEM_HEIGHT * ((VISIBLE - 1) / 2) }}
          />
          {options.map((o) => (
            <div
              key={o.value}
              id={`${label}-${o.value}`}
              role="option"
              aria-selected={o.value === value}
              className={`wheel-item${o.value === value ? ' active' : ''}`}
              style={{ height: ITEM_HEIGHT }}
              onClick={() => {
                if (timerRef.current != null) window.clearTimeout(timerRef.current);
                lastRef.current = o.value;
                onChange(o.value);
                snapTo(options.findIndex((x) => x.value === o.value));
              }}
            >
              {icon && <span className="wheel-icon">{icon(o.value)}</span>}
              <span className="wheel-text">{o.label}</span>
            </div>
          ))}
          <div className="wheel-pad" aria-hidden="true" style={{ height: ITEM_HEIGHT * ((VISIBLE - 1) / 2) }} />
        </div>
      </div>
    </div>
  );
}
