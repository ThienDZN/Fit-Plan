import { useEffect } from 'react';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import RankBadge from './RankBadge';

interface Props {
  name: string;
  rank: number;
  onClose: () => void;
}

export default function RankUpOverlay({ name, rank, onClose }: Props) {
  useBackHandler(true, onClose);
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
            <RankBadge rank={rank} size={96} />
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
