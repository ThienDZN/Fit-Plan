import { DEFAULTS } from '../config';
import { smmPct } from './bodyCheck';
import { monthlyWeights, weeklyWeights, type MonthlyWeight, type WeeklyWeight } from './energy';
import type { BodyCheck } from './types';

/**
 * Số liệu cho trang Thống kê: biểu đồ cân nặng theo tuần/tháng,
 * đà giảm và dự báo về đích. Thuần tính toán, không phụ thuộc UI.
 */

export type StatsRange = 'week' | 'month';

/** Một điểm trên biểu đồ. */
export interface Point {
  /** Khóa kỳ: 'YYYY-MM-DD' (tuần) hoặc 'YYYY-MM' (tháng). */
  key: string;
  /** Nhãn ngắn hiện dưới trục, ví dụ '26/10' hoặc 'T10'. */
  label: string;
  kg: number;
  /** Chênh so với điểm trước (âm = giảm). */
  delta: number | null;
}

/** Toạ độ đã quy về hệ 0..100 để vẽ bằng viewBox. */
export interface Plotted extends Point {
  x: number;
  y: number;
  /** Bán kính chấm, để chấm đầu/cuối to hơn. */
  r: number;
}

export interface Chart {
  points: Plotted[];
  /** Đường polyline, dạng 'x,y x,y'. */
  line: string;
  /** Vùng tô dưới đường, dạng path. */
  area: string;
  min: number;
  max: number;
  /** Có đủ điểm để vẽ đường chưa (1 điểm thì chỉ vẽ chấm). */
  enough: boolean;
}

export interface Stats {
  range: StatsRange;
  points: Point[];
  chart: Chart;
  /** Cân mới nhất. */
  current: number | null;
  /** Cân đầu kỳ có số liệu. */
  first: number | null;
  /** Tổng thay đổi từ đầu kỳ (âm = giảm). */
  change: number | null;
  /** Mức giảm trung bình mỗi tuần, dương = giảm. */
  avgPerWeek: number | null;
  /** Kỳ giảm mạnh nhất. */
  best: Point | null;
  /** Số kỳ có số liệu. */
  count: number;
}

/** Nhãn ngắn cho tuần: '26/10'. */
function weekLabel(weekKey: string): string {
  const [, m, d] = weekKey.split('-');
  return `${Number(d)}/${Number(m)}`;
}

/** Nhãn ngắn cho tháng: 'T10'. */
function monthLabel(monthKey: string): string {
  return `T${Number(monthKey.slice(5, 7))}`;
}

function toPoints(range: StatsRange, weights: Record<string, number>): Point[] {
  if (range === 'month') {
    return monthlyWeights(weights).map((m: MonthlyWeight) => ({
      key: m.monthKey,
      label: monthLabel(m.monthKey),
      kg: m.kg,
      delta: m.delta,
    }));
  }
  return weeklyWeights(weights).map((w: WeeklyWeight) => ({
    key: w.weekKey,
    label: weekLabel(w.weekKey),
    kg: w.kg,
    delta: w.delta,
  }));
}

/**
 * Quy danh sách cân nặng thành toạ độ vẽ được.
 * Trục y đảo (kg lớn nằm trên) và nới biên 8% để đường không dính mép.
 */
export function buildChart(points: Point[], width = 100, height = 100): Chart {
  if (points.length === 0) {
    return { points: [], line: '', area: '', min: 0, max: 0, enough: false };
  }

  const values = points.map((p) => p.kg);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  // Khi mọi điểm bằng nhau, tạo khoảng giả để đường nằm giữa
  const span = rawMax - rawMin || 1;
  const pad = span * 0.08;
  const min = rawMin - pad;
  const max = rawMax + pad;

  const n = points.length;
  const stepX = n > 1 ? width / (n - 1) : 0;

  const plotted: Plotted[] = points.map((p, i) => ({
    ...p,
    x: n > 1 ? i * stepX : width / 2,
    y: height - ((p.kg - min) / (max - min)) * height,
    r: i === 0 || i === n - 1 ? 2.6 : 1.8,
  }));

  const line = plotted.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
  const first = plotted[0];
  const last = plotted[n - 1];
  const area =
    n > 1
      ? `M ${first.x.toFixed(2)},${height} L ${plotted
          .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
          .join(' L ')} L ${last.x.toFixed(2)},${height} Z`
      : '';

  return {
    points: plotted,
    line,
    area,
    min: Math.round(rawMin * 10) / 10,
    max: Math.round(rawMax * 10) / 10,
    enough: n > 1,
  };
}

/** Tính toàn bộ số liệu cho một khoảng thời gian. */
export function statsFor(weights: Record<string, number>, range: StatsRange): Stats {
  const points = toPoints(range, weights);
  const chart = buildChart(points);
  const count = points.length;
  const current = count > 0 ? points[count - 1].kg : null;
  const first = count > 0 ? points[0].kg : null;
  const change = current != null && first != null ? Math.round((current - first) * 10) / 10 : null;

  // Số tuần giữa điểm đầu và điểm cuối, để suy ra tốc độ trung bình
  let avgPerWeek: number | null = null;
  if (count > 1 && change != null) {
    const ms = new Date(points[count - 1].key).getTime() - new Date(points[0].key).getTime();
    const weeks = ms / (7 * 24 * 3600 * 1000);
    if (weeks > 0) avgPerWeek = Math.round((-change / weeks) * 100) / 100;
  }

  const best =
    points
      .filter((p) => p.delta != null && p.delta < 0)
      .sort((a, b) => (a.delta ?? 0) - (b.delta ?? 0))[0] ?? null;

  return { range, points, chart, current, first, change, avgPerWeek, best, count };
}

export type TrendKind = 'faster' | 'slower' | 'onTrack' | 'flat' | 'up' | 'none';

export interface Trend {
  kind: TrendKind;
  /** Tốc độ giảm thực tế gần đây, kg/tuần (dương = giảm). */
  perWeek: number | null;
}

/**
 * Đánh giá đà giảm 2 tuần gần nhất so với tốc độ kế hoạch.
 * `plannedPerWeek` lấy từ mức thâm hụt đang đặt.
 */
export function trendOf(weights: Record<string, number>, plannedPerWeek: number): Trend {
  const list = weeklyWeights(weights);
  if (list.length < 2) return { kind: 'none', perWeek: null };

  const recent = list.slice(-3);
  const first = recent[0];
  const last = recent[recent.length - 1];
  const weeks =
    (new Date(last.weekKey).getTime() - new Date(first.weekKey).getTime()) /
    (7 * 24 * 3600 * 1000);
  if (!(weeks > 0)) return { kind: 'none', perWeek: null };

  const perWeek = Math.round(((first.kg - last.kg) / weeks) * 100) / 100;

  if (perWeek < -0.05) return { kind: 'up', perWeek };
  if (Math.abs(perWeek) <= 0.05) return { kind: 'flat', perWeek };
  if (!(plannedPerWeek > 0)) return { kind: 'onTrack', perWeek };
  if (perWeek > plannedPerWeek * 1.3) return { kind: 'faster', perWeek };
  if (perWeek < plannedPerWeek * 0.7) return { kind: 'slower', perWeek };
  return { kind: 'onTrack', perWeek };
}

/**
 * Một chỉ số đo được vẽ trên biểu đồ riêng.
 * 'kg' lấy từ cân nặng theo tuần, hai chỉ số còn lại lấy từ bản ghi InBody theo tháng.
 */
export type Metric = 'kg' | 'muscle' | 'fat';

export interface MetricConfig {
  key: Metric;
  /** Tiêu đề biểu đồ. */
  title: string;
  /** Đơn vị hiện cạnh số liệu. */
  unit: string;
  /** Tên ngắn dùng ở ô tóm tắt. */
  short: string;
  /** Màu đường vẽ, dạng CSS. */
  color: string;
  /** Giá trị thấp hơn là tốt hơn (cân nặng, mỡ) hay cao hơn là tốt (cơ). */
  lowerIsBetter: boolean;
}

export const METRICS: Record<Metric, MetricConfig> = {
  kg: {
    key: 'kg',
    title: 'Cân nặng',
    unit: 'kg',
    short: 'cân nặng',
    color: 'var(--c-orange)',
    lowerIsBetter: true,
  },
  muscle: {
    key: 'muscle',
    title: 'Tỉ lệ cơ',
    unit: '%',
    short: '% cơ',
    color: 'var(--c-cyan)',
    lowerIsBetter: false,
  },
  fat: {
    key: 'fat',
    title: 'Tỉ lệ mỡ',
    unit: '%',
    short: '% mỡ',
    color: 'var(--c-alien)',
    lowerIsBetter: true,
  },
};

/** Lấy số liệu %cơ và %mỡ từ các bản ghi InBody, sắp xếp tăng dần theo tháng. */
export function bodySeries(checks: Record<string, BodyCheck>, metric: Exclude<Metric, 'kg'>): Point[] {
  return Object.entries(checks)
    .filter(([, c]) => c != null)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mKey, c], i, arr) => {
      const value = metric === 'muscle' ? smmPct(c) : Math.round(c.fatPct * 10) / 10;
      const prev =
        i === 0
          ? null
          : (() => {
              const p = arr[i - 1][1];
              return metric === 'muscle' ? smmPct(p) : Math.round(p.fatPct * 10) / 10;
            })();
      return {
        key: mKey,
        label: mKey.length >= 10 ? `${Number(mKey.slice(8, 10))}/${Number(mKey.slice(5, 7))}` : `T${Number(mKey.slice(5, 7))}`,
        kg: value,
        delta: prev == null || value <= 0 ? null : Math.round((value - prev) * 10) / 10,
      };
    })
    .filter((p) => p.kg > 0);
}

/** Số kg mỡ tương ứng lượng calo thâm hụt, dùng cho phần tóm tắt. */
export function fatFromKcal(kcal: number): number {
  return Math.round((kcal / DEFAULTS.kcalPerKg) * 100) / 100;
}
