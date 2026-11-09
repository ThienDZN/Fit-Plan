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
  /** Số từ đã test đúng cần có để đạt dạng này. */
  min: number;
  skill: MascotSkill;
}

export const MASCOT_STAGES: MascotStage[] = [
  { name: 'Nhãn Thần Sơ Khai', min: 0, skill: 'roast' },
  { name: 'Nhãn Thần Thức Tỉnh', min: 30, skill: 'quiz' },
  { name: 'Nhãn Thần Cơ Giáp', min: 80, skill: 'stats' },
  { name: 'Nhãn Thần Dị Tinh', min: 150, skill: 'tips' },
  { name: 'Nhãn Thần Ngân Hà', min: 250, skill: 'quotes' },
  { name: 'Tam Nhãn', min: 400, skill: 'forecast' },
  { name: 'Nhãn Thần Thiên Luân', min: 600, skill: 'report' },
  { name: 'Nhãn Thần Tối Thượng', min: 900, skill: 'supreme' },
];

export interface Evolution {
  index: number;
  stage: MascotStage;
  next: MascotStage | null;
  /** 0..1 tiến độ tới dạng kế tiếp. */
  progress: number;
  /** Số từ còn thiếu để tiến hóa. */
  toNext: number;
  skills: MascotSkill[];
  /** Đủ nguyên liệu nhưng chưa bấm Nâng cấp. */
  canEvolve: boolean;
}

export function evolution(stage: number, mastered: number): Evolution {
  const index = Math.max(0, Math.min(MASCOT_STAGES.length - 1, Math.floor(stage)));
  const cur = MASCOT_STAGES[index];
  const next = MASCOT_STAGES[index + 1] ?? null;
  return {
    index,
    stage: cur,
    next,
    progress: next ? Math.max(0, Math.min(1, (mastered - cur.min) / (next.min - cur.min))) : 1,
    toNext: next ? Math.max(0, next.min - mastered) : 0,
    skills: MASCOT_STAGES.slice(0, index + 1).map((s) => s.skill),
    canEvolve: !!next && mastered >= next.min,
  };
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Số từ test đúng trong 7 ngày gần nhất. */
export function masteredLastWeek(mastered: Record<string, number>, now: number): number {
  const from = now - WEEK_MS;
  return Object.values(mastered).filter((ts) => ts >= from).length;
}

/** Số ngày dự kiến để gom đủ `need` từ với tốc độ `perWeek` từ/tuần. */
export function daysToEvolve(need: number, perWeek: number): number | null {
  if (need <= 0 || perWeek <= 0) return null;
  return Math.ceil(need / (perWeek / 7));
}
