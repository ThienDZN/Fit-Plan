import UiIcon from './UiIcon';
import { memo, useContext, useState } from 'react';
import { sfx } from '../audio/sfx';
import { MASCOT_STAGES, TRANSLATE_STAGE, type Evolution } from '../core/mascot';
import type { HienKimState } from '../core/types';
import { STR } from '../strings';
import { SkinContext } from './cosmetics';
import HienKimIcon from './HienKimIcon';
import MascotForm from './MascotForm';
import MascotViewer from './MascotViewer';
import { HkWallet } from './RewardsPanel';
import SkinPicker from './SkinPicker';

/** Thẻ tiến hóa: dạng hiện tại, giá nâng cấp bằng hiện kim và nút Nâng cấp. */
function EvolveCard({
  evo,
  balance,
  mastered,
  onEvolve,
  ownedSkins,
  onPickSkin,
}: {
  evo: Evolution;
  balance: number;
  mastered: number;
  onEvolve: () => void;
  ownedSkins: readonly string[];
  onPickSkin: (id: string | null) => void;
}) {
  const skin = useContext(SkinContext);
  const [viewing, setViewing] = useState(false);
  const [picking, setPicking] = useState(false);
  return (
    <div className="evo-card">
      {viewing && (
        <MascotViewer
          stage={evo.index}
          skin={skin}
          title={evo.stage.name}
          subtitle={`${STR.viewer.current}: ${skin ? (STR.shop.items[skin]?.name ?? skin) : STR.viewer.defaultSkin}`}
          onClose={() => setViewing(false)}
        />
      )}
      {picking && (
        <SkinPicker stage={evo.index} owned={ownedSkins} equipped={skin} onPick={onPickSkin} onClose={() => setPicking(false)} />
      )}
      <div className="evo-hero">
        <button
          type="button"
          className="evo-view"
          onClick={() => {
            sfx('open');
            setViewing(true);
          }}
          aria-label={STR.viewer.tapToView}
          title={STR.viewer.tapToView}
        >
          <MascotForm stage={evo.index} size={132} />
        </button>
        <div className="evo-info">
          <span className="streak-label">
            {STR.evolve.title} · {STR.mascotTab.lv(evo.index + 1)}
          </span>
          <strong>{evo.stage.name}</strong>
          <span className="muted">{STR.evolve.material(mastered)}</span>
          {evo.next && <span className="muted">{STR.evolve.cost(evo.next.cost)}</span>}
          <span className="streak-bar hk-bar" aria-hidden="true">
            <span style={{ width: `${Math.round(evo.progress * 100)}%` }} />
          </span>
          <span className="streak-sub">
            <HienKimIcon size={13} /> {balance.toLocaleString('vi-VN')}
            {evo.next ? ` / ${evo.next.cost.toLocaleString('vi-VN')} · ` : ' · '}
            {evo.next
              ? evo.canEvolve
                ? STR.evolve.upgradeReady(evo.next.name)
                : STR.evolve.toNext(evo.toNext, evo.next.name)
              : STR.evolve.maxed}
          </span>
        </div>
      </div>
      <button
        type="button"
        className="btn btn-ghost evo-skin-btn"
        onClick={() => {
          sfx('open');
          setPicking(true);
        }}
      >
        {STR.skinPicker.open}
        <small>{skin ? (STR.shop.items[skin]?.name ?? skin) : STR.viewer.defaultSkin}</small>
      </button>
      {evo.next && (
        <button
          type="button"
          className={`btn evo-upgrade${evo.canEvolve ? ' ready' : ''}`}
          disabled={!evo.canEvolve}
          onClick={onEvolve}
        >
          <span>
            {STR.evolve.upgrade} · <HienKimIcon size={14} /> {evo.next.cost.toLocaleString('vi-VN')}
          </span>
          {!evo.canEvolve && <small>{STR.evolve.upgradeNeed(evo.toNext)}</small>}
        </button>
      )}
      <p className="muted evo-hint">{STR.evolve.hint}</p>
    </div>
  );
}

/**
 * Tab Nhãn Thần (bản 4.5, thay mục Music): ví hiện kim, tiến hóa bằng
 * hiện kim, danh sách trí tuệ/kỹ năng theo cấp (Lv6 mở Dịch câu tự hiện).
 */
function MascotScreen({
  evo,
  hk,
  today,
  mastered,
  onEvolve,
  ownedSkins,
  onPickSkin,
  autoTranslate,
  onAutoTranslate,
}: {
  autoTranslate: boolean;
  onAutoTranslate: (on: boolean) => void;
  evo: Evolution;
  hk: HienKimState;
  today: string;
  mastered: number;
  onEvolve: () => void;
  ownedSkins: readonly string[];
  onPickSkin: (id: string | null) => void;
}) {
  const canTranslate = evo.index >= TRANSLATE_STAGE;

  return (
    <>
      <section className="card mascot-tab">
        <h2 className="card-title">{STR.mascot.name}</h2>
        <HkWallet hk={hk} today={today} />
        <EvolveCard
          evo={evo}
          balance={hk.balance}
          mastered={mastered}
          onEvolve={onEvolve}
          ownedSkins={ownedSkins}
          onPickSkin={onPickSkin}
        />
      </section>

      <section className="card">
        <h2 className="card-title">{STR.mascotTab.skillsTitle}</h2>
        <div className={`skill-card${canTranslate ? ' open' : ''}`}>
          <span className="skill-lv">{STR.mascotTab.lv(TRANSLATE_STAGE + 1)}</span>
          <div>
            <strong>{STR.mascotTab.translateName}</strong>
            <p className="muted">{STR.mascotTab.translateDesc}</p>
            {!canTranslate && <p className="rw-warn">{STR.mascotTab.translateLock(TRANSLATE_STAGE + 1)}</p>}
          </div>
          {canTranslate ? (
            <button
              type="button"
              role="switch"
              aria-checked={autoTranslate}
              className={`toggle-pill${autoTranslate ? ' on' : ''}`}
              onClick={() => {
                sfx('tap');
                onAutoTranslate(!autoTranslate);
              }}
            >
              <span className="toggle-knob" aria-hidden="true" />
              {autoTranslate ? STR.mascotTab.autoOn : STR.mascotTab.autoOff}
            </button>
          ) : (
            <span className="skill-lock" aria-label={STR.mascotTab.locked}>
              <UiIcon name="lock" size={14} />
            </span>
          )}
        </div>
        <ul className="skill-list">
          {MASCOT_STAGES.map((s, i) => (
            <li key={s.name} className={i <= evo.index ? 'on' : ''}>
              <span className="skill-lv">{STR.mascotTab.lv(i + 1)}</span>
              <span>
                <b>{s.name}</b>
                <small>{STR.evolve.skills[s.skill]}</small>
              </span>
              <em>
                {i <= evo.index ? '✓' : (
                  <>
                    <HienKimIcon size={12} /> {s.cost.toLocaleString('vi-VN')}
                  </>
                )}
              </em>
            </li>
          ))}
        </ul>
      </section>

    </>
  );
}

export default memo(MascotScreen);
