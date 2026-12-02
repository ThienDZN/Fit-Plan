import { describe, expect, it } from 'vitest';
import { detailQuestions, leadOf, mainIdeaQuestion } from '../core/comprehension';
import { splitSentences, summarize, wordCount, type Para } from '../core/summarize';

const rand = () => 0.42;

const ART: Para[] = [
  { tag: 'p', text: 'Cisco has patched a critical flaw tracked as CVE-2026-1001 that affects 4,200 firewall appliances worldwide. The bug lets remote attackers run code without a password.' },
  { tag: 'h', text: 'Who is affected' },
  { tag: 'p', text: 'Researchers at Mandiant said the attack began in March and targeted government networks in 12 countries. Attackers used a tool named Spectre to hide inside the firewall memory.' },
  { tag: 'p', text: 'Cisco released fixes on Tuesday for the ASA product line and urged customers to update within 48 hours. Microsoft also confirmed that its cloud services were not affected by the flaw.' },
  { tag: 'li', text: 'Administrators should disable the web interface until patches are installed on every device.' },
  { tag: 'p', text: 'The vulnerability received a severity score of 9.8 out of 10, which makes it one of the most serious bugs found this year. Another report from Palo Alto described a similar flaw scored 7.5.' },
];

const OTHER = [
  'A new ransomware gang has locked the networks of three hospitals across Europe this week.',
  'Google fixed a Chrome zero-day that was already being used to spy on journalists in Asia.',
  'Researchers found a malicious npm package that steals cloud keys from developer laptops.',
];

describe('summarize', () => {
  it('tách câu và đếm từ', () => {
    expect(splitSentences('First one here. Second one there! Third? Yes.')).toHaveLength(4);
    expect(wordCount('  a b   c ')).toBe(3);
  });

  it('ngắn hơn bài gốc, giữ đúng thứ tự, có câu ở đoạn đầu', () => {
    const s = summarize(ART, 3);
    expect(s.points.length).toBeLessThanOrEqual(3);
    expect(s.points.length).toBeGreaterThan(0);
    expect(s.points[0].para).toBe(0);
    const order = s.points.map((p) => p.para);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const full = ART.reduce((n, p) => n + wordCount(p.text), 0);
    expect(s.words).toBeLessThan(full);
  });

  it('bài rỗng không lỗi', () => {
    expect(summarize([]).points).toEqual([]);
  });
});

describe('câu hỏi hiểu bài', () => {
  it('câu chi tiết: 4 phương án, đáp án đúng là câu gốc, phương án sai chỉ đổi chi tiết', () => {
    const qs = detailQuestions(ART, 3, rand);
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      const right = q.options[q.answer];
      expect(ART.map((p) => p.text).join(' ')).toContain(right.replace(/…$/, ''));
      expect(q.q).toMatch(/correct according to the article/);
      expect(q.explain).toBeTruthy();
    }
  });

  it('không hỏi nghĩa từ (không có "what does … mean")', () => {
    for (const q of detailQuestions(ART, 4, rand)) expect(q.q).not.toMatch(/what does .* mean/i);
  });

  it('ý chính: cần ≥ 3 bài khác, đáp án là câu mở đầu của bài', () => {
    expect(mainIdeaQuestion(ART, OTHER.slice(0, 2), rand)).toBeNull();
    const q = mainIdeaQuestion(ART, OTHER, rand);
    expect(q).not.toBeNull();
    expect(q!.options).toHaveLength(4);
    expect(q!.options[q!.answer]).toContain('Cisco');
    expect(leadOf(ART)).toContain('Cisco');
  });
});

describe('chất lượng câu chi tiết', () => {
  const LIST: Para[] = [
    { tag: 'p', text: 'CVE-2026-1001 (CVSS score: 10.0) - A hard-coded credentials flaw that lets an unauthenticated attacker log in over SSH to the appliance.' },
    { tag: 'p', text: 'CVE-2026-1002 (CVSS score: 9.8) - A hard-coded credentials flaw that lets an unauthenticated attacker log in over SSH to the appliance.' },
    { tag: 'p', text: 'CVE-2026-1003 (CVSS score: 9.1) - A hard-coded credentials flaw that lets an unauthenticated attacker log in over SSH to the appliance.' },
    { tag: 'p', text: 'CVE-2026-1004 (CVSS score: 7.5) - A hard-coded credentials flaw that lets an unauthenticated attacker log in over SSH to the appliance.' },
    { tag: 'p', text: 'The affected firmware versions are 2.5.8.13 and 2.5.9.1, and Mandiant observed 4,200 attacks across 31 countries in March.' },
  ];

  it('không hỏi lặp lại các câu gần giống nhau (danh sách CVE chỉ khác mã)', () => {
    const qs = detailQuestions(LIST, 4, rand);
    const rights = qs.map((q) => q.options[q.answer]);
    const stems = rights.map((r) => r.replace(/\d+/g, '#'));
    expect(new Set(stems).size).toBe(stems.length);
  });

  it('phương án nhiễu cùng dạng số, không có số phiên bản', () => {
    for (const q of detailQuestions(LIST, 4, rand)) {
      for (const o of q.options) expect(o).not.toMatch(/\d+\.\d+\.\d+/);
      const nums = q.options.map((o) => (o.match(/score: ([\d.]+)/) ?? [])[1]).filter(Boolean);
      for (const n of nums) expect(n).toMatch(/^\d+\.\d$/);
    }
  });
});
