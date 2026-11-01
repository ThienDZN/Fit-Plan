import { describe, expect, it } from 'vitest';
import { monthlyWeights } from '../core/energy';
import { buildChart, bodySeries, fatFromKcal, METRICS, statsFor, trendOf } from '../core/stats';
import type { BodyCheck } from '../core/types';

const W = {
  '2026-09-28': 80.4,
  '2026-10-05': 80,
  '2026-10-12': 79.5,
  '2026-10-19': 79,
  '2026-10-26': 78.4,
};

describe('gộp cân nặng theo tháng', () => {
  it('lấy trung bình các tuần trong tháng', () => {
    const list = monthlyWeights({
      '2026-09-07': 81.2,
      '2026-09-21': 80.8,
      '2026-10-05': 80,
      '2026-10-26': 78.4,
    });
    expect(list.map((m) => m.monthKey)).toEqual(['2026-09', '2026-10']);
    expect(list[0].kg).toBe(81); // (81.2 + 80.8) / 2
    expect(list[1].kg).toBe(79.2); // (80 + 78.4) / 2
    expect(list[0].weeks).toBe(2);
  });

  it('chênh lệch so với tháng trước', () => {
    const list = monthlyWeights({ '2026-09-07': 81, '2026-10-05': 80 });
    expect(list[0].delta).toBeNull();
    expect(list[1].delta).toBe(-1);
  });

  it('bỏ qua giá trị không hợp lệ', () => {
    const list = monthlyWeights({ '2026-10-05': 80, '2026-10-12': Number.NaN, '2026-10-19': 0 });
    expect(list).toHaveLength(1);
    expect(list[0].weeks).toBe(1);
  });

  it('không có dữ liệu thì trả mảng rỗng', () => {
    expect(monthlyWeights({})).toEqual([]);
  });
});

describe('số liệu thống kê', () => {
  it('theo tuần lấy đúng điểm đầu/cuối và tổng thay đổi', () => {
    const s = statsFor(W, 'week');
    expect(s.count).toBe(5);
    expect(s.first).toBe(80.4);
    expect(s.current).toBe(78.4);
    expect(s.change).toBe(-2);
  });

  it('tốc độ trung bình mỗi tuần', () => {
    const s = statsFor(W, 'week');
    // 2 kg trong 4 tuần → 0.5 kg/tuần (dương = đang giảm)
    expect(s.avgPerWeek).toBe(0.5);
  });

  it('tìm kỳ giảm mạnh nhất', () => {
    const s = statsFor(W, 'week');
    expect(s.best?.key).toBe('2026-10-26');
    expect(s.best?.delta).toBe(-0.6);
  });

  it('theo tháng gộp đúng số điểm', () => {
    const s = statsFor(W, 'month');
    expect(s.count).toBe(2); // tháng 9 và tháng 10
    expect(s.points.map((p) => p.label)).toEqual(['T9', 'T10']);
  });

  it('chưa có dữ liệu thì mọi số là null', () => {
    const s = statsFor({}, 'week');
    expect(s.count).toBe(0);
    expect(s.current).toBeNull();
    expect(s.change).toBeNull();
    expect(s.avgPerWeek).toBeNull();
    expect(s.best).toBeNull();
  });

  it('một điểm thì chưa đủ vẽ đường', () => {
    const s = statsFor({ '2026-10-26': 78 }, 'week');
    expect(s.chart.enough).toBe(false);
    expect(s.chart.points).toHaveLength(1);
    expect(s.avgPerWeek).toBeNull();
  });

  it('nhiều tuần thì đủ vẽ đường', () => {
    expect(statsFor(W, 'week').chart.enough).toBe(true);
  });
});

describe('toạ độ biểu đồ', () => {
  it('kg lớn nằm trên (y nhỏ)', () => {
    const c = buildChart([
      { key: 'a', label: 'a', kg: 80, delta: null },
      { key: 'b', label: 'b', kg: 78, delta: -2 },
    ]);
    expect(c.points[0].y).toBeLessThan(c.points[1].y);
  });

  it('trải đều theo trục x', () => {
    const c = buildChart(
      [
        { key: 'a', label: 'a', kg: 80, delta: null },
        { key: 'b', label: 'b', kg: 79, delta: -1 },
        { key: 'c', label: 'c', kg: 78, delta: -1 },
      ],
      100,
      100,
    );
    expect(c.points.map((p) => p.x)).toEqual([0, 50, 100]);
  });

  it('mọi điểm bằng nhau vẫn vẽ được (không chia cho 0)', () => {
    const c = buildChart([
      { key: 'a', label: 'a', kg: 78, delta: null },
      { key: 'b', label: 'b', kg: 78, delta: 0 },
    ]);
    expect(Number.isFinite(c.points[0].y)).toBe(true);
    expect(Number.isFinite(c.points[1].y)).toBe(true);
    expect(c.min).toBe(78);
    expect(c.max).toBe(78);
  });

  it('danh sách rỗng trả biểu đồ rỗng', () => {
    const c = buildChart([]);
    expect(c.points).toHaveLength(0);
    expect(c.line).toBe('');
    expect(c.enough).toBe(false);
  });

  it('điểm đầu/cuối to hơn điểm giữa', () => {
    const c = buildChart([
      { key: 'a', label: 'a', kg: 80, delta: null },
      { key: 'b', label: 'b', kg: 79, delta: -1 },
      { key: 'c', label: 'c', kg: 78, delta: -1 },
    ]);
    expect(c.points[0].r).toBeGreaterThan(c.points[1].r);
    expect(c.points[2].r).toBeGreaterThan(c.points[1].r);
  });
});

describe('đánh giá đà giảm', () => {
  it('cần ít nhất 2 tuần', () => {
    expect(trendOf({ '2026-10-26': 78 }, 0.45).kind).toBe('none');
    expect(trendOf({}, 0.45).kind).toBe('none');
  });

  it('giảm nhanh hơn kế hoạch', () => {
    const t = trendOf({ '2026-10-12': 80, '2026-10-19': 79.2, '2026-10-26': 78.4 }, 0.4);
    expect(t.kind).toBe('faster');
    expect(t.perWeek).toBeCloseTo(0.8, 2);
  });

  it('giảm chậm hơn kế hoạch', () => {
    const t = trendOf({ '2026-10-12': 80, '2026-10-19': 79.9, '2026-10-26': 79.8 }, 0.5);
    expect(t.kind).toBe('slower');
  });

  it('đúng kế hoạch', () => {
    const t = trendOf({ '2026-10-19': 80, '2026-10-26': 79.6 }, 0.4);
    expect(t.kind).toBe('onTrack');
  });

  it('chững lại khi gần như không đổi', () => {
    const t = trendOf({ '2026-10-19': 80, '2026-10-26': 80 }, 0.4);
    expect(t.kind).toBe('flat');
  });

  it('đang tăng cân', () => {
    const t = trendOf({ '2026-10-19': 79, '2026-10-26': 79.8 }, 0.4);
    expect(t.kind).toBe('up');
    expect(t.perWeek).toBeLessThan(0);
  });
});

describe('quy đổi calo', () => {
  it('7700 kcal tương đương 1 kg mỡ', () => {
    expect(fatFromKcal(7700)).toBe(1);
    expect(fatFromKcal(3850)).toBe(0.5);
    expect(fatFromKcal(0)).toBe(0);
  });
});

describe('biểu đồ % cơ và % mỡ', () => {
  const check = (kg: number, smm: number, fatPct: number): BodyCheck => ({
    kg,
    smm,
    fatPct,
    bmi: 0,
    bmr: 0,
    activity: 'moderate',
    note: '',
    ts: 0,
  });

  const checks: Record<string, BodyCheck> = {
    '2026-09': check(80.6, 33.9, 22.2),
    '2026-08': check(81.8, 33.5, 23.1),
    '2026-10': check(78.4, 34.4, 21),
  };

  it('% cơ = SMM / cân nặng × 100, sắp xếp theo tháng', () => {
    const list = bodySeries(checks, 'muscle');
    expect(list.map((p) => p.key)).toEqual(['2026-08', '2026-09', '2026-10']);
    expect(list[0].kg).toBe(41); // 33.5 / 81.8 × 100 = 40.95 → 41
    expect(list[2].kg).toBe(43.9); // 34.4 / 78.4
  });

  it('% mỡ lấy đúng PBF', () => {
    const list = bodySeries(checks, 'fat');
    expect(list.map((p) => p.kg)).toEqual([23.1, 22.2, 21]);
  });

  it('chênh lệch so với tháng trước', () => {
    const list = bodySeries(checks, 'fat');
    expect(list[0].delta).toBeNull();
    expect(list[1].delta).toBe(-0.9);
    expect(list[2].delta).toBe(-1.2);
  });

  it('bỏ qua bản ghi thiếu số liệu', () => {
    const list = bodySeries({ '2026-10': check(78.4, 0, 0) }, 'muscle');
    expect(list).toHaveLength(0);
    const fat = bodySeries({ '2026-10': check(78.4, 34, 0) }, 'fat');
    expect(fat).toHaveLength(0);
  });

  it('không có bản ghi nào thì trả mảng rỗng', () => {
    expect(bodySeries({}, 'muscle')).toEqual([]);
    expect(bodySeries({}, 'fat')).toEqual([]);
  });
});

describe('cấu hình chỉ số', () => {
  it('cân và mỡ giảm là tốt, cơ tăng là tốt', () => {
    expect(METRICS.kg.lowerIsBetter).toBe(true);
    expect(METRICS.fat.lowerIsBetter).toBe(true);
    expect(METRICS.muscle.lowerIsBetter).toBe(false);
  });

  it('đúng đơn vị', () => {
    expect(METRICS.kg.unit).toBe('kg');
    expect(METRICS.muscle.unit).toBe('%');
    expect(METRICS.fat.unit).toBe('%');
  });
});
