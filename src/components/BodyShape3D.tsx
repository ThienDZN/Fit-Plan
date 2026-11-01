import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BODY_REF,
  goalWarning,
  metricsOf,
  previousMeasurement,
  round1,
  verdictOf,
} from '../core/body';
import { buildBody, SEGMENT_LABEL, type SegmentName } from '../core/bodyMesh';
import type { BodyGoal, Measurement, Settings } from '../core/types';
import { STR } from '../strings';
import type { HologramHandle, Hotspot, Layer } from '../three/hologram';
import BodyShapeFallback from './BodyShapeFallback';

interface Props {
  /** Số đo đang xem (theo thanh thời gian). */
  current: Measurement | null;
  /** Tất cả số đo, sắp theo ngày tăng dần. */
  all: Measurement[];
  goal: BodyGoal;
  settings: Settings;
  /** Đổi mốc thời gian. */
  onPickDate: (date: string) => void;
  /** Mở màn nhập số đo cho một ngày; không truyền thì thêm bản ghi mới. */
  onAdd: (date?: string) => void;
}

const LAYERS: Layer[] = ['solid', 'fat', 'muscle'];

/** Góc xoay cho nút xem nhanh. */
const VIEWS = { front: 0, side: Math.PI / 2, back: Math.PI } as const;

export default function BodyShape3D({ current, all, goal, settings, onPickDate, onAdd }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HologramHandle | null>(null);
  const [layer, setLayer] = useState<Layer>('solid');
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [active, setActive] = useState<SegmentName | null>(null);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [view, setView] = useState<keyof typeof VIEWS>('front');
  const [showGoal, setShowGoal] = useState(false);
  const [mix, setMix] = useState(0); // 0 = hiện tại, 1 = mục tiêu
  const [fps, setFps] = useState(60);

  const heightCm = settings.heightCm ?? 175;
  const reduced = useMemo(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  /**
   * Hình hiện tại. Trộn với mục tiêu theo thanh trượt: mix 0 = số đo
   * hiện tại, mix 1 = số đo mục tiêu (suy ra từ weight/bodyFatPct/waist).
   */
  const model = useMemo(() => {
    if (!current) return null;
    const src = current;
    const goalWeight = goal.weight && goal.weight > 0 ? goal.weight : src.weight;
    const goalFat = goal.bodyFatPct && goal.bodyFatPct > 0 ? goal.bodyFatPct : src.bodyFatPct;
    const goalWaist = goal.waist && goal.waist > 0 ? goal.waist : src.waist;

    const lerp = (a?: number, b?: number) =>
      a != null && b != null ? a + (b - a) * mix : (b ?? a);

    return buildBody({
      kg: lerp(src.weight, goalWeight) ?? src.weight,
      heightCm,
      gender: settings.gender ?? 'male',
      fatPct: lerp(src.bodyFatPct, goalFat),
      muscleKg: src.muscleKg,
      musclePct: src.musclePct,
      chest: src.chest,
      neck: src.neck,
      armFlexed: src.armFlexed,
      thigh: src.thigh,
      calf: src.calf,
      hip: src.hip,
      waist: lerp(src.waist, goalWaist),
    });
  }, [current, goal, heightCm, settings.gender, mix]);

  /** Hình mục tiêu vẽ chồng dạng wireframe tím. */
  const goalModel = useMemo(() => {
    if (!current || !showGoal) return null;
    const w = goal.weight && goal.weight > 0 ? goal.weight : current.weight;
    const f = goal.bodyFatPct && goal.bodyFatPct > 0 ? goal.bodyFatPct : current.bodyFatPct;
    const wa = goal.waist && goal.waist > 0 ? goal.waist : current.waist;
    const m = buildBody({
      kg: w,
      heightCm,
      gender: settings.gender ?? 'male',
      fatPct: f,
      muscleKg: current.muscleKg,
      waist: wa,
      hip: current.hip,
    });
    // Chặn mục tiêu không lành mạnh: không vẽ hình gầy trơ xương.
    const bmi = heightCm > 0 ? w / (heightCm / 100) ** 2 : 0;
    if (goalWarning(bmi, f)) return null;
    return m;
  }, [current, goal, heightCm, settings.gender, showGoal]);

  const metrics = useMemo(
    () =>
      metricsOf({
        kg: current?.weight ?? 0,
        heightCm,
        gender: settings.gender,
        age: settings.age,
        fatPct: current?.bodyFatPct,
        muscleKg: current?.muscleKg,
        musclePct: current?.musclePct,
        bmr: current?.bmr,
        waist: current?.waist,
        hip: current?.hip,
      }),
    [current, heightCm, settings],
  );

  const verdict = useMemo(() => verdictOf(metrics.ffmi, metrics.fatPct), [metrics]);
  const prev = useMemo(() => (current ? previousMeasurement(all, current.date) : null), [all, current]);

  /**
   * Chỉ khởi tạo WebGL khi mục này vào khung nhìn — mô hình 3D không
   * nên tốn GPU khi người dùng còn đang ở tận trên trang.
   */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let handle: HologramHandle | null = null;

    const start = async () => {
      const mod = await import('../three/hologram');
      if (cancelled) return;
      if (!mod.hasWebGL()) {
        setWebgl(false);
        return;
      }
      setWebgl(true);
      try {
        handle = mod.createHologram({ host, reducedMotion: reduced });
      } catch {
        setWebgl(false);
        return;
      }
      handleRef.current = handle;
      if (model) handle.setBody(model, true);
    };

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          void start();
        }
      },
      { rootMargin: '120px' },
    );
    io.observe(host);

    return () => {
      cancelled = true;
      io.disconnect();
      handle?.destroy();
      handleRef.current = null;
    };
    // Chỉ chạy một lần cho mỗi lần mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đẩy hình mới xuống GPU mỗi khi số đo hoặc thanh trộn đổi.
  useEffect(() => {
    if (model) handleRef.current?.setBody(model);
  }, [model]);

  useEffect(() => {
    handleRef.current?.setLayer(layer);
  }, [layer]);

  // Bóng mục tiêu: vẽ bằng lớp màu khác trên cùng vùng.
  useEffect(() => {
    const h = handleRef.current;
    if (!h) return;
    h.setGoal?.(goalModel);
  }, [goalModel]);

  // Cập nhật vị trí hotspot, tạm dừng vòng lặp khi ra khỏi khung nhìn.
  useEffect(() => {
    let raf = 0;
    let visible = true;
    const host = hostRef.current;
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
    });
    if (host) io.observe(host);

    const tick = () => {
      const h = handleRef.current;
      if (h && visible) {
        setHotspots(h.hotspots());
        setFps(Math.round(h.fps()));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [webgl]);

  // Hỗ trợ bàn phím: phím mũi tên xoay mô hình.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 0.25;
    if (e.key === 'ArrowLeft') {
      handleRef.current?.nudge(-step);
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      handleRef.current?.nudge(step);
      e.preventDefault();
    }
  };

  if (!current) {
    return (
      <section className="card bodyshape-card">
        <h2 className="card-title">{STR.shape.title}</h2>
        <p className="bodyshape-note">{STR.shape.empty}</p>
        <button type="button" className="btn btn-primary" onClick={() => onAdd()}>
          {STR.shape.addMeasurement}
        </button>
      </section>
    );
  }

  const activeSeg = active ? metricsRow(active) : null;

  function metricsRow(name: SegmentName) {
    const key = SEGMENT_KEY[name];
    const nowVal = current![key as keyof Measurement] as number | undefined;
    const prevVal = prev ? (prev[key as keyof Measurement] as number | undefined) : undefined;
    const r = model?.segments.find((s) => s.name === name);
    const isReal = model?.measured[name] != null;
    return {
      label: SEGMENT_LABEL[name],
      value: nowVal,
      delta: nowVal != null && prevVal != null ? round1(nowVal - prevVal) : null,
      // Chưa có vòng đo thì hiện bán kính quy đổi cho vui, ghi rõ "ước tính".
      est: r ? round1(r.r * 2 * Math.PI * heightCm) : null,
      isReal,
    };
  }

  return (
    <section className="card bodyshape-card">
      <div className="bodyshape-head">
        <h2 className="card-title">{STR.shape.title}</h2>
      </div>

      {webgl === false ? (
        <BodyShapeFallback body={model} label={STR.shape.noWebgl} />
      ) : (
        <div className="hologram-wrap">
          <div
            className="hologram-host"
            ref={hostRef}
            role="img"
            tabIndex={0}
            aria-label={describeForA11y(current, metrics.bmi, metrics.fatPct, metrics.muscleKg)}
            onKeyDown={onKeyDown}
          />

          {/* Nhãn nối tới vị trí trên mô hình */}
          {hotspots
            .filter((h) => h.visible)
            .map((h) => (
              <button
                key={h.name}
                type="button"
                className={`hotspot${active === h.name ? ' active' : ''}`}
                style={{ left: `${h.x}px`, top: `${h.y}px` }}
                onClick={() => setActive(active === h.name ? null : h.name)}
                aria-label={`${h.label}, xem số đo`}
              >
                <span className="hotspot-dot" />
                <span className="hotspot-line" />
                <span className="hotspot-label">{h.label}</span>
              </button>
            ))}

          {activeSeg && (
            <div className="hotspot-pop">
              <strong>{activeSeg.label}</strong>
              <span>
                {activeSeg.value != null
                  ? `${round1(activeSeg.value)} cm`
                  : `${activeSeg.est} cm`}{' '}
                <em>{activeSeg.isReal ? STR.shape.measured : STR.shape.estimate}</em>
              </span>
              {activeSeg.delta != null && activeSeg.delta !== 0 && (
                <span className={activeSeg.delta < 0 ? 'down' : 'up'}>
                  {activeSeg.delta < 0 ? '▼' : '▲'} {Math.abs(activeSeg.delta)} cm
                </span>
              )}
              <button type="button" className="hotspot-close" onClick={() => setActive(null)}>
                ✕
              </button>
            </div>
          )}

          {/* Nút xoay ◀ ▶ */}
          <div className="holo-rotate">
            <button
              type="button"
              onClick={() => handleRef.current?.nudge(-0.5)}
              aria-label={STR.shape.rotateLeft}
            >
              ◀
            </button>
            <button
              type="button"
              onClick={() => handleRef.current?.nudge(0.5)}
              aria-label={STR.shape.rotateRight}
            >
              ▶
            </button>
          </div>

          <span className="holo-hint">{STR.shape.hint}</span>
        </div>
      )}

      {/* Lớp hiển thị */}
      <div className="holo-row">
        <span className="holo-row-label">{STR.shape.layer}</span>
        <div className="seg-mode seg-compact">
          {LAYERS.map((l) => (
            <button
              key={l}
              type="button"
              className={layer === l ? 'active' : ''}
              aria-pressed={layer === l}
              onClick={() => setLayer(l)}
            >
              {l === 'solid' ? STR.shape.layerSolid : l === 'fat' ? STR.shape.layerFat : STR.shape.layerMuscle}
            </button>
          ))}
        </div>
      </div>

      {/* Góc xem nhanh */}
      <div className="holo-row">
        <span className="holo-row-label">{STR.shape.view}</span>
        <div className="seg-mode seg-compact">
          {(['front', 'side', 'back'] as const).map((v) => (
            <button
              key={v}
              type="button"
              className={view === v ? 'active' : ''}
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                handleRef.current?.rotateTo(VIEWS[v]);
              }}
            >
              {v === 'front' ? STR.shape.viewFront : v === 'side' ? STR.shape.viewSide : STR.shape.viewBack}
            </button>
          ))}
        </div>
      </div>

      {/* So sánh mục tiêu */}
      <div className="holo-goal">
        <label className="holo-check">
          <input type="checkbox" checked={showGoal} onChange={(e) => setShowGoal(e.target.checked)} />
          {STR.shape.showGoal}
        </label>
        {showGoal && (
          <label className="holo-slider">
            <span>{STR.shape.compare}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={mix}
              onChange={(e) => setMix(Number(e.target.value))}
              aria-label={STR.shape.compare}
            />
          </label>
        )}
      </div>

      {/* Thanh thời gian */}
      {all.length > 1 && (
        <div className="holo-timeline">
          <span className="holo-row-label">{STR.shape.timeline}</span>
          <input
            type="range"
            min={0}
            max={all.length - 1}
            step={1}
            value={Math.max(0, all.findIndex((m) => m.date === current.date))}
            onChange={(e) => onPickDate(all[Number(e.target.value)].date)}
            aria-label={STR.shape.timeline}
          />
          <span className="holo-timeline-label">{current.date.slice(0, 7).replace('-', '/')}</span>
        </div>
      )}

      <button type="button" className="btn btn-primary bodyshape-add" onClick={() => onAdd()}>
        + {STR.shape.addMeasurement}
      </button>

      {/* Bảng số liệu */}
      <dl className="holo-stats">
        <Stat k={STR.shape.weight} v={`${round1(metrics.kg)} kg`} />
        <Stat k={STR.shape.bmi} v={metrics.bmi} />
        <Stat k={STR.shape.fat} v={`${metrics.fatPct} %`} />
        <Stat k={STR.shape.fatKg} v={`${metrics.fatKg} kg`} />
        <Stat k={STR.shape.smm} v={`${metrics.muscleKg} kg`} />
        <Stat k={STR.shape.muscle} v={`${metrics.musclePct} %`} />
        <Stat k={STR.shape.leanKg} v={`${metrics.leanKg} kg`} />
        <Stat k={STR.shape.ffmi} v={metrics.ffmi} />
        {metrics.whtr > 0 && <Stat k={STR.shape.whtr} v={metrics.whtr} />}
        {metrics.whr > 0 && <Stat k={STR.shape.whr} v={metrics.whr} />}
        <Stat k={STR.shape.bmr} v={`${metrics.bmr} kcal`} />
      </dl>

      <p className={`verdict v-${verdict.code}`}>{verdict.text}</p>
      {!settings.heightCm && <p className="bodyshape-hint">{STR.shape.needHeight}</p>}
      <p className="bodyshape-hint">{STR.shape.disclaimer}</p>
      {import.meta.env.DEV && <p className="holo-fps">{fps} {STR.shape.fps}</p>}
    </section>
  );
}

function Stat({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="holo-stat">
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

/** Câu mô tả cho trình đọc màn hình. */
function describeForA11y(m: Measurement, bmi: number, fatPct: number, muscleKg: number): string {
  const parts = [`Cân nặng ${round1(m.weight)} kg`, `BMI ${bmi}`];
  if (fatPct > 0) parts.push(`mỡ ${fatPct}%`);
  if (muscleKg > 0) parts.push(`cơ ${muscleKg} kg`);
  if (m.waist) parts.push(`eo ${m.waist} cm`);
  return `Mô hình dáng người xoay được. ${parts.join(', ')}. Dùng phím mũi tên trái phải để xoay.`;
}

const SEGMENT_KEY: Record<SegmentName, string> = {
  neck: 'neck',
  shoulder: 'chest',
  chest: 'chest',
  waist: 'waist',
  hip: 'hip',
  thigh: 'thigh',
  calf: 'calf',
  upperArm: 'armFlexed',
  forearm: 'armFlexed',
};

/** Ngưỡng FFMI dùng để tô màu phần kết luận. */
export const VERDICT_TONE = BODY_REF;
