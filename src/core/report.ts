import { STR } from '../strings';
import { diff, out, plan, stepGoalOf } from './formulas';
import { checkTasks, type TaskId } from './tasks';
import type { Day, Settings } from './types';

export interface ReportResult {
  ok: boolean;
  reasons: string[];
  eat: number;
  outKcal: number;
  diffKcal: number;
}

export function isReported(day: Day, kg: number): boolean {
  return day.res != null && (plan(day, kg) > 0 || day.reason.trim().length >= 3);
}

export function evaluate(
  day: Day,
  kg: number,
  settings: Settings,
  baseKcal?: number,
): ReportResult {
  const base = baseKcal ?? settings.base;
  const o = out(day, kg, settings, base);
  const d = diff(day, kg, settings, base);
  const tasks = checkTasks(day, kg, settings, base);
  const failed = (id: TaskId) => tasks.some((t) => t.id === id && t.applies && !t.done);
  const reasons: string[] = [];

  if (failed('train')) reasons.push(STR.report.notTrained);
  // Ăn uống: chỉ cần ăn ít hơn tổng tiêu hao, thâm hụt bao nhiêu không quan trọng.
  if (day.eat === 0) reasons.push(STR.report.noEat);
  else if (failed('kcal')) reasons.push(STR.report.overEat(Math.round(day.eat - o)));
  if (day.sugar > settings.sug) reasons.push(STR.report.tooMuchSugar);
  if (failed('prot')) reasons.push(STR.report.lowProt);
  if (day.oil === 'high') reasons.push(STR.report.tooMuchOil);
  const stepGoal = stepGoalOf(settings);
  if (failed('steps')) reasons.push(STR.report.lowSteps(stepGoal - (day.steps ?? 0)));

  return { ok: reasons.length === 0, reasons, eat: day.eat, outKcal: o, diffKcal: d };
}
