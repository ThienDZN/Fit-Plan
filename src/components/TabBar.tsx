import { STR } from '../strings';

export type AppTab = 'gymmer' | 'toeic';

interface Props {
  tab: AppTab;
  onChange: (tab: AppTab) => void;
}

export default function TabBar({ tab, onChange }: Props) {
  return (
    <nav className="tabbar" aria-label="Chọn mục">
      <button
        type="button"
        className={tab === 'gymmer' ? 'active' : ''}
        onClick={() => onChange('gymmer')}
        aria-pressed={tab === 'gymmer'}
      >
        {STR.tabs.gymmer}
      </button>
      <button
        type="button"
        className={tab === 'toeic' ? 'active' : ''}
        onClick={() => onChange('toeic')}
        aria-pressed={tab === 'toeic'}
      >
        {STR.tabs.toeic}
      </button>
    </nav>
  );
}
