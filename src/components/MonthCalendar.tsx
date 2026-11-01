import { activityById } from '../config';
import { toDateKey } from '../core/dates';
import { dayStatus } from '../core/status';
import { kgForDay, trainedOn } from '../core/summary';
import type { Store } from '../core/types';
import { createDay } from '../storage/seed';
import { STR } from '../strings';
import ActivityIcon from './ActivityIcon';

interface Props {
  store: Store;
  selectedDate: string;
  today: string;
  viewYear: number;
  viewMonth: number; // 0-based
  onSelect: (dateKey: string) => void;
  onViewMonth: (year: number, month: number) => void;
}

/**
 * Lịch tháng: ngày nào có tập thì được tô màu, ngày không tập để trống.
 * Bấm một ngày để mở màn hình chi tiết của ngày đó.
 */
export default function MonthCalendar({
  store,
  selectedDate,
  today,
  viewYear,
  viewMonth,
  onSelect,
  onViewMonth,
}: Props) {
  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    onViewMonth(d.getFullYear(), d.getMonth());
  };

  const first = new Date(viewYear, viewMonth, 1);
  // Ô trống đầu tháng cho khớp cột Chủ nhật → Thứ bảy (giống STR.weekdayShort).
  const lead = first.getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toDateKey(new Date(viewYear, viewMonth, i + 1))),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <section className="card month-cal">
      <div className="card-head">
        <h2 className="card-title">{STR.calendar.title}</h2>
        <div className="month-nav">
          <button type="button" onClick={() => shiftMonth(-1)} aria-label={STR.weight.prevMonth}>
            ‹
          </button>
          <span>
            {viewMonth + 1}/{viewYear}
          </span>
          <button type="button" onClick={() => shiftMonth(1)} aria-label={STR.weight.nextMonth}>
            ›
          </button>
        </div>
      </div>

      <div className="cal-weekdays" aria-hidden="true">
        {STR.weekdayShort.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="cal-grid">
        {cells.map((k, i) => {
          if (k == null) return <span key={`x${i}`} className="cal-blank" />;

          const day = store.days[k] ?? createDay(k);
          const trained = trainedOn(day, kgForDay(store, k));
          // Kết quả cuối ngày: 'fail' tô đỏ để thấy ngay ngày không đạt.
          const failed = day.res === 'fail';
          const isRest = (day.ss[0]?.a ?? 0) === 0;
          // Ngày nghỉ có báo cáo cũng được đánh dấu, nhưng bằng màu tím khác.
          const restReported = isRest && day.res != null;
          /**
           * Biểu tượng bài tập CHỈ hiện khi ngày đó đã có báo cáo, vì
           * `defaultSessions` điền sẵn bài theo thứ cho mọi ngày — kể cả
           * ngày tương lai chưa tập. Lấy theo lịch thì ngày trống cũng
           * mọc biểu tượng, trông như đã tập rồi. Ngày nghỉ có ghi thì
           * hiện mặt trăng; ngày chưa tập thì để dấu –.
           */
          const main = trained ? day.ss.find((s) => s.a !== 0) : undefined;
          const mainIcon = main
            ? (activityById(main.a)?.icon ?? null)
            : restReported
              ? 'moon'
              : null;
          const marked = trained || restReported;
          const st = dayStatus(day, kgForDay(store, k), k > today);
          const isToday = k === today;
          const isSelected = k === selectedDate;

          return (
            <button
              key={k}
              type="button"
              className={[
                'cal-day',
                trained ? 'trained' : '',
                failed ? 'failed' : '',
                restReported ? 'rest' : '',
                `st-${st}`,
                isToday ? 'today' : '',
                isSelected ? 'selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelect(k)}
              aria-pressed={isSelected}
              aria-label={`${k}${failed ? `, ${STR.calendar.failed}` : marked ? `, ${trained ? STR.calendar.trained : STR.calendar.rest}` : ''}`}
            >
              <span className="cal-day-num">{Number(k.slice(-2))}</span>
              {/* Biểu tượng trạng thái: ✓ đã tập, ☾ nghỉ có ghi, – không tập */}
              {mainIcon ? (
                <ActivityIcon icon={mainIcon} size={12} className="cal-day-icon" />
              ) : (
                <span className="cal-day-mark" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <div className="cal-legend">
        <span className="cal-legend-item">
          <ActivityIcon icon="chest" size={14} className="cal-legend-icon" />
          {STR.calendar.trained}
        </span>
        <span className="cal-legend-item">
          <span className="cal-legend-icon" aria-hidden="true">☾</span>
          {STR.calendar.rest}
        </span>
        <span className="cal-legend-item">
          <span className="cal-legend-icon dim" aria-hidden="true">–</span>
          {STR.calendar.noTraining}
        </span>
      </div>
    </section>
  );
}
