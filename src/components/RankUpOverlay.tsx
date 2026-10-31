import { useEffect } from 'react';
import { STR } from '../strings';

interface Props {
  name: string;
  icon: string;
  onClose: () => void;
}

export default function RankUpOverlay({ name, icon, onClose }: Props) {
  useEffect(() => {
    const t = window.setTimeout(onClose, 4200);
    return () => window.clearTimeout(t);
  }, [onClose]);

  return (
    <div className="rankup" role="dialog" aria-modal="true">
      <div className="rankup-card">
        <div className="rankup-parts">
          <span className="rankup-ring" aria-hidden="true" />
          <span className="rankup-icon" aria-hidden="true">
            {icon}
          </span>
        </div>
        <div className="rankup-congrats">{STR.rank.congrats}</div>
        <div className="rankup-text">
          {STR.rank.rankUp}: {name}
        </div>
      </div>
    </div>
  );
}
