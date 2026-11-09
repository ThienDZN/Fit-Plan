import { describe, expect, it } from 'vitest';
import { evolution } from '../core/mascot';
import { checkQuiz, detectIntent, fold, oracleReply, type OracleContext, type OracleLines } from '../core/oracle';
import { STR } from '../strings';

const lines: OracleLines = {
  greet: ['hi'],
  why: ['why'],
  thanks: ['thanks'],
  mood: ['mood'],
  time: () => 'time',
  joke: ['joke'],
  insult: ['insult'],
  love: ['love'],
  bye: ['bye'],
  unknown: ['unknown'],
  who: 'who',
  help: (a) => `help:${a.length}`,
  locked: (s) => `locked:${s}`,
  roast: ['roast'],
  streak: (n) => `streak:${n}`,
  body: (kg, goal) => `body:${kg}/${goal}`,
  quizAsk: (en) => `ask:${en}`,
  quizEmpty: 'empty',
  quizRight: (en) => `right:${en}`,
  quizWrong: (en) => `wrong:${en}`,
  tips: ['tip'],
  quotes: [['en', 'vi']],
  forecast: (w, d) => `fc:${w}:${d}`,
  forecastNone: 'fc-none',
  maxed: 'maxed',
  report: (t) => `report:${t}`,
  evolveReady: (n) => `ready:${n}`,
  evolveNeed: (k, n) => `need:${k}:${n}`,
  skillNames: STR.evolve.skills,
};

function ctx(stage: number, mastered = 0): OracleContext {
  return {
    today: 'none',
    hour: 9,
    words: [{ id: '1', en: 'deadline', vi: 'hạn chót, thời hạn', addedAt: '2026-11-01', ts: 1 }],
    streak: 4,
    passed: 1,
    levels: 10,
    evo: evolution(stage, mastered),
    lastWeek: 7,
    recap: { monday: '2026-11-02', trained: 3, rested: 1, missed: 3, burn: 900, trainedBefore: 2, weightDelta: null },
    kg: 78.1,
    goalKg: 70,
    totalKcal: 1200,
    rankName: 'Đồng',
  };
}

describe('oracle', () => {
  it('bỏ dấu tiếng Việt khi so từ khoá', () => {
    expect(fold('  Đố TAO   một từ ')).toBe('do tao mot tu');
  });

  it('nhận đúng ý định của các gợi ý nhanh', () => {
    const c = STR.oracle.chips;
    expect(detectIntent(c.who)).toBe('who');
    expect(detectIntent(c.help)).toBe('help');
    expect(detectIntent(c.quiz)).toBe('quiz');
    expect(detectIntent(c.streak)).toBe('streak');
    expect(detectIntent(c.body)).toBe('body');
    expect(detectIntent(c.tip)).toBe('tip');
    expect(detectIntent(c.quote)).toBe('quote');
    expect(detectIntent(c.forecast)).toBe('forecast');
    expect(detectIntent(c.report)).toBe('report');
    expect(detectIntent('hôm nay trời đẹp')).toBe('unknown');
  });

  it('trả lời tự nhiên các câu thường gặp thay vì khịa lạc đề', () => {
    expect(detectIntent('tại sao mày lại xuất hiện trong app của tao')).toBe('why');
    expect(detectIntent('cảm ơn nha')).toBe('thanks');
    expect(detectIntent('mày khỏe không')).toBe('mood');
    expect(detectIntent('bây giờ mấy giờ rồi')).toBe('time');
    expect(detectIntent('kể chuyện cười đi')).toBe('joke');
    expect(detectIntent('mày ngu thế')).toBe('insult');
    expect(detectIntent('tao yêu mày')).toBe('love');
    expect(detectIntent('tạm biệt')).toBe('bye');
    expect(oracleReply('nấu phở thế nào', ctx(0), lines, null).text).toBe('unknown');
  });

  it('trí tuệ chưa mở thì từ chối và chỉ dạng cần tiến hóa', () => {
    expect(oracleReply('đố tao', ctx(0), lines, null).text).toBe('locked:Nhãn Thần Thức Tỉnh');
    expect(oracleReply('chuỗi của tao', ctx(1), lines, null).text).toBe('locked:Nhãn Thần Cơ Giáp');
    expect(oracleReply('mày là ai', ctx(0), lines, null).text).toBe('who');
  });

  it('dạng cao trả lời bằng số liệu thật', () => {
    expect(oracleReply('chuỗi', ctx(2), lines, null).text).toBe('streak:4');
    expect(oracleReply('tao bao nhiêu kg', ctx(2), lines, null).text).toBe('body:78.1/70');
    expect(oracleReply('báo cáo tuần trước', ctx(6), lines, null).text).toBe('report:3');
    expect(oracleReply('mày biết làm gì', ctx(3), lines, null).text).toBe('help:4');
  });

  it('đố từ rồi chấm câu trả lời kế tiếp', () => {
    const ask = oracleReply('đố tao', ctx(1), lines, null, () => 0);
    expect(ask.text).toBe('ask:deadline');
    expect(ask.quiz).toEqual({ en: 'deadline', vi: 'hạn chót, thời hạn' });
    expect(oracleReply('han chot', ctx(1), lines, ask.quiz!).text).toBe('right:deadline');
    expect(oracleReply('cái bàn', ctx(1), lines, ask.quiz!).text).toBe('wrong:deadline');
  });

  it('chấm nghĩa: khớp một trong các nghĩa, bỏ qua phần trong ngoặc', () => {
    const q = { en: 'appliance', vi: 'thiết bị chuyên dụng (hộp lọc email)' };
    expect(checkQuiz('thiết bị', q)).toBe(true);
    expect(checkQuiz('hộp lọc email', q)).toBe(false);
    expect(checkQuiz('a', q)).toBe(false);
  });

  it('tiến hóa: nhắc nâng cấp khi đủ nguyên liệu', () => {
    expect(oracleReply('tiến hóa', ctx(0, 30), lines, null).text).toBe('ready:Nhãn Thần Thức Tỉnh');
    expect(oracleReply('nâng cấp', ctx(0, 10), lines, null).text).toBe('need:20:Nhãn Thần Thức Tỉnh');
  });
});
