import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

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
 *
 * Cảm ứng dùng cuộn gốc của trình duyệt + CSS scroll-snap (mượt nhất, có
 * quán tính sẵn). Chỉ chuột mới kéo bằng JS. Giá trị chỉ được phát ra khi
 * đã ngừng lăn, nên trong lúc kéo không vẽ lại cả màn hình và không bị
 * kéo giật ngược về ô cũ.
 */
const ITEM_HEIGHT = 44;
const VISIBLE = 3; // số ô nhìn thấy, ô giữa là ô được chọn
/** Ngừng lăn bao lâu thì coi như đã dừng (dự phòng khi máy không có sự kiện scrollend). */
const SETTLE_MS = 120;

/**
 * Lần cuối trang (không phải bánh lăn) cuộn. Đang lướt trang mà bánh lăn
 * trôi qua dưới con trỏ thì không được "ăn" cú lăn chuột/touchpad, nếu
 * không bài tập sẽ tự nhảy sang bài khác (lỗi bản 4.5).
 */
let pageScrollAt = 0;
const PAGE_SCROLL_GRACE_MS = 500;
if (typeof document !== 'undefined') {
  document.addEventListener(
    'scroll',
    (e) => {
      const t = e.target as Element | Document;
      if (!(t instanceof Element && t.classList.contains('wheel-scroll'))) pageScrollAt = performance.now();
    },
    { capture: true, passive: true },
  );
}

/** Phần tử cha gần nhất cuộn dọc được (để chuyển cú lăn cho trang). */
function scrollParent(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement;
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function ScrollWheel({
  label,
  value,
  options,
  disabled = false,
  icon,
  onChange: onChangeProp,
}: Props) {
  // Luôn gọi bản onChange mới nhất mà không cần vẽ lại khi cha tạo hàm mới.
  const onChangeRef = useRef(onChangeProp);
  useEffect(() => {
    onChangeRef.current = onChangeProp;
  });
  const onChange = useCallback((v: number) => onChangeRef.current(v), []);
  const scrollRef = useRef<HTMLDivElement>(null);
  const settleRef = useRef<number | null>(null);
  const lastRef = useRef(value);
  /** Ngón tay hoặc chuột đang giữ trên bánh lăn. */
  const holding = useRef(false);
  /** Đang lăn (kể cả quán tính sau khi nhả tay). */
  const scrolling = useRef(false);
  const programmatic = useRef(false);
  const mouse = useRef({ active: false, y: 0, scroll: 0, lastY: 0, lastT: 0, velocity: 0, raf: 0, moved: false });
  const [mouseDrag, setMouseDrag] = useState(false);

  const indexOf = options.findIndex((o) => o.value === value);
  /** Ô đang nằm ở giữa trong lúc lăn (null = không lăn), để tô sáng ngay mà chưa phát giá trị. */
  const [live, setLive] = useState<number | null>(null);
  const liveRef = useRef(indexOf);
  const highlighted = live ?? indexOf;

  const clampIndex = useCallback(
    (i: number) => Math.max(0, Math.min(options.length - 1, i)),
    [options.length],
  );

  /** Đưa ô `index` ra giữa. */
  const snapTo = useCallback(
    (index: number, smooth = true) => {
      const el = scrollRef.current;
      if (!el) return;
      const top = clampIndex(index) * ITEM_HEIGHT;
      if (Math.abs(el.scrollTop - top) < 1) return;
      programmatic.current = true;
      el.scrollTo({ top, behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
      window.setTimeout(() => {
        programmatic.current = false;
      }, 320);
    },
    [clampIndex],
  );

  // Giá trị đổi từ bên ngoài: đưa ô ra giữa, trừ khi người dùng đang lăn.
  useEffect(() => {
    lastRef.current = value;
    liveRef.current = indexOf;
    if (!holding.current && !scrolling.current) snapTo(indexOf, false);
  }, [value, indexOf, snapTo]);

  // Lăn chuột/touchpad khi trang vừa cuộn: chuyển cú lăn cho trang, không đổi giá trị.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (performance.now() - pageScrollAt > PAGE_SCROLL_GRACE_MS) return;
      e.preventDefault();
      scrollParent(el).scrollBy({ top: e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(
    () => () => {
      if (settleRef.current != null) window.clearTimeout(settleRef.current);
      window.cancelAnimationFrame(mouse.current.raf);
    },
    [],
  );

  /** Đã dừng lăn: phát giá trị ở ô giữa (một lần duy nhất). */
  const settle = useCallback(() => {
    if (settleRef.current != null) window.clearTimeout(settleRef.current);
    settleRef.current = null;
    if (holding.current) return; // còn giữ tay: đợi nhả
    scrolling.current = false;
    const el = scrollRef.current;
    if (!el) return;
    const idx = clampIndex(Math.round(el.scrollTop / ITEM_HEIGHT));
    const next = options[idx]?.value;
    if (next === undefined) return;
    // Trình duyệt không có scroll-snap (hiếm) thì tự bám về giữa.
    snapTo(idx);
    if (next !== lastRef.current) {
      lastRef.current = next;
      onChange(next);
    }
    setLive(null);
  }, [clampIndex, options, snapTo, onChange]);

  const handleScroll = useCallback(() => {
    if (programmatic.current) return;
    const el = scrollRef.current;
    if (!el) return;
    scrolling.current = true;
    const idx = clampIndex(Math.round(el.scrollTop / ITEM_HEIGHT));
    if (idx !== liveRef.current) {
      liveRef.current = idx;
      setLive(idx);
    }
    if (settleRef.current != null) window.clearTimeout(settleRef.current);
    settleRef.current = window.setTimeout(settle, SETTLE_MS);
  }, [clampIndex, settle]);

  // Cảm ứng: chỉ ghi nhận đang giữ tay; việc cuộn để trình duyệt lo.
  const onTouchStart = useCallback(() => {
    holding.current = true;
  }, []);
  const onTouchEnd = useCallback(() => {
    holding.current = false;
    if (settleRef.current != null) window.clearTimeout(settleRef.current);
    settleRef.current = window.setTimeout(settle, SETTLE_MS);
  }, [settle]);

  /** Chuột: quán tính sau khi nhả rồi bám ô gần nhất. */
  const momentum = useCallback(() => {
    const m = mouse.current;
    const step = () => {
      const node = scrollRef.current;
      if (!node) return;
      m.velocity *= 0.92;
      node.scrollTop -= m.velocity * 16;
      const maxScroll = node.scrollHeight - node.clientHeight;
      if (Math.abs(m.velocity) < 0.05 || node.scrollTop <= 0 || node.scrollTop >= maxScroll) {
        setMouseDrag(false);
        holding.current = false;
        settle();
        return;
      }
      m.raf = window.requestAnimationFrame(step);
    };
    m.raf = window.requestAnimationFrame(step);
  }, [settle]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType !== 'mouse' || disabled) return;
      const el = scrollRef.current;
      if (!el) return;
      window.cancelAnimationFrame(mouse.current.raf);
      holding.current = true;
      mouse.current = {
        active: true,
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
    },
    [disabled],
  );

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const el = scrollRef.current;
    const m = mouse.current;
    if (!el || !m.active) return;
    if (!m.moved && Math.abs(e.clientY - m.y) > 3) {
      m.moved = true;
      setMouseDrag(true); // tắt scroll-snap để kéo không bị bám từng nấc
    }
    if (!m.moved) return;
    const now = performance.now();
    const dt = now - m.lastT;
    const dy = e.clientY - m.lastY;
    el.scrollTop = m.scroll - (e.clientY - m.y);
    if (dt > 0) m.velocity = m.velocity * 0.75 + (dy / dt) * 0.25;
    m.lastY = e.clientY;
    m.lastT = now;
  }, []);

  const onPointerUp = useCallback(() => {
    const m = mouse.current;
    if (!m.active) return;
    m.active = false;
    if (!m.moved) {
      holding.current = false;
      return;
    }
    if (Math.abs(m.velocity * 16) < 0.4) {
      setMouseDrag(false);
      holding.current = false;
      settle();
      return;
    }
    momentum();
  }, [momentum, settle]);

  const pick = useCallback(
    (index: number) => {
      const opt = options[clampIndex(index)];
      if (!opt) return;
      if (settleRef.current != null) window.clearTimeout(settleRef.current);
      scrolling.current = false;
      lastRef.current = opt.value;
      liveRef.current = clampIndex(index);
      setLive(null);
      onChange(opt.value);
      snapTo(index);
    },
    [options, clampIndex, onChange, snapTo],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        pick((indexOf >= 0 ? indexOf : 0) + (e.key === 'ArrowUp' ? -1 : 1));
      }
    },
    [pick, indexOf],
  );

  return (
    <div className={`wheel${disabled ? ' disabled' : ''}`}>
      <div className="wheel-label">{label}</div>
      <div className="wheel-track">
        <span className="wheel-band" aria-hidden="true" />
        <div
          ref={scrollRef}
          className={`wheel-scroll${mouseDrag ? ' is-dragging' : ''}`}
          role="listbox"
          aria-label={label}
          tabIndex={disabled ? -1 : 0}
          aria-activedescendant={`${label}-${value}`}
          onScroll={handleScroll}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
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
          {options.map((o, i) => (
            <div
              key={o.value}
              id={`${label}-${o.value}`}
              role="option"
              aria-selected={o.value === value}
              className={`wheel-item${i === highlighted ? ' active' : ''}`}
              style={{ height: ITEM_HEIGHT }}
              onClick={() => {
                if (mouse.current.moved) return; // vừa kéo chuột, không phải bấm
                pick(i);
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

/**
 * memo: chỉ vẽ lại khi giá trị / danh sách / trạng thái khoá đổi. Bỏ qua
 * `onChange` và `icon` (cha tạo hàm mới mỗi lần vẽ nhưng nghĩa không đổi),
 * nên gõ số ở thẻ khác không bắt 4 bánh lăn vẽ lại hơn trăm ô.
 */
export default memo(
  ScrollWheel,
  (a, b) => a.value === b.value && a.options === b.options && a.disabled === b.disabled && a.label === b.label,
);
