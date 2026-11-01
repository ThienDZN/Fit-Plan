import { STR } from '../strings';

export type AppTab = 'gymmer' | 'stats' | 'toeic';

interface Props {
  tab: AppTab;
  onChange: (tab: AppTab) => void;
}

const TABS: { key: AppTab; icon: string; label: string }[] = [
  { key: 'gymmer', icon: '🏋️', label: STR.tabs.gymmer },
  { key: 'stats', icon: '📊', label: STR.tabs.stats },
  { key: 'toeic', icon: '📘', label: STR.tabs.toeic },
];

export default function TabBar({ tab, onChange }: Props) {
  const index = Math.max(0, TABS.findIndex((t) => t.key === tab));

  return (
    <div className="tabbar" role="tablist" aria-label="Chọn mục">
      <span
        className="tabbar-indicator"
        style={{
          // padding 2×4px + khoảng cách giữa các nút (n-1)×4px, chia đều cho n tab
          width: `calc((100% - ${4 * (TABS.length + 1)}px) / ${TABS.length})`,
          transform: `translateX(calc(${index} * (100% + 4px)))`,
        }}
        aria-hidden="true"
      />
      {TABS.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={tab === t.key}
          className={tab === t.key ? 'active' : ''}
          onClick={() => onChange(t.key)}
        >
          <span aria-hidden="true">{t.icon}</span> {t.label}
        </button>
      ))}
    </div>
  );
}
