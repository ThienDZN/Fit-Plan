import { describe, expect, it } from 'vitest';
import { addDays } from '../core/dates';
import { legacyStreakCrystals, rescuableDay, streakBonus, streakClaimable, streakOf } from '../core/summary';
import {
  SHOP_ITEMS,
  STREAK_SKIN,
  buy,
  eventDaysLeft,
  eventPhase,
  grantStreakSkin,
  streakSkinProgress,
  rescueStreak,
  canBuy,
  crystalBalance,
  claimStreak,
  crystalsForDay,
  isEquipped,
  toggleEquip,
} from '../core/shop';
import type { Day, Store } from '../core/types';
import { emptyStore, migrate } from '../storage/storage';

const day = (partial: Partial<Day> = {}): Day => ({
  work: true,
  eat: 1800,
  sugar: 0,
  oil: 'none',
  prot: 160,
  res: 'ok',
  reason: '',
  steps: 0,
  ss: [{ a: 1, min: 60, lv: 1 }],
  ...partial,
});

function richStore(days: number): Store {
  const s = emptyStore();
  for (let i = 1; i <= days; i++) s.days[`2026-10-${String(i).padStart(2, '0')}`] = day({ steps: 7000 });
  return s;
}

describe('tinh thạch không gian', () => {
  it('mỗi nhiệm vụ hoàn thành +1–3, chưa chốt thì 0', () => {
    const s = emptyStore();
    const k = '2026-11-10';
    // tập 3 + ăn dưới tiêu hao 3 + protein 2 + đường 2 + dầu mỡ 1 = 11; thiếu bước chân.
    expect(crystalsForDay(s, k, day())).toBe(11);
    expect(crystalsForDay(s, k, day({ steps: 6000 }))).toBe(13);
    // Kết quả 'fail' vẫn được thưởng phần nhiệm vụ đã làm.
    expect(crystalsForDay(s, k, day({ res: 'fail', steps: 6000, prot: 0 }))).toBe(11);
    expect(crystalsForDay(s, k, day({ res: null, steps: 9000 }))).toBe(0);
  });

  it('số dư = kiếm được − đã tiêu; sửa ngày không cộng thưởng hai lần', () => {
    // 20 ngày đủ 6 nhiệm vụ: 20 × 13 = 260. Thưởng chuỗi phải bấm nhận, không tự cộng.
    const s = richStore(20);
    expect(crystalBalance(s)).toBe(260);
    s.shop = buy(s.shop, 'voice-radar', '2026-11-10', 1); // 100
    expect(crystalBalance(s)).toBe(160);
    s.days['2026-10-01'] = { ...s.days['2026-10-01'], res: 'ok' };
    expect(crystalBalance(s)).toBe(160);
  });

  it('giảm giá: mọi món ngoài mục Vật phẩm giá 100–200, vé giữ giá cũ', () => {
    for (const item of SHOP_ITEMS.filter((i) => i.kind !== 'ticket')) {
      expect(item.price, item.id).toBeGreaterThanOrEqual(100);
      expect(item.price, item.id).toBeLessThanOrEqual(200);
    }
    expect(SHOP_ITEMS.find((i) => i.id === 'ticket-streak')?.price).toBe(450);
    // Vé cập nhật cơ thể đã bỏ (cập nhật được bất cứ lúc nào).
    expect(SHOP_ITEMS.find((i) => i.id === 'ticket-body')).toBeUndefined();
  });

  it('không đủ tiền / đã có thì không mua được', () => {
    const s = richStore(12); // 156
    expect(canBuy(s, 'skin-thunder', '2026-11-10')).toBe('funds');
    s.shop = buy(s.shop, 'voice-radar', '2026-11-10', 1);
    expect(canBuy(s, 'voice-radar', '2026-11-10')).toBe('owned');
  });

  it('mua âm thanh/skin tự trang bị, chỉ dùng một món mỗi loại; hiệu ứng bật nhiều cái', () => {
    let shop = buy(emptyStore().shop, 'skin-ember', 'd', 1);
    shop = buy(shop, 'skin-frost', 'd', 2);
    expect(shop.equipped.skin).toBe('skin-frost');
    shop = toggleEquip(shop, 'skin-ember', true);
    expect(isEquipped(shop, 'skin-ember')).toBe(true);
    expect(isEquipped(shop, 'skin-frost')).toBe(false);
    shop = buy(buy(shop, 'fx-burst', 'd', 3), 'fx-trail', 'd', 4);
    expect(shop.equipped.effects).toEqual(['fx-burst', 'fx-trail']);
    shop = toggleEquip(shop, 'fx-burst', false);
    expect(shop.equipped.effects).toEqual(['fx-trail']);
  });

  it('vé cứu chuỗi: không đủ tinh thạch thì chặn; đã mua trong tháng thì chờ tháng sau; giữ tối đa 1 vé', () => {
    const s = richStore(31); // < 450 tinh thạch
    expect(canBuy(s, 'ticket-streak', '2026-11-10')).toBe('funds');
    s.shop = { ...s.shop, purchases: [...s.shop.purchases, { id: 'ticket-streak', price: 0, date: '2026-11-10', ts: 1 }] };
    expect(canBuy(s, 'ticket-streak', '2026-11-28')).toBe('monthly');
    s.shop = { ...s.shop, streakTickets: 1 };
    expect(canBuy(s, 'ticket-streak', '2026-12-02')).toBe('holding');
  });

  it('dữ liệu cũ không có shop thì tạo shop rỗng', () => {
    const m = migrate({ days: {} }, '2026-11-11');
    expect(m.shop).toEqual({
      purchases: [],
      owned: [],
      equipped: { effects: [] },
      tickets: 0,
      streakTickets: 0,
      streakSaves: [],
      streakClaims: {},
      legacy: { until: '2026-11-11', crystals: 0 },
    });
  });

  it('nâng cấp từ bản cũ giữ nguyên số dư tinh thạch', () => {
    // Bản 3.x: 20 ngày × (10 + 5) + thưởng chuỗi tự cộng 12 = 312, đã tiêu 150 -> 162.
    const old = JSON.parse(JSON.stringify(richStore(20))) as Record<string, unknown>;
    old.schemaVersion = 2;
    old.shop = {
      purchases: [{ id: 'voice-radar', price: 150, date: '2026-10-25', ts: 1 }],
      owned: ['voice-radar'],
      equipped: { voice: 'voice-radar', effects: [] },
      tickets: 0,
      streakTickets: 0,
      streakSaves: [],
    };
    const m = migrate(old, '2026-11-11');
    expect(m.shop.legacy).toEqual({ until: '2026-11-11', crystals: 312 });
    expect(crystalBalance(m)).toBe(162);
    // Mở lại lần sau (đã là bản mới) không tính lại.
    const again = migrate(JSON.parse(JSON.stringify(m)), '2026-12-01');
    expect(crystalBalance(again)).toBe(162);
  });

  it('gỡ món có sẵn mà chưa từng mua, giữ món đã mua', () => {
    const m = migrate(
      {
        shop: {
          purchases: [{ id: 'skin-ember', price: 280, date: '2026-11-01', ts: 1 }],
          owned: ['skin-ember', 'skin-cyber', 'skin-xianxia'],
          equipped: { skin: 'skin-cyber', effects: [] },
        },
      },
      '2026-11-11',
    );
    expect(m.shop.owned).toEqual(['skin-ember']);
    expect(m.shop.equipped.skin).toBeUndefined();
  });
});

const train = (): Day => day({ ss: [{ a: 1, min: 60, lv: 1 }], res: null });

function trainedRun(from: string, n: number, s: Store = emptyStore()): Store {
  const [y, m, d] = from.split('-').map(Number);
  for (let i = 0; i < n; i++) {
    const dt = new Date(y, m - 1, d + i);
    const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    s.days[k] = train();
  }
  return s;
}

describe('thưởng chuỗi và vé cứu chuỗi', () => {
  it('chuỗi 0–9: +0; 10: +1; … 50 trở lên: +5 mỗi ngày', () => {
    expect([0, 9, 10, 19, 20, 49, 50, 80].map(streakBonus)).toEqual([0, 0, 1, 1, 2, 4, 5, 5]);
  });

  it('luật cũ: cộng dồn thưởng theo độ dài chuỗi từng ngày (chỉ dùng khi nâng cấp)', () => {
    // 12 ngày tập liền: ngày 10, 11, 12 mỗi ngày +1.
    expect(legacyStreakCrystals(trainedRun('2026-10-01', 12), '2026-11-01')).toBe(3);
  });

  it('thưởng chuỗi bấm nhận mỗi ngày một lần', () => {
    const s = trainedRun('2026-10-01', 12);
    expect(streakClaimable(s, '2026-10-12')).toBe(1);
    const before = crystalBalance(s);
    s.shop = claimStreak(s, '2026-10-12')!;
    expect(crystalBalance(s)).toBe(before + 1);
    expect(streakClaimable(s, '2026-10-12')).toBe(0);
    expect(claimStreak(s, '2026-10-12')).toBeNull();
    // Chuỗi dưới 10 ngày: chưa có gì để nhận.
    expect(streakClaimable(trainedRun('2026-10-01', 5), '2026-10-05')).toBe(0);
  });

  it('vé cứu chuỗi: mỗi tháng 1 vé, giữ tối đa 1 vé, giá ~1 tháng nhiệm vụ', () => {
    const s = richStore(31); // 403
    s.shop = { ...s.shop, legacy: { until: '', crystals: 100 } };
    expect(canBuy(s, 'ticket-streak', '2026-11-10')).toBeNull();
    s.shop = buy(s.shop, 'ticket-streak', '2026-11-10', 1);
    expect(s.shop.streakTickets).toBe(1);
    expect(canBuy(s, 'ticket-streak', '2026-12-02')).toBe('holding');
    expect(canBuy(s, 'ticket-streak', '2026-11-20')).toBe('monthly');
  });

  it('ngày bỏ trống gần đây cứu được, cứu xong chuỗi nối lại', () => {
    const s = trainedRun('2026-11-01', 5); // 1..5 tập, 6 bỏ trống, 7 tập
    s.days['2026-11-07'] = train();
    expect(streakOf(s, '2026-11-07').current).toBe(1);
    expect(rescuableDay(s, '2026-11-07')).toBe('2026-11-06');
    s.shop = { ...s.shop, streakTickets: 1 };
    s.shop = rescueStreak(s.shop, '2026-11-06')!;
    expect(s.shop.streakTickets).toBe(0);
    expect(streakOf(s, '2026-11-07').current).toBe(6);
    expect(rescuableDay(s, '2026-11-07')).toBeNull();
  });

  it('chuỗi đứt quá 2 ngày trước thì không cứu được nữa', () => {
    const s = trainedRun('2026-11-01', 5);
    s.days['2026-11-07'] = train();
    s.days['2026-11-08'] = train();
    s.days['2026-11-09'] = train();
    expect(rescuableDay(s, '2026-11-09')).toBeNull();
  });
});

describe('sự kiện nhận skin Nhãn Thần Đại Dương (4/12 12:00 → hết 14/12)', () => {
  const at = (key: string, h = 15) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, h, 0, 0);
  };
  /** Store có các ngày chốt liên tiếp từ `from` tới `to` (khoá YYYY-MM-DD). */
  const withDays = (from: string, to: string): Store => {
    const s = emptyStore();
    for (let k = from; k <= to; k = addDays(k, 1)) s.days[k] = day();
    return s;
  };

  it('mốc giờ: trước 12:00 ngày 4/12 là sắp mở, tới hết ngày 14/12 là đang diễn ra', () => {
    expect(eventPhase(at('2026-12-03', 23))).toBe('upcoming');
    expect(eventPhase(at('2026-12-04', 11))).toBe('upcoming');
    expect(eventPhase(at('2026-12-04', 12))).toBe('live');
    expect(eventPhase(at('2026-12-14', 23))).toBe('live');
    expect(eventPhase(at('2026-12-15', 0))).toBe('ended');
    expect(eventDaysLeft('2026-12-04')).toBe(11);
    expect(eventDaysLeft('2026-12-14')).toBe(1);
  });

  it('chưa mở: chưa tính chuỗi dù đang có chuỗi dài; trong sự kiện không mua được', () => {
    const s = withDays('2026-11-01', '2026-12-03');
    const p = streakSkinProgress(s, '2026-12-03', at('2026-12-03', 20));
    expect(p).toMatchObject({ phase: 'upcoming', current: 0, ready: false });
    expect(canBuy(richStore(25), STREAK_SKIN.id, '2026-12-05', at('2026-12-05'))).toBe('streak');
    expect(canBuy(richStore(25), STREAK_SKIN.id, '2026-12-03', at('2026-12-03'))).toBe('streak');
  });

  it('chuỗi chỉ tính từ ngày 4/12, ngày trước đó không cộng dồn', () => {
    const s = withDays('2026-11-20', '2026-12-08'); // chuỗi dài nhưng sự kiện mới 5 ngày (4–8)
    const p = streakSkinProgress(s, '2026-12-08', at('2026-12-08'));
    expect(p.current).toBe(5);
    expect(p.ready).toBe(false);
  });

  it('đủ 10 ngày liên tiếp trong sự kiện thì ready', () => {
    const s = withDays('2026-12-04', '2026-12-13');
    const p = streakSkinProgress(s, '2026-12-13', at('2026-12-13'));
    expect(p).toMatchObject({ current: 10, ready: true, phase: 'live' });
  });

  it('đứt chuỗi trong sự kiện thì mất tiến độ (chuỗi về lại từ đầu)', () => {
    const s = withDays('2026-12-04', '2026-12-08');
    s.days['2026-12-10'] = day(); // bỏ 9/12
    s.days['2026-12-11'] = day();
    const p = streakSkinProgress(s, '2026-12-11', at('2026-12-11'));
    expect(p.current).toBe(2);
    expect(p.ready).toBe(false);
  });

  it('hết sự kiện mà chưa đủ thì không nhận được, skin quay lại shop với giá thường', () => {
    const s = withDays('2026-12-04', '2026-12-12'); // 9 ngày
    const p = streakSkinProgress(s, '2026-12-14', at('2026-12-15', 9));
    expect(p).toMatchObject({ phase: 'ended', ready: false, daysLeft: 0 });
    const rich = richStore(25);
    expect(canBuy(rich, STREAK_SKIN.id, '2026-12-16', at('2026-12-16'))).toBeNull();
  });

  it('trao skin: sở hữu, tự trang bị, lịch sử giá 0, không trừ tinh thạch, không nhân đôi, giữ khi đứt chuỗi', () => {
    const s = withDays('2026-12-04', '2026-12-13');
    const before = crystalBalance(s);
    s.shop = grantStreakSkin(s.shop, '2026-12-13', 5);
    expect(s.shop.owned).toContain(STREAK_SKIN.id);
    expect(isEquipped(s.shop, STREAK_SKIN.id)).toBe(true);
    expect(s.shop.purchases.at(-1)).toMatchObject({ id: STREAK_SKIN.id, price: 0 });
    expect(crystalBalance(s)).toBe(before);
    expect(grantStreakSkin(s.shop, '2026-12-13', 6)).toBe(s.shop);
    const p = streakSkinProgress(s, '2026-12-20', at('2026-12-20'));
    expect(p.owned).toBe(true);
    expect(p.ready).toBe(false);
    expect(canBuy(s, STREAK_SKIN.id, '2026-12-20', at('2026-12-20'))).toBe('owned');
  });
});
