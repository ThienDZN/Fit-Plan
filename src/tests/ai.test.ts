import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiError, askAi, endpointOf, isTransient, normalizeBase, normalizeKey, trimCut } from '../native/ai';

describe('làm sạch key và URL', () => {
  it('bỏ khoảng trắng, xuống dòng, dấu nháy, "Bearer", "API key:"', () => {
    expect(normalizeKey('  sk-abc123 \n')).toBe('sk-abc123');
    expect(normalizeKey('Bearer sk-abc123')).toBe('sk-abc123');
    expect(normalizeKey('"sk-abc123"')).toBe('sk-abc123');
    expect(normalizeKey('API key: sk-abc​123')).toBe('sk-abc123');
  });

  it('chuẩn hoá Base URL của Vilao về https://api.vilao.ai/v1', () => {
    expect(normalizeBase('api.vilao.ai')).toBe('https://api.vilao.ai/v1');
    expect(normalizeBase('https://api.vilao.ai/')).toBe('https://api.vilao.ai/v1');
    expect(normalizeBase('https://api.vilao.ai/v1/chat/completions')).toBe('https://api.vilao.ai/v1');
    expect(endpointOf(' https://api.vilao.ai/v1/ ')).toBe('https://api.vilao.ai/v1/chat/completions');
  });

  it('chỉ thử lại với lỗi chập chờn', () => {
    expect(isTransient(new AiError('network', 0, ''))).toBe(true);
    expect(isTransient(new AiError('server', 502, ''))).toBe(true);
    expect(isTransient(new AiError('quota', 429, 'rate limit'))).toBe(true);
    expect(isTransient(new AiError('key', 401, ''))).toBe(false);
    expect(isTransient(new AiError('model', 403, 'model not subscribed'))).toBe(false);
  });
});

describe('câu trả lời bị cắt vì chạm trần token', () => {
  it('bỏ đoạn dở sau dấu kết câu cuối', () => {
    expect(trimCut('Tao thấy rồi. Mày tập 3.5 buổi rồi đấy! Còn chuyện kia thì mày ph')).toBe(
      'Tao thấy rồi. Mày tập 3.5 buổi rồi đấy!',
    );
  });

  it('không có dấu kết câu thì thêm dấu ba chấm', () => {
    expect(trimCut('Tao đang nghĩ về chuyện mày nói, ')).toBe('Tao đang nghĩ về chuyện mày nói…');
  });

  it('askAi dùng trimCut khi finish_reason là length', async () => {
    const body = { choices: [{ message: { content: 'Câu một xong. Câu hai đang d' }, finish_reason: 'length' }] };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    await expect(askAi({ baseUrl: 'api.vilao.ai', model: 'm', key: 'k' }, [])).resolves.toBe('Câu một xong.');
    vi.unstubAllGlobals();
  });
});

describe('askAi tự thử lại', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const ok = { choices: [{ message: { content: 'OK' } }] };
  const cfg = { baseUrl: 'api.vilao.ai', model: 'm', key: ' Bearer sk-x ' };

  function stubFetch(...responses: (number | 'net')[]) {
    const calls: { url: string; auth: string }[] = [];
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, auth: (init.headers as Record<string, string>).Authorization });
      const r = responses.shift();
      if (r === 'net') throw new TypeError('Failed to fetch');
      const status = r ?? 200;
      return new Response(JSON.stringify(status === 200 ? ok : { error: { message: 'boom' } }), { status });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    return calls;
  }

  it('lỗi mạng rồi 502 vẫn trả lời được ở lần 3', async () => {
    vi.useFakeTimers();
    const calls = stubFetch('net', 502, 200);
    const retries: number[] = [];
    const p = askAi(cfg, [{ role: 'user', content: 'hi' }], (n) => retries.push(n));
    await vi.runAllTimersAsync();
    await expect(p).resolves.toBe('OK');
    expect(retries).toEqual([2, 3]);
    expect(calls[0]).toEqual({ url: 'https://api.vilao.ai/v1/chat/completions', auth: 'Bearer sk-x' });
  });

  it('key sai thì báo ngay, không thử lại', async () => {
    const calls = stubFetch(401);
    await expect(askAi(cfg, [{ role: 'user', content: 'hi' }])).rejects.toMatchObject({ kind: 'key' });
    expect(calls).toHaveLength(1);
  });
});

describe('lời dặn hệ thống', () => {
  it('dặn AI trả lời đúng chủ đề, không tự lái về tập gym/TOEIC', async () => {
    const { systemPrompt } = await import('../native/ai');
    const { evolution } = await import('../core/mascot');
    const p = systemPrompt(
      {
        today: 'none',
        hour: 9,
        words: [],
        streak: 0,
        passed: 0,
        levels: 10,
        evo: evolution(0, 0),
        lastWeek: 0,
        recap: { monday: '2026-11-02', trained: 0, rested: 0, missed: 7, burn: 0, trainedBefore: 0, weightDelta: null },
        kg: 78,
        goalKg: 70,
        totalKcal: 0,
        rankName: 'Đồng',
      },
      ['Khịa theo tình trạng tập/nghỉ'],
      ['Đố từ vựng trong sổ của bạn'],
    );
    expect(p).toContain('KHÔNG tự lái câu chuyện');
    expect(p).toContain('CHỈ dùng khi người dùng hỏi');
    expect(p).toContain('Chuyện khác vẫn trả lời bình thường');
  });
});
