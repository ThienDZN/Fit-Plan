import { describe, expect, it } from 'vitest';
import { prettyName, shuffle } from '../native/music';

describe('nhạc tập', () => {
  it('xáo trộn giữ đủ bài, không mất không trùng', () => {
    const list = Array.from({ length: 30 }, (_, i) => i);
    const out = shuffle(list);
    expect(out).toHaveLength(30);
    expect([...out].sort((a, b) => a - b)).toEqual(list);
    expect(list[0]).toBe(0); // không sửa mảng gốc
  });

  it('mỗi lần xáo cho thứ tự khác nhau', () => {
    const list = Array.from({ length: 20 }, (_, i) => i);
    const orders = new Set(Array.from({ length: 5 }, () => shuffle(list).join(',')));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('tên bài bỏ đuôi file và gạch dưới', () => {
    expect(prettyName('Eye_of_the_Tiger.mp3')).toBe('Eye of the Tiger');
    expect(prettyName('beat.m4a')).toBe('beat');
  });
});
