import { Activity, useEffect, useRef, useState, type ReactNode } from 'react';

/** Vùng mép màn hình dành cho cử chỉ Back của hệ thống. */
const EDGE = 24;
/** Quãng kéo tối thiểu trước khi quyết định hướng vuốt. */
const SLOP = 10;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Phần tử (hoặc cha của nó) tự cuộn ngang được thì để nó xử lý cử chỉ. */
function scrollsHorizontally(el: Element | null, root: Element): boolean {
  for (let n = el; n && n !== root; n = n.parentElement) {
    if (n instanceof HTMLInputElement && n.type === 'range') return true;
    if (n.scrollWidth > n.clientWidth + 1) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
  }
  return false;
}

/** Chạy khi trình duyệt rảnh (dựng sẵn các tab khác), có hạn chót 4 giây. */
function whenIdle(fn: () => void): () => void {
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(fn, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 1500);
  return () => clearTimeout(id);
}

interface Props<T extends string> {
  tabs: readonly T[];
  tab: T;
  onChange: (tab: T) => void;
  panes: Record<T, ReactNode>;
}

/**
 * Vuốt ngang để chuyển tab. Tab đã mở được giữ trong <Activity hidden>
 * nên quay lại không phải dựng lại từ đầu.
 */
export default function SwipeTabs<T extends string>({ tabs, tab, onChange, panes }: Props<T>) {
  const root = useRef<HTMLDivElement>(null);
  const [enter, setEnter] = useState<'left' | 'right' | null>(null);
  const [prevTab, setPrevTab] = useState(tab);
  const latest = useRef({ tab, tabs, onChange });
  const [mounted, setMounted] = useState(() => new Set<T>([tab]));

  if (!mounted.has(tab)) setMounted(new Set([...mounted, tab]));

  useEffect(() => whenIdle(() => setMounted(new Set(tabs))), [tabs]);

  useEffect(() => {
    latest.current = { tab, tabs, onChange };
  }, [tab, tabs, onChange]);

  if (prevTab !== tab) {
    setPrevTab(tab);
    setEnter(reducedMotion() ? null : tabs.indexOf(tab) > tabs.indexOf(prevTab) ? 'right' : 'left');
  }

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let startX = 0;
    let startY = 0;
    let startT = 0;
    let axis: 'x' | 'y' | null = null;
    let tracking = false;
    let dx = 0;

    const move = (x: number, animate: boolean) => {
      el.style.transition = animate ? 'transform 0.16s ease-out' : 'none';
      el.style.transform = x === 0 ? '' : `translate3d(${x}px, 0, 0)`;
    };

    const onStart = (e: TouchEvent) => {
      tracking = false;
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const target = e.target as Element;
      if (t.clientX < EDGE || t.clientX > window.innerWidth - EDGE) return;
      if (target.closest('[role="dialog"], [data-noswipe], input, textarea, select')) return;
      if (scrollsHorizontally(target, el)) return;
      tracking = true;
      el.style.willChange = 'transform';
      axis = null;
      dx = 0;
      startX = t.clientX;
      startY = t.clientY;
      startT = performance.now();
    };

    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const t = e.touches[0];
      const mx = t.clientX - startX;
      const my = t.clientY - startY;
      if (axis == null) {
        if (Math.abs(mx) < SLOP && Math.abs(my) < SLOP) return;
        axis = Math.abs(mx) > Math.abs(my) * 1.2 ? 'x' : 'y';
        if (axis === 'y') {
          tracking = false;
          el.style.willChange = '';
          return;
        }
      }
      const { tab: cur, tabs: all } = latest.current;
      const i = all.indexOf(cur);
      // Kéo quá tab đầu/cuối thì có lực cản.
      dx = (mx > 0 && i === 0) || (mx < 0 && i === all.length - 1) ? mx * 0.25 : mx;
      move(dx, false);
    };

    const onEnd = () => {
      if (!tracking) return;
      tracking = false;
      el.style.willChange = '';
      if (axis !== 'x') return;
      const { tab: cur, tabs: all, onChange: change } = latest.current;
      const i = all.indexOf(cur);
      const dt = Math.max(1, performance.now() - startT);
      const flick = Math.abs(dx) > 40 && Math.abs(dx) / dt > 0.45;
      const far = Math.abs(dx) > el.clientWidth * 0.25;
      const next = dx < 0 ? i + 1 : i - 1;
      if ((flick || far) && next >= 0 && next < all.length) {
        move(dx < 0 ? -el.clientWidth * 0.35 : el.clientWidth * 0.35, true);
        window.setTimeout(
          () => {
            move(0, false);
            change(all[next]);
          },
          reducedMotion() ? 0 : 120,
        );
      } else {
        move(0, true);
      }
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: true });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  return (
    <div ref={root} className="swipe-tabs">
      {tabs
        .filter((t) => mounted.has(t))
        .map((t) => (
          <Activity key={t} mode={t === tab ? 'visible' : 'hidden'}>
            <div
              className={`swipe-pane${t === tab && enter ? ` enter-${enter}` : ''}`}
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) setEnter(null);
              }}
            >
              {panes[t]}
            </div>
          </Activity>
        ))}
    </div>
  );
}
