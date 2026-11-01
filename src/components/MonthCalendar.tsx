import { toDateKey } from '../core/dates';
import { dayStatus } from '../core/status';
import { kgForDay, trainedOn } from '../core/summary';
import type { Store } from '../core/types';
import { createDay } from '../storage/seed';
import { STR } from '../strings';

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
          const isRest = (day.ss[0]?.a ?? 0) === 0;
          // Ngày nghỉ có báo cáo cũng được đánh dấu, nhưng bằng màu tím khác.
          const restReported = isRest && day.res != null;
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
                restReported ? 'rest' : '',
                `st-${st}`,
                isToday ? 'today' : '',
                isSelected ? 'selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelect(k)}
              aria-pressed={isSelected}
              aria-label={`${k}${marked ? `, ${trained ? STR.calendar.trained : STR.calendar.rest}` : ''}`}
            >
              <span className="cal-day-num">{Number(k.slice(-2))}</span>
              {marked && <span className="cal-day-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div className="cal-legend">
        <span className="cal-legend-item">
          <span className="cal-legend-dot trained" aria-hidden="true" />
          {STR.calendar.trained}
        </span>
        <span className="cal-legend-item">
          <span className="cal-legend-dot rest" aria-hidden="true" />
          {STR.calendar.rest}
        </span>
        <span className="cal-legend-item">
          <span className="cal-legend-dot" aria-hidden="true" />
          {STR.calendar.noTraining}
        </span>
      </div>
    </section>
  );
}
