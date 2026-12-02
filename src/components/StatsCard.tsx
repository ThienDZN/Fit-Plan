import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULTS } from '../config';
import { mondayOf } from '../core/dates';
import { energyPlan, tdeeInputFrom } from '../core/energy';
import {
  buildChart,
  bodySeries,
  statsFor,
  trendOf,
  METRICS,
  type Chart,
  type Metric,
  type StatsRange,
  type TrendKind,
} from '../core/stats';
import { taskImpact } from '../core/summary';
import type { Store } from '../core/types';
import { STR } from '../strings';
import BodyShapeCard from './BodyShapeCard';
import OverviewSection from './OverviewSection';

interface Props {
  store: Store;
  todayKey: string;
  /** Cân nặng đang dùng để tính (kg). */
  kg: number;
  onSetWeight: (weekKey: string, kg: number | null) => void;
}

const TREND_TEXT: Record<TrendKind, string> = {
  faster: STR.stats.trendFaster,
  slower: STR.stats.trendSlower,
  onTrack: STR.stats.trendOnTrack,
  flat: STR.stats.trendFlat,
  up: STR.stats.trendUp,
  none: STR.stats.trend,
};

const TREND_ADVICE: Record<TrendKind, string> = {
  faster: STR.stats.adviceFaster,
  slower: STR.stats.adviceSlower,
  onTrack: STR.stats.adviceOnTrack,
  flat: STR.stats.adviceFlat,
  up: STR.stats.adviceUp,
  none: STR.stats.adviceNone,
};

function fmtDate(key: string): string {
  const [y, m, d] = key.split('-');
  return `${Number(d)}/${Number(m)}/${y}`;
}

function deltaText(delta: number | null): string {
  if (delta == null) return '—';
  if (delta === 0) return STR.energy.deltaFlat;
  const abs = Math.abs(delta);
  return delta < 0 ? `▼ ${abs}` : `▲ ${abs}`;
}

function deltaClass(delta: number | null): string {
  if (delta == null || delta === 0) return '';
  return delta < 0 ? 'down' : 'up';
}

/** Biểu đồ đường nối các điểm theo chiều ngang. */
function ChartBox({
  chart,
  color,
  emptyText,
  id,
}: {
  chart: Chart | null;
  color: string;
  emptyText: string;
  id: string;
}) {
  // svg bị kéo giãn phi tỉ lệ nên chấm tròn thành elip.
  // Bề rộng thật của 1 đơn vị viewBox là W/100, bề cao là H/100;
  // muốn chấm tròn trên màn hình thì ry = rx × (W / H).
  const svgRef = useRef<SVGSVGElement>(null);
  const [ratio, setRatio] = useState(1);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.height > 0) setRatio(r.width / r.height);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [chart?.line]);

  if (!chart || chart.points.length === 0) {
    return <p className="starchart-empty">{emptyText}</p>;
  }

  const gid = `fill-${id}`;

  return (
    <div className="starchart">
      <svg ref={svgRef} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.32" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[25, 50, 75].map((y) => (
          <line
            key={y}
            className="starchart-grid"
            x1="0"
            y1={y}
            x2="100"
            y2={y}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {chart.enough && <path d={chart.area} fill={`url(#${gid})`} />}
        {chart.enough && (
          <polyline
            className="starchart-line"
            points={chart.line}
            stroke={color}
            vectorEffect="non-scaling-stroke"
          />
        )}
        {chart.points.map((p) => (
          <ellipse
            key={p.key}
            className="starchart-dot"
            cx={p.x}
            cy={p.y}
            rx={p.r}
            ry={p.r * ratio}
            fill={color}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="starchart-axis">
        {chart.points.map((p) => (
          <span key={p.key}>{p.label}</span>
        ))}
      </div>
    </div>
  );
}

/** Trang Thống kê: 3 biểu đồ ngang — cân nặng, % cơ, % mỡ. */
function StatsCard({ store, todayKey, kg, onSetWeight }: Props) {
  const [range, setRange] = useState<StatsRange>('week');
  const [showTable, setShowTable] = useState(false);
  // null = đang đóng; 'new' = thêm bản ghi mới; chuỗi ngày = sửa bản ghi đó.

  const weekKey = mondayOf(todayKey);
  const [draft, setDraft] = useState<string>(() => {
    const saved = store.weights[weekKey];
    return saved != null ? String(saved) : '';
  });
  const [saved, setSaved] = useState(false);

  const weight = useMemo(() => statsFor(store.weights, range), [store.weights, range]);
  const musclePts = useMemo(() => bodySeries(store.bodyChecks, 'muscle'), [store.bodyChecks]);
  const fatPts = useMemo(() => bodySeries(store.bodyChecks, 'fat'), [store.bodyChecks]);

  const input = tdeeInputFrom(store.settings, kg);
  const plan = input ? energyPlan(input, DEFAULTS.def) : null;
  const planned = plan?.kgPerWeek ?? 0;
  const trend = useMemo(() => trendOf(store.weights, planned), [store.weights, planned]);

  const impact = useMemo(
    () => taskImpact(store, todayKey, range === 'week' ? 7 : 30),
    [store, todayKey, range],
  );
  const fmtKg = (v: number) => `${v > 0 ? '+' : ''}${v} kg`;

  const goal = store.settings.goal;
  const toGo = weight.current != null ? Math.round((weight.current - goal) * 10) / 10 : null;
  const reached = toGo != null && toGo <= 0;

  const save = () => {
    const n = Number(draft);
    if (!Number.isFinite(n) || n <= 0) return;
    onSetWeight(weekKey, Math.round(n * 10) / 10);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  const allEmpty = weight.count === 0 && musclePts.length === 0 && fatPts.length === 0;

  /** Khối biểu đồ: tiêu đề riêng, thang bên phải, ô hiện tại + thay đổi. */
  const block = (
    metric: Metric,
    pts: { key: string; label: string; kg: number; delta: number | null }[],
    emptyText: string,
    scale: string,
  ) => {
    const cfg = METRICS[metric];
    const chart = pts.length > 0 ? buildChart(pts) : null;
    const current = pts.length > 0 ? pts[pts.length - 1].kg : null;
    const change =
      pts.length > 1 ? Math.round((pts[pts.length - 1].kg - pts[0].kg) * 10) / 10 : pts.length === 1 ? 0 : null;
    // Tốt hay xấu phụ thuộc chỉ số: cân/mỡ giảm là tốt, %cơ tăng là tốt.
    const good = change != null && change !== 0 && (cfg.lowerIsBetter ? change < 0 : change > 0);
    const bad = change != null && change !== 0 && !good;

    return (
      <section className="starbox" key={metric}>
        <div className="starbox-head">
          <h3 className="starbox-title" style={{ color: cfg.color }}>
            {cfg.title}
          </h3>
          {chart && (
            <span className="starbox-scale">
              {chart.min}–{chart.max} {cfg.unit} · {scale}
            </span>
          )}
        </div>
        <ChartBox chart={chart} color={cfg.color} emptyText={emptyText} id={metric} />
        {current != null && (
          <div className="starbox-stats">
            <span>
              {STR.stats.now} <strong>{current}</strong> {cfg.unit}
            </span>
            <span className={good ? 'down' : bad ? 'up' : ''}>
              {STR.stats.change} <strong>{change! > 0 ? '+' : ''}{change}</strong> {cfg.unit}
            </span>
          </div>
        )}
      </section>
    );
  };

  return (
    <section className="card stats-card">
      <h2 className="card-title">{STR.stats.title}</h2>
      <p className="muted stats-hint">{STR.stats.hint}</p>

      {/* Tổng quan + cân nặng đổi theo 7/30 ngày; %cơ và %mỡ lấy từ InBody nên chỉ theo tháng */}
      <div className="stats-range" role="tablist" aria-label={STR.stats.title}>
        {(['week', 'month'] as StatsRange[]).map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={range === r}
            className={`stats-range-btn${range === r ? ' active' : ''}`}
            onClick={() => setRange(r)}
          >
            {r === 'week' ? STR.stats.rangeWeek : STR.stats.rangeMonth}
          </button>
        ))}
      </div>

      <OverviewSection store={store} todayKey={todayKey} range={range} />

      <h3 className="stats-section">{STR.overview.bodyTitle}</h3>
      {allEmpty ? (
        <div className="stats-empty">
          <p>{STR.stats.empty}</p>
          <p className="muted">{STR.stats.emptyHint}</p>
        </div>
      ) : (
        <>
          {block(
            'kg',
            weight.points,
            STR.stats.empty,
            range === 'week' ? STR.stats.scaleWeight : STR.stats.scaleMonth,
          )}
          {block('muscle', musclePts, STR.stats.emptyMuscle, STR.stats.scaleMonth)}
          {block('fat', fatPts, STR.stats.emptyFat, STR.stats.scaleMonth)}

          {trend.kind !== 'none' && (
            <div className={`stats-trend ${trend.kind}`}>
              <div className="stats-trend-head">
                <span>{STR.stats.trend}</span>
                <strong>{TREND_TEXT[trend.kind]}</strong>
                {trend.perWeek != null && (
                  <em>
                    {trend.perWeek} {STR.stats.perWeek}
                  </em>
                )}
              </div>
              <p>{TREND_ADVICE[trend.kind]}</p>
            </div>
          )}

          {weight.current != null && (
            <div className={`stats-goal${reached ? ' done' : ''}`}>
              <span>
                {STR.stats.goal} <strong>{goal} kg</strong>
              </span>
              {reached ? (
                <strong>{STR.stats.reached}</strong>
              ) : (
                <span>
                  {STR.stats.toGoal} <strong>{toGo} kg</strong>
                </span>
              )}
            </div>
          )}

          {weight.count > 0 && (
            <>
              <button
                type="button"
                className="stats-toggle"
                onClick={() => setShowTable((v) => !v)}
                aria-expanded={showTable}
              >
                {showTable ? STR.stats.hideTable : STR.stats.showTable}
              </button>

              {showTable && (
                <div className="stats-table">
                  <div className="stats-row stats-head">
                    <span>{range === 'week' ? STR.stats.tableWeek : STR.stats.tableMonth}</span>
                    <span>{STR.stats.tableKg}</span>
                    <span>{STR.stats.tableDelta}</span>
                  </div>
                  {[...weight.points].reverse().map((p) => (
                    <div className="stats-row" key={p.key}>
                      <span>{range === 'week' ? fmtDate(p.key) : p.label}</span>
                      <span>{p.kg} kg</span>
                      <span className={`stats-delta ${deltaClass(p.delta)}`}>
                        {deltaText(p.delta)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Nhiệm vụ hệ thống -> cân nặng: thâm hụt thực tế từ calo ăn, so với cân thật */}
      <section className="starbox task-impact">
        <div className="starbox-head">
          <h3 className="starbox-title">{STR.stats.impactTitle}</h3>
          <span className="starbox-scale">{STR.stats.impactRange(impact.days)}</span>
        </div>
        {impact.logged === 0 && impact.avgSteps === 0 ? (
          <p className="muted task-impact-empty">{STR.stats.impactEmpty}</p>
        ) : (
          <>
            <div className="task-impact-grid">
              <span>
                {STR.stats.impactPassed}
                <strong>
                  {impact.passed}/{impact.logged}
                </strong>
              </span>
              <span>
                {STR.stats.impactDeficit}
                <strong className={impact.deficit >= 0 ? 'down' : 'up'}>
                  {impact.deficit > 0 ? '−' : impact.deficit < 0 ? '+' : ''}
                  {Math.abs(impact.deficit).toLocaleString('vi-VN')} kcal
                </strong>
              </span>
              <span>
                {STR.stats.impactExpected}
                <strong className={impact.expectedKg <= 0 ? 'down' : 'up'}>{fmtKg(impact.expectedKg)}</strong>
              </span>
              <span>
                {STR.stats.impactActual}
                <strong className={impact.actualKg == null ? '' : impact.actualKg <= 0 ? 'down' : 'up'}>
                  {impact.actualKg == null ? '—' : fmtKg(impact.actualKg)}
                </strong>
              </span>
              <span>
                {STR.stats.impactSteps}
                <strong>{impact.avgSteps.toLocaleString('vi-VN')}</strong>
              </span>
              <span>
                {STR.stats.impactStepDays(impact.stepGoal)}
                <strong>
                  {impact.stepDays}/{impact.days}
                </strong>
              </span>
            </div>
            <p className="muted task-impact-note">
              {STR.stats.impactNote(impact.expectedKg, impact.actualKg)}
            </p>
          </>
        )}
      </section>

      <BodyShapeCard checks={store.bodyChecks} heightCm={store.settings.heightCm} gender={store.settings.gender} />

      <div className="stats-log">
        <span className="stats-log-label">
          {STR.stats.logTitle} · {fmtDate(weekKey)}
        </span>
        <div className="stats-log-row">
          <input
            type="number"
            step="0.1"
            inputMode="decimal"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={STR.stats.logPlaceholder}
            aria-label={STR.stats.logTitle}
          />
          <button type="button" className="btn btn-primary" onClick={save}>
            {saved ? STR.stats.logSaved : STR.stats.logSave}
          </button>
        </div>
      </div>
    </section>
  );
}

export default memo(StatsCard);
