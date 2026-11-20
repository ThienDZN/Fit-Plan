import { useMemo } from 'react';
import { activityById } from '../config';
import { overview, type DayBar, type OverviewRange } from '../core/overview';
import type { Store } from '../core/types';
import { STR } from '../strings';
import ActivityIcon from './ActivityIcon';
import HienKimIcon from './HienKimIcon';

const fmt = (n: number) => n.toLocaleString('vi-VN');

/** Biểu đồ cột kcal đốt mỗi ngày, màu theo trạng thái ngày. */
function BurnBars({ bars, dense }: { bars: DayBar[]; dense: boolean }) {
  const max = Math.max(200, ...bars.map((b) => b.burn));
  return (
    <div className={`ov-bars${dense ? ' dense' : ''}`} role="img" aria-label={STR.overview.burnChart}>
      {bars.map((b, i) => (
        <div key={b.key} className={`ov-bar ${b.kind}${b.ok === false ? ' fail' : ''}`} title={`${b.key}: ${fmt(b.burn)} kcal`}>
          <span className="ov-bar-fill" style={{ height: `${Math.max(b.burn > 0 ? 4 : 0, (b.burn / max) * 100)}%` }} />
          {(!dense || i % 5 === 0 || i === bars.length - 1) && <em>{b.label}</em>}
        </div>
      ))}
    </div>
  );
}

/**
 * Phần Tổng quan đầu tab Thống kê (bản 4.5): số liệu từ việc ghi hằng ngày
 * nên lúc nào cũng có cái để xem, kèm gợi ý hành động (nhóm cơ bỏ quên,
 * nhiệm vụ hay trượt).
 */
export default function OverviewSection({ store, todayKey, range }: { store: Store; todayKey: string; range: OverviewRange }) {
  const o = useMemo(() => overview(store, todayKey, range), [store, todayKey, range]);
  const maxMin = Math.max(1, ...o.activities.map((a) => a.minutes));
  const passPct = o.reported ? Math.round((o.passed / o.reported) * 100) : null;
  const weakest = [...o.taskRates].sort((a, b) => a.rate - b.rate)[0];

  return (
    <section className="overview">
      <div className="ov-kpis">
        <div className="ov-kpi">
          <small>{STR.overview.sessions}</small>
          <strong>
            {o.trained}
            <span>/{o.days}</span>
          </strong>
          <em>
            {STR.overview.rested(o.rested)} · {STR.overview.missed(o.missed)}
          </em>
        </div>
        <div className="ov-kpi">
          <small>{STR.overview.burn}</small>
          <strong>{fmt(o.burn)}</strong>
          <em>{STR.overview.perDay(o.avgBurn)}</em>
        </div>
        <div className="ov-kpi">
          <small>{STR.overview.tasks}</small>
          <strong>{passPct == null ? '—' : `${passPct}%`}</strong>
          <em>{STR.overview.tasksSub(o.passed, o.reported)}</em>
        </div>
        <div className="ov-kpi">
          <small>{STR.overview.deficit}</small>
          <strong className={o.avgDeficit == null ? '' : o.avgDeficit >= 0 ? 'down' : 'up'}>
            {o.avgDeficit == null ? '—' : `${o.avgDeficit > 0 ? '−' : '+'}${fmt(Math.abs(o.avgDeficit))}`}
          </strong>
          <em>{STR.overview.deficitSub}</em>
        </div>
      </div>

      <div className="starbox">
        <div className="starbox-head">
          <h3 className="starbox-title">{STR.overview.burnChart}</h3>
          <span className="starbox-scale">{STR.overview.legend}</span>
        </div>
        <BurnBars bars={o.bars} dense={range === 'month'} />
      </div>

      <div className="starbox">
        <div className="starbox-head">
          <h3 className="starbox-title">{STR.overview.muscleTitle}</h3>
          <span className="starbox-scale">{STR.overview.streak(o.streak.current, o.streak.best)}</span>
        </div>
        {o.activities.length === 0 ? (
          <p className="muted">{STR.overview.noSessions}</p>
        ) : (
          <ul className="ov-acts">
            {o.activities.map((a) => (
              <li key={a.id}>
                <span className="ov-act-name">
                  <ActivityIcon icon={activityById(a.id)?.icon ?? 'rest'} size={16} />
                  {a.name}
                </span>
                <span className="ov-act-bar">
                  <span style={{ width: `${(a.minutes / maxMin) * 100}%` }} />
                </span>
                <span className="ov-act-num">
                  {STR.overview.minutes(a.minutes)} · {a.sessions}×
                </span>
              </li>
            ))}
          </ul>
        )}
        {o.untrained.length > 0 && <p className="ov-warn">{STR.overview.untrained(o.untrained)}</p>}
      </div>

      {o.taskRates.length > 0 && (
        <div className="starbox">
          <div className="starbox-head">
            <h3 className="starbox-title">{STR.overview.taskTitle}</h3>
          </div>
          <ul className="ov-tasks">
            {o.taskRates.map((t) => (
              <li key={t.id}>
                <span>{STR.task.names[t.id] ?? t.id}</span>
                <span className="ov-act-bar">
                  <span className={t.rate >= 0.7 ? 'good' : t.rate < 0.4 ? 'bad' : ''} style={{ width: `${t.rate * 100}%` }} />
                </span>
                <b>{Math.round(t.rate * 100)}%</b>
              </li>
            ))}
          </ul>
          {weakest && weakest.rate < 0.7 && (
            <p className="ov-warn">{STR.overview.weakest(STR.task.names[weakest.id] ?? weakest.id)}</p>
          )}
        </div>
      )}

      <div className="ov-learn">
        <span>
          <small>{STR.overview.words}</small>
          <strong>+{fmt(o.words)}</strong>
        </span>
        <span>
          <small>{STR.overview.hk}</small>
          <strong>
            <HienKimIcon size={16} /> +{fmt(o.hk)}
          </strong>
        </span>
      </div>
    </section>
  );
}
