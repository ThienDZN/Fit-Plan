import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { SHOP_ITEMS } from '../core/shop';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import { SkinContext } from './cosmetics';
import MascotForm from './MascotForm';
import MascotViewer from './MascotViewer';

interface Props {
  stage: number;
  /** Các skin đã sở hữu (id). */
  owned: readonly string[];
  /** Skin đang mặc; undefined = dáng gốc. */
  equipped: string | undefined;
  /** Mặc skin `id`; null = về dáng gốc. */
  onPick: (id: string | null) => void;
  onClose: () => void;
}

const SKIN_IDS = SHOP_ITEMS.filter((i) => i.kind === 'skin').map((i) => i.id);

/**
 * Tủ đồ Nhãn Thần: chọn skin để mặc. Skin đã sở hữu bấm là mặc ngay;
 * skin chưa có bị làm tối, không mặc được, bấm vào chỉ để xem 360°.
 */
export default function SkinPicker({ stage, owned, equipped, onPick, onClose }: Props) {
  useBackHandler(true, onClose);
  const [viewing, setViewing] = useState<string | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const options: (string | null)[] = [null, ...SKIN_IDS];

  return createPortal(
    <div
      className="skinpick"
      role="dialog"
      aria-modal="true"
      aria-label={STR.skinPicker.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="skinpick-sheet">
        <header className="skinpick-head">
          <strong>{STR.skinPicker.title}</strong>
          <button type="button" className="reading-close" onClick={onClose} aria-label={STR.viewer.close}>
            ×
          </button>
        </header>
        <div className="skinpick-grid">
          {options.map((id) => {
            const have = id == null || owned.includes(id);
            const on = (id ?? undefined) === equipped;
            const name = id ? (STR.shop.items[id]?.name ?? id) : STR.viewer.defaultSkin;
            return (
              <div key={id ?? 'default'} className={`skinpick-item${have ? '' : ' locked'}${on ? ' on' : ''}`}>
                <button
                  type="button"
                  className="skinpick-main"
                  aria-pressed={on}
                  aria-label={have ? `${STR.skinPicker.wear}: ${name}` : `${STR.viewer.preview}: ${name}`}
                  onClick={() => {
                    if (!have) {
                      // Chưa sở hữu: chỉ được xem.
                      sfx('open');
                      setViewing(id);
                      return;
                    }
                    sfx('tap');
                    onPick(id);
                  }}
                >
                  <span className="skinpick-thumb">
                    <SkinContext.Provider value={id ?? undefined}>
                      <MascotForm stage={stage} size={72} still />
                    </SkinContext.Provider>
                    {!have && (
                      <span className="skinpick-lock" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                          <path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Zm2 0h6V8a3 3 0 0 0-6 0Z" />
                        </svg>
                      </span>
                    )}
                  </span>
                  <span className="skinpick-name">{name}</span>
                  <span className="skinpick-state">
                    {on ? STR.skinPicker.wearing : have ? STR.skinPicker.wear : STR.skinPicker.locked}
                  </span>
                </button>
                <button
                  type="button"
                  className="skinpick-360"
                  onClick={() => {
                    sfx('open');
                    setViewing(id ?? '');
                  }}
                  aria-label={`${STR.viewer.preview}: ${name}`}
                >
                  360°
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {viewing != null && (
        <MascotViewer
          stage={stage}
          skin={viewing || undefined}
          title={viewing ? (STR.shop.items[viewing]?.name ?? viewing) : STR.viewer.defaultSkin}
          subtitle={viewing && !owned.includes(viewing) ? STR.skinPicker.lockedHint : STR.skinPicker.title}
          onClose={() => setViewing(null)}
        />
      )}
    </div>,
    document.body,
  );
}
