/** Trí tuệ mở khoá ở mỗi dạng tiến hóa của Nhãn Thần. */
export type MascotSkill =
  | 'roast'
  | 'quiz'
  | 'stats'
  | 'tips'
  | 'quotes'
  | 'forecast'
  | 'report'
  | 'supreme';

export interface MascotStage {
  name: string;
  /** Giá nâng cấp lên dạng này, tính bằng hiện kim không gian (bản 4.5). */
  cost: number;
  skill: MascotSkill;
}

/** Bản 4.5: tiến hóa bằng hiện kim không gian thay cho số từ đã test đúng. */
export const MASCOT_STAGES: MascotStage[] = [
  { name: 'Nhãn Thần Sơ Khai', cost: 0, skill: 'roast' },
  { name: 'Nhãn Thần Thức Tỉnh', cost: 60, skill: 'quiz' },
  { name: 'Nhãn Thần Cơ Giáp', cost: 150, skill: 'stats' },
  { name: 'Nhãn Thần Dị Tinh', cost: 280, skill: 'tips' },
  { name: 'Nhãn Thần Ngân Hà', cost: 450, skill: 'quotes' },
  { name: 'Tam Nhãn', cost: 700, skill: 'forecast' },
  { name: 'Nhãn Thần Thiên Luân', cost: 1000, skill: 'report' },
  { name: 'Nhãn Thần Tối Thượng', cost: 1400, skill: 'supreme' },
];

/** Dạng (chỉ số) mở kỹ năng Dịch câu: Lv6 = Tam Nhãn. */
export const TRANSLATE_STAGE = 5;

export interface Evolution {
  index: number;
  stage: MascotStage;
  next: MascotStage | null;
  /** 0..1 tiến độ tới dạng kế tiếp. */
  progress: number;
  /** Số hiện kim còn thiếu để tiến hóa. */
  toNext: number;
  skills: MascotSkill[];
  /** Đủ nguyên liệu nhưng chưa bấm Nâng cấp. */
  canEvolve: boolean;
}

/** Tình trạng tiến hóa với số dư hiện kim `balance`. */
export function evolution(stage: number, balance: number): Evolution {
  const index = Math.max(0, Math.min(MASCOT_STAGES.length - 1, Math.floor(stage)));
  const cur = MASCOT_STAGES[index];
  const next = MASCOT_STAGES[index + 1] ?? null;
  return {
    index,
    stage: cur,
    next,
    progress: next ? Math.max(0, Math.min(1, balance / next.cost)) : 1,
    toNext: next ? Math.max(0, next.cost - balance) : 0,
    skills: MASCOT_STAGES.slice(0, index + 1).map((s) => s.skill),
    canEvolve: !!next && balance >= next.cost,
  };
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Số từ test đúng trong 7 ngày gần nhất. */
export function masteredLastWeek(mastered: Record<string, number>, now: number): number {
  const from = now - WEEK_MS;
  return Object.values(mastered).filter((ts) => ts >= from).length;
}

/** Số ngày dự kiến để gom đủ `need` hiện kim với tốc độ `perWeek` hiện kim/tuần. */
export function daysToEvolve(need: number, perWeek: number): number | null {
  if (need <= 0 || perWeek <= 0) return null;
  return Math.ceil(need / (perWeek / 7));
}
