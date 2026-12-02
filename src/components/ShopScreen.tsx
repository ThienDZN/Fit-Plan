import UiIcon from './UiIcon';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { previewVoice, sfx } from '../audio/sfx';
import { DAILY_TASKS } from '../core/tasks';
import {
  canBuy,
  STREAK_SKIN,
  streakSkinProgress,
  crystalBalance,
  isEquipped,
  SHOP_ITEMS,
  ticketBoughtThisMonth,
  type BuyBlock,
  type ShopItem,
  type ShopKind,
} from '../core/shop';
import type { Store } from '../core/types';
import { useBackHandler } from '../hooks/useBackHandler';
import { STR } from '../strings';
import { SkinContext } from './cosmetics';
import { CrystalIcon } from './FxLayer';
import ShopIcon from './ShopIcon';
import { previewEffect } from './fxBus';
import MascotForm from './MascotForm';
import MascotViewer from './MascotViewer';

interface Props {
  store: Store;
  todayKey: string;
  onBuy: (id: string) => BuyBlock | null;
  onEquip: (id: string, on: boolean) => void;
  onClose: () => void;
}

const SECTIONS: ShopKind[] = ['voice', 'skin', 'effect', 'ticket'];

/** Hình minh hoạ nhỏ cho từng loại món. */
function Thumb({ item, stage }: { item: ShopItem; stage: number }) {
  if (item.kind === 'skin') {
    return (
      <SkinContext.Provider value={item.id}>
        <MascotForm stage={stage} size={44} still />
      </SkinContext.Provider>
    );
  }
  const glyph: Record<string, string> = {
    voice: 'M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2',
    'fx-burst': 'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4Z',
    'fx-trail': 'M3 17c3-6 6 2 9-4s6 2 9-6',
    'fx-meteor': 'M20 4 9 15M17 3l-9 9M21 7l-9 9M8 16a2.5 2.5 0 1 1-3.5 3.5A2.5 2.5 0 0 1 8 16Z',
    'fx-aurora': 'M2 9c4-4 6 3 10-1s6 3 10-1M2 14c4-4 6 3 10-1s6 3 10-1',
    'fx-ripple': 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 12m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0',
    'fx-fireflies': 'M6 18a1.5 1.5 0 1 0 0.01 0M12 9a2 2 0 1 0 0.01 0M18 15a1.5 1.5 0 1 0 0.01 0M9 4a1 1 0 1 0 0.01 0M17 5a1 1 0 1 0 0.01 0',
    'fx-scan': 'M3 4h18v16H3ZM3 11h18M7 8h10',
    'ticket-body': 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4ZM10 7v10',
    'ticket-streak':
      'M12 2c1 3.5 5 5.6 5 10.2A5 5 0 0 1 12 17.4a5 5 0 0 1-5-5.2c0-2.3 1.2-3.7 2.2-4.8.2 1.6.9 2.6 1.9 3.1C11 7.8 11.3 4.6 12 2zM7 21h10',
  };
  return (
    <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={glyph[item.id] ?? glyph[item.kind] ?? ''} />
    </svg>
  );
}

/** Shop tinh thạch: âm thanh / skin Nhãn Thần, hiệu ứng app, vé cập nhật cơ thể. */
export default function ShopScreen({ store, todayKey, onBuy, onEquip, onClose }: Props) {
  useBackHandler(true, onClose);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  /** Đang xem 360°: id skin (hoặc '' = dáng gốc), null = đóng. */
  const [viewing, setViewing] = useState<string | null>(null);
  const balance = crystalBalance(store);
  const shop = store.shop;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [msg]);

  const purchase = (item: ShopItem) => {
    const block = onBuy(item.id);
    if (block) {
      sfx('error');
      setMsg({ text: STR.shop.block[block], ok: false });
      return;
    }
    sfx('purchase');
    if (item.kind === 'voice') window.setTimeout(() => previewVoice(item.id), 420);
    setMsg({ text: STR.shop.bought(STR.shop.items[item.id]?.name ?? item.id), ok: true });
  };

  return createPortal(
    <div className="shop-screen" role="dialog" aria-modal="true" aria-label={STR.shop.title}>
      <header className="shop-head">
        <button type="button" className="reading-close" onClick={onClose} aria-label="Đóng shop">
          ×
        </button>
        <strong className="shop-title">
          <ShopIcon size={30} />
          {STR.shop.title}
        </strong>
        <span className="shop-balance" aria-label={`${STR.shop.balance}: ${balance} ${STR.shop.currency}`}>
          <CrystalIcon size={18} />
          {Math.max(0, balance).toLocaleString('vi-VN')}
        </span>
      </header>

      <div className="shop-body">
        <section className="shop-earn">
          <b>{STR.shop.earnTitle}</b>
          <ul>
            {DAILY_TASKS.map((t) => (
              <li key={t.id}>{STR.shop.earnTask(STR.task.names[t.id], t.reward)}</li>
            ))}
            <li>{STR.shop.earnStreak}</li>
          </ul>
          <p className="muted">{STR.shop.earnHint}</p>
        </section>

        {SECTIONS.map((kind) => (
          <section key={kind} className="shop-section">
            <h3>{STR.shop.sections[kind]}</h3>
            {kind === 'skin' && (
              <button
                type="button"
                className="shop-current"
                onClick={() => {
                  sfx('open');
                  setViewing(shop.equipped.skin ?? '');
                }}
              >
                <span className="shop-current-thumb">
                  <MascotForm stage={store.mascotStage} size={40} still />
                </span>
                <span>
                  <b>{STR.viewer.current}</b>
                  {shop.equipped.skin ? STR.shop.items[shop.equipped.skin]?.name : STR.viewer.defaultSkin}
                </span>
                <em>{STR.viewer.preview}</em>
              </button>
            )}
            <div className="shop-grid">
              {SHOP_ITEMS.filter((i) => i.kind === kind).map((item) => {
                const info = STR.shop.items[item.id];
                const owned = item.kind !== 'ticket' && shop.owned.includes(item.id);
                const on = owned && isEquipped(shop, item.id);
                const block = canBuy(store, item.id, todayKey);
                const skinProg = streakSkinProgress(store, todayKey);
                const monthly = item.kind === 'ticket' && ticketBoughtThisMonth(shop, todayKey, item.id);
                return (
                  <article key={item.id} className={`shop-item kind-${kind}${on ? ' on' : ''}`}>
                    <div className="shop-thumb">
                      <Thumb item={item} stage={store.mascotStage} />
                    </div>
                    <div className="shop-info">
                      <strong>{info?.name}</strong>
                      <p>{info?.desc}</p>
                      {item.id === STREAK_SKIN.id && !owned && (
                        <>
                          <em>
                            {skinProg.phase === 'upcoming'
                              ? STR.shop.eventUpcoming
                              : skinProg.phase === 'live'
                                ? STR.shop.eventLive(skinProg.current, skinProg.target, skinProg.daysLeft)
                                : STR.shop.eventEnded}
                          </em>
                          {skinProg.phase === 'live' && (
                            <span className="shop-streakbar" aria-hidden="true">
                              <span style={{ width: `${Math.min(100, (skinProg.current / skinProg.target) * 100)}%` }} />
                            </span>
                          )}
                        </>
                      )}
                      {item.id === 'ticket-streak' && <em>{STR.shop.streakTickets(shop.streakTickets)}</em>}
                    </div>
                    <div className="shop-actions">
                      {kind === 'skin' && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            sfx('open');
                            setViewing(item.id);
                          }}
                        >
                          {STR.viewer.preview}
                        </button>
                      )}
                      {kind === 'effect' && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            sfx('tap');
                            previewEffect(item.id);
                          }}
                        >
                          {STR.shop.previewFx}
                        </button>
                      )}
                      {kind === 'voice' && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => previewVoice(item.id)}>
                          {STR.shop.preview}
                        </button>
                      )}
                      {owned ? (
                        <button
                          type="button"
                          className={`btn btn-sm ${on ? 'btn-primary' : 'btn-ghost'}`}
                          onClick={() => {
                            sfx('tap');
                            onEquip(item.id, !on);
                          }}
                          aria-pressed={on}
                        >
                          {on ? STR.shop.equipped : STR.shop.equip}
                        </button>
                      ) : item.id === STREAK_SKIN.id && skinProg.phase !== 'ended' ? (
                        <button type="button" className="btn btn-sm shop-buy blocked" onClick={() => setMsg({ text: STR.shop.block.streak, ok: false })}>
                          {skinProg.phase === 'upcoming' ? STR.shop.eventSoon : (<><UiIcon name="flame" size={14} />{STR.shop.streakProgress(skinProg.current, skinProg.target)}</>)}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`btn btn-sm shop-buy${block ? ' blocked' : ''}`}
                          onClick={() => purchase(item)}
                          disabled={monthly}
                        >
                          <CrystalIcon size={13} />
                          {monthly ? STR.shop.owned : item.price}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {viewing != null && (
        <MascotViewer
          stage={store.mascotStage}
          skin={viewing || undefined}
          title={viewing ? STR.viewer.previewOf(STR.shop.items[viewing]?.name ?? viewing) : STR.viewer.defaultSkin}
          subtitle={STR.shop.sections.skin}
          onClose={() => setViewing(null)}
        />
      )}

      {msg && (
        <p className={`shop-msg${msg.ok ? ' ok' : ''}`} role="status">
          {msg.text}
        </p>
      )}
    </div>,
    document.body,
  );
}
