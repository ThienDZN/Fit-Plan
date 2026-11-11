import { STR } from '../strings';
import { IconBook, IconChart, IconDumbbell, IconMusic, type IconProps } from './TabIcons';

export type AppTab = 'gymmer' | 'stats' | 'toeic' | 'music';

interface Props {
  tab: AppTab;
  onChange: (tab: AppTab) => void;
}

const TABS: { key: AppTab; label: string; Icon: (p: IconProps) => React.ReactElement }[] = [
  { key: 'gymmer', label: STR.tabs.gymmer, Icon: IconDumbbell },
  { key: 'stats', label: STR.tabs.stats, Icon: IconChart },
  { key: 'toeic', label: STR.tabs.toeic, Icon: IconBook },
  { key: 'music', label: STR.tabs.music, Icon: IconMusic },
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
      {TABS.map((t) => {
        const Icon = t.Icon;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={tab === t.key ? 'active' : ''}
            onClick={() => onChange(t.key)}
          >
            <span className="tabbar-icon" aria-hidden="true">
              <Icon />
            </span>
            <span className="tabbar-label">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
