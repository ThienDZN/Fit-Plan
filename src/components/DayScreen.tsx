import { personalTargetsFor, settingsFor } from '../core/targets';
import { useEffect, useRef } from 'react';
import { ACTIVITIES } from '../config';
import { parseDateKey } from '../core/dates';
import { sessionKcal } from '../core/formulas';
import { baseKcalFor, burnForDay } from '../core/summary';
import type { Day, Settings, Store } from '../core/types';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import ActivityIcon from './ActivityIcon';
import MealCard from './MealCard';
import TaskCard from './TaskCard';
import WorkoutCard from './WorkoutCard';

interface Props {
  store: Store;
  day: Day;
  kg: number;
  dateKey: string;
  today: string;
  settings: Settings;
  onSelectDate: (dateKey: string) => void;
  onChangeDay: (updater: (current: Day) => Day) => void;
  onClose: () => void;
}

/**
 * Màn hình riêng cho một ngày: xem ngày đó ăn gì, tập gì và điền báo cáo.
 * Mở bằng cách bấm một ngày trong lịch tháng.
 */
export default function DayScreen({
  store,
  day,
  kg,
  dateKey,
  today,
  settings,
  onSelectDate,
  onChangeDay,
  onClose,
}: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const d = parseDateKey(dateKey);
  const baseKcal = baseKcalFor(store, dateKey);
  const isRestDay = (day.ss[0]?.a ?? 0) === 0;
  const main = ACTIVITIES.find((a) => a.id === day.ss[0]?.a);
  const burn = Math.round(burnForDay(store, dateKey, day));
  const sessions = day.ss.filter((s) => s.a !== 0).length;
  const estimate = Math.round(day.ss.reduce((sum, s) => sum + sessionKcal(s, kg), 0));
  // Chưa báo cáo cuối ngày thì chưa có kcal thực, hiện tạm con số ước tính.
  const reported = day.res != null;
  const shownBurn = reported ? burn : estimate;

  // Giữ onClose trong ref: nếu để trong deps thì effect chạy lại sau mỗi
  // lần gõ phím (App tạo arrow mới), và focus() sẽ cướp focus khỏi ô nhập
  // làm bàn phím điện thoại đóng lại giữa lúc đang nhập.
  const closeCb = useRef(onClose);
  useBackHandler(true, () => closeCb.current());

  // Cập nhật trong effect, không phải trong lúc render.
  useEffect(() => {
    closeCb.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCb.current();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  /** Sang ngày liền trước / liền sau ngay trong màn hình này. */
  const shiftDay = (delta: number) => {
    const nd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta);
    const key = `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, '0')}-${String(
      nd.getDate(),
    ).padStart(2, '0')}`;
    onSelectDate(key);
  };

  return (
    <div className="dayscreen" role="dialog" aria-modal="true" aria-label={`Ngày ${dateKey}`}>
      <div className="dayscreen-bg" aria-hidden="true" />

      <div className="dayscreen-body">
        <div className="dayscreen-top">
          <button
            type="button"
            className="dayscreen-nav"
            onClick={() => shiftDay(-1)}
            aria-label={STR.dayScreen.prevDay}
          >
            ‹
          </button>
          <span className="dayscreen-date">
            <strong>
              {STR.weekdayShort[d.getDay()]} {d.getDate()}/{d.getMonth() + 1}
            </strong>
            <span className="dayscreen-year">/{d.getFullYear()}</span>
          </span>
          <button
            type="button"
            className="dayscreen-nav"
            onClick={() => shiftDay(1)}
            aria-label={STR.dayScreen.nextDay}
          >
            ›
          </button>
          <button
            ref={closeRef}
            type="button"
            className="dayscreen-close"
            onClick={onClose}
            aria-label={STR.dayScreen.close}
          >
            ×
          </button>
        </div>

        <div className="dayscreen-summary">
          <span className="dayscreen-summary-icon">
            <ActivityIcon icon={isRestDay ? 'moon' : (main?.icon ?? 'chest')} size={26} />
          </span>
          <span className="dayscreen-summary-text">
            <strong>{isRestDay ? STR.status.rest : (main?.name ?? '—')}</strong>
            <span>
              {isRestDay
                ? day.reason || STR.dayScreen.noReason
                : `${sessions} ${STR.dayScreen.sessions} · ${estimate} ${STR.kcalUnit}`}
            </span>
          </span>
          <span className="dayscreen-summary-burn">
            {shownBurn} <span>{STR.kcalUnit}</span>
            {!reported && <em>{STR.dayScreen.estimated}</em>}
          </span>
        </div>

        {dateKey === today && <div className="dayscreen-badge">{STR.dayScreen.isToday}</div>}

        <WorkoutCard
          day={day}
          kg={kg}
          onChange={(next) => onChangeDay(() => next)}
        />

        <TaskCard
          day={day}
          baseKcal={baseKcal}
          kg={kg}
          settings={settingsFor(store, dateKey)}
          personal={personalTargetsFor(store, dateKey)}
          onChange={(next) => onChangeDay(() => next)}
        />

        <MealCard day={day} kg={kg} settings={settings} baseKcal={baseKcal} />
      </div>
    </div>
  );
}
