import { describe, expect, it } from 'vitest';
import { RANKS, rankFor } from '../core/rank';
import { RANK_PALETTES } from '../components/rankPalette';

describe('rankFor', () => {
  it('12.999 kcal -> Jellyfish; 13.000 kcal -> Silverfin', () => {
    expect(rankFor(12999).current.name).toBe('Jellyfish');
    expect(rankFor(13000).current.name).toBe('Silverfin');
  });

  it('0 kcal -> Plankton; đủ mốc cuối -> Leviathan không có rank kế', () => {
    expect(rankFor(0).current.name).toBe('Plankton');
    const top = rankFor(140000);
    expect(top.current.name).toBe('Leviathan');
    expect(top.next).toBeNull();
  });
});

describe('RANKS', () => {
  it('8 rank, mốc kcal tăng dần, key giữ nguyên bản cũ để dữ liệu đã lưu không lệch', () => {
    expect(RANKS.map((r) => r.key)).toEqual(['dong', 'bac', 'vang', 'bachkim', 'kimcuong', 'tinhanh', 'caothu', 'chientuong']);
    expect(RANKS.map((r) => r.minKcal)).toEqual([...RANKS.map((r) => r.minKcal)].sort((a, b) => a - b));
  });

  it('mỗi rank có tên và danh hiệu tiếng Anh; bảng màu cùng tên', () => {
    for (const [i, r] of RANKS.entries()) {
      expect(r.name).toMatch(/^[A-Za-z ]+$/);
      expect(r.title.length).toBeGreaterThan(r.name.length - 1);
      expect(RANK_PALETTES[i].name).toBe(r.name);
    }
  });
});
