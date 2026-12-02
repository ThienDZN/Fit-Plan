import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import './styles.css';
import { configureSound, sfx } from './audio/sfx';
import { SkinContext } from './components/cosmetics';
import FxLayer, { CrystalIcon } from './components/FxLayer';
import { emitReward } from './components/fxBus';
import HienKimIcon from './components/HienKimIcon';
import ShopIcon from './components/ShopIcon';
import { claimDaily, earnedLastWeek } from './core/hienkim';
import { crystalBalance } from './core/shop';
import { personalTargetsFor } from './core/targets';
import Hero from './components/Hero';
import EvolveOverlay from './components/EvolveOverlay';
import MascotFloat, { type MascotContext } from './components/Mascot';
import OracleChat from './components/OracleChat';
import ProfileSetup from './components/ProfileSetup';
import { needsProfile } from './core/profile';
import MonthCalendar from './components/MonthCalendar';
import MonthCard from './components/MonthCard';
import { RANK_PALETTES } from './components/rankPalette';
import RecapCard from './components/RecapCard';
import SettingsCard from './components/SettingsCard';
import StarParallax from './components/StarParallax';
import SkyFx from './components/SkyFx';
import SwipeTabs from './components/SwipeTabs';
import TabBar, { type AppTab } from './components/TabBar';
import { todayKey, weekdayOf } from './core/dates';
import { evolution, TRANSLATE_STAGE } from './core/mascot';
import { RANKS, rankFor } from './core/rank';
import { loadReading } from './core/reading';
import { burnForDay, dayKind, kgForDay, lastWeekRecap, streakOf, totalBurn } from './core/summary';
import type { VocabWord } from './core/types';
import { useBackHandler } from './hooks/useBackHandler';
import { useStore } from './hooks/useStore';
import { backupDue, scheduleReminders, scheduleStudyReminders, writeBackup } from './native/device';
import { createDay } from './storage/seed';
import { STR } from './strings';

/** kcal đốt trong ngày để cá voi nền đạt sức sống tối đa. */
const WHALE_FULL_KCAL = 500;
/** Tổng phút tập đã xác nhận hôm nay để cá voi nền thật sự bơi (uốn mình, quẫy đuôi). */
const WHALE_SWIM_MIN = 30;

// Màn hình phụ tách chunk riêng: mở app nhanh hơn, tải khi cần.
const loadDayScreen = () => import('./components/DayScreen');
const DayScreen = lazy(loadDayScreen);
const StatsCard = lazy(() => import('./components/StatsCard'));
const ToeicScreen = lazy(() => import('./components/ToeicScreen'));
const ShopScreen = lazy(() => import('./components/ShopScreen'));
const MascotScreen = lazy(() => import('./components/MascotScreen'));
const TranslatePopup = lazy(() => import('./components/TranslatePopup'));

/** Kỹ năng Dịch câu tự hiện: lần đầu sau 45 giây, rồi mỗi 15 phút. */
const TRANSLATE_FIRST_MS = 45 * 1000;
const TRANSLATE_EVERY_MS = 15 * 60 * 1000;

const initialNow = new Date();
const TABS: readonly AppTab[] = ['gymmer', 'stats', 'toeic', 'mascot'];

export default function App() {
  const {
    store,
    ensureDay,
    updateDay,
    updateSettings,
    setWeight,
    setBodyCheck,
    addWord,
    deleteWord,
    saveReading,
    markMastered,
    unmarkMastered,
    evolveMascot,
    updateHienKim,
    buyItem,
    equipItem,
    applyStreakSave,
    claimStreakBonus,
    grantStreakSkinIfReady,
    saveProfile,
    clearAll,
    importJson,
  } = useStore();

  const [tab, setTab] = useState<AppTab>('gymmer');
  const [showSettings, setShowSettings] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => todayKey(initialNow));
  const [viewYear, setViewYear] = useState(() => initialNow.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => initialNow.getMonth());
  const [vocabToast, setVocabToast] = useState<VocabWord | null>(null);
  const [skinToast, setSkinToast] = useState(false);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const settingsPanelRef = useRef<HTMLDivElement>(null);
  const today = todayKey(initialNow);

  // Back: từ tab khác về tab Gym; đóng cài đặt.
  useBackHandler(tab !== 'gymmer', () => setTab('gymmer'));
  useBackHandler(showSettings, () => setShowSettings(false));

  // Tải trước màn chi tiết ngày khi app đã rảnh.
  useEffect(() => {
    const t = window.setTimeout(() => void loadDayScreen(), 2500);
    return () => window.clearTimeout(t);
  }, []);

  // Âm thanh: bật/tắt theo Cài đặt, giọng Nhãn Thần theo món đang dùng trong shop.
  useEffect(() => {
    configureSound({ enabled: store.settings.sound !== false, voice: store.shop.equipped.voice });
  }, [store.settings.sound, store.shop.equipped.voice]);

  useEffect(() => {
    ensureDay(selectedDate);
  }, [selectedDate, ensureDay]);

  useEffect(() => {
    if (!showSettings) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    settingsPanelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSettings(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [showSettings]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (store.toeicWords.length > 0) {
        setVocabToast(store.toeicWords[Math.floor(Math.random() * store.toeicWords.length)]);
      }
    }, 30 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [store.toeicWords]);

  useEffect(() => {
    if (!vocabToast) return;
    const t = window.setTimeout(() => setVocabToast(null), 10000);
    return () => window.clearTimeout(t);
  }, [vocabToast]);

  // Chuỗi đủ 10 ngày: tự nhận skin Nhãn Thần Đại Dương (đứt chuỗi trước đó thì không có gì).
  useEffect(() => {
    if (grantStreakSkinIfReady(today)) {
      sfx('success');
      setSkinToast(true);
    }
  }, [store, today, grantStreakSkinIfReady]);

  useEffect(() => {
    if (!skinToast) return;
    const t = window.setTimeout(() => setSkinToast(false), 9000);
    return () => window.clearTimeout(t);
  }, [skinToast]);

  // Lên lịch lại thông báo nhắc tập mỗi khi dữ liệu đổi (gộp trong 0,8 giây).
  useEffect(() => {
    const t = window.setTimeout(() => {
      scheduleReminders(store, today).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
  }, [store, today]);

  // Nhắc ôn TOEIC: lập lại khi sổ từ vựng, trạng thái thuộc hoặc cài đặt đổi (không phải mỗi lần store đổi).
  useEffect(() => {
    const t = window.setTimeout(() => {
      scheduleStudyReminders(store, today).catch(() => {});
    }, 1200);
    return () => window.clearTimeout(t);
    // Cố ý chỉ phụ thuộc phần dữ liệu ảnh hưởng nội dung nhắc.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.toeicWords, store.mastered, store.settings.studyRemind, today]);

  // Tự sao lưu tuần: chỉ kiểm tra một lần lúc mở app.
  const backupChecked = useRef(false);
  useEffect(() => {
    if (backupChecked.current) return;
    backupChecked.current = true;
    if (backupDue(store, today)) {
      writeBackup(store, today)
        .then(() => updateSettings({ lastBackup: today }))
        .catch(() => {});
    }
  }, [store, today, updateSettings]);

  const backupNow = async () => {
    const path = await writeBackup(store, today);
    updateSettings({ lastBackup: today });
    return path;
  };

  // Màu nhấn của app đổi theo rank hiện tại.
  const palette =
    RANK_PALETTES[Math.max(0, RANKS.indexOf(rankFor(totalBurn(store)).current))] ?? RANK_PALETTES[0];
  const rankStyle = { '--rank-main': palette.main, '--rank-glow': palette.glow } as CSSProperties;

  // Tóm tắt tuần trước hiện từ thứ Hai tới thứ Tư, nếu tuần đó có ghi gì.
  const recap = lastWeekRecap(store, today);
  const weekday = weekdayOf(today);
  const showRecap = weekday >= 1 && weekday <= 3 && recap.trained + recap.rested > 0;

  const masteredCount = Object.keys(store.mastered).length;
  // Bản 4.5: tiến hóa bằng hiện kim không gian.
  const hkBalance = store.hienKim.balance;
  const evo = useMemo(() => evolution(store.mascotStage, hkBalance), [store.mascotStage, hkBalance]);

  // Quà hiện kim mỗi ngày: tự nhận khi mở app (một lần/ngày).
  useEffect(() => {
    updateHienKim((h) => claimDaily(h, today));
  }, [updateHienKim, today]);

  // Số dư hiện kim tăng -> báo "+N hiện kim".
  const [hkToast, setHkToast] = useState<{ n: number; key: number } | null>(null);
  const hkRef = useRef<number | null>(null);
  useEffect(() => {
    const prev = hkRef.current;
    hkRef.current = hkBalance;
    if (prev != null && hkBalance > prev) {
      sfx('coin');
      setHkToast({ n: hkBalance - prev, key: Date.now() });
    }
  }, [hkBalance]);
  useEffect(() => {
    if (!hkToast) return;
    const t = window.setTimeout(() => setHkToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [hkToast]);
  const [levelCount, setLevelCount] = useState(10);
  useEffect(() => {
    loadReading()
      .then((list) => setLevelCount(list.length))
      .catch(() => {});
  }, []);

  const [openedAt] = useState(() => Date.now());
  const mascotCtx: MascotContext = {
    evo,
    today: dayKind(store.days[today]),
    place: tab,
    hour: new Date(openedAt).getHours(),
    streak: streakOf(store, today).current,
    words: store.toeicWords,
    passed: Object.values(store.reading).filter((r) => r.passed).length,
    levels: levelCount,
    lastWeek: earnedLastWeek(store.hienKim, today),
    recap,
    kg: kgForDay(store, today),
    goalKg: store.settings.goal,
    totalKcal: Math.round(totalBurn(store)),
    rankName: rankFor(totalBurn(store)).current.name,
  };
  const [chatOpen, setChatOpen] = useState(false);


  const [evolvedTo, setEvolvedTo] = useState<number | null>(null);
  const evolve = useCallback(() => {
    const stage = evolveMascot();
    if (stage != null) setEvolvedTo(stage);
  }, [evolveMascot]);
  const seedWords = useCallback((list: VocabWord[]) => list.forEach(addWord), [addWord]);
  const wornSkin = store.shop.equipped.skin;
  const pickSkin = useCallback(
    (id: string | null) => {
      if (id) equipItem(id, true);
      else if (wornSkin) equipItem(wornSkin, false);
    },
    [equipItem, wornSkin],
  );

  // Kỹ năng Lv6 Dịch câu: Nhãn Thần tự bật câu đố lên màn hình (tắt được ở tab Nhãn Thần).
  const autoTranslate = evo.index >= TRANSLATE_STAGE && store.settings.autoTranslate !== false;
  const [translateOpen, setTranslateOpen] = useState(false);
  const busyRef = useRef(false);
  const busy = chatOpen || showSettings || showShop || openDay != null || evolvedTo != null || translateOpen;
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);
  useEffect(() => {
    if (!autoTranslate) return;
    let next = Date.now() + TRANSLATE_FIRST_MS;
    const id = window.setInterval(() => {
      if (Date.now() < next || document.hidden) return;
      // Đang mở hộp thoại / màn khác (bài test, Thách đấu…) thì đợi lần sau.
      if (busyRef.current || document.querySelector('[aria-modal="true"]')) return;
      next = Date.now() + TRANSLATE_EVERY_MS;
      setTranslateOpen(true);
    }, 5000);
    return () => window.clearInterval(id);
  }, [autoTranslate]);

  const kg = kgForDay(store, selectedDate);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitplan-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const changeView = (y: number, m: number) => {
    setViewYear(y);
    setViewMonth(m);
  };

  const balance = crystalBalance(store);
  // Số dư tăng (chốt nhiệm vụ, đủ bước, thưởng chuỗi) -> báo "+N tinh thạch".
  // Theo dõi số dư thay vì từng nơi tự báo, nên mọi nguồn thưởng đều hiện.
  const earnedRef = useRef<number | null>(null);
  const earned = balance + store.shop.purchases.reduce((s, p) => s + p.price, 0);
  useEffect(() => {
    const prev = earnedRef.current;
    earnedRef.current = earned;
    if (prev != null && earned > prev) {
      const t = window.setTimeout(() => emitReward(earned - prev), 350);
      return () => window.clearTimeout(t);
    }
  }, [earned]);

  // Cá voi nền khoẻ dần theo kcal đã đốt hôm nay; đủ WHALE_FULL_KCAL là sung sức nhất.
  const todayDay = store.days[today];
  const whaleVigor = todayDay ? Math.min(1, burnForDay(store, today, todayDay) / WHALE_FULL_KCAL) : 0;

  const whaleSwim = !!todayDay?.work && todayDay.ss.reduce((m, s) => m + s.min, 0) >= WHALE_SWIM_MIN;

  return (
    <SkinContext.Provider value={store.shop.equipped.skin}>
      <StarParallax />
      <SkyFx vigor={whaleVigor} swim={whaleSwim} />
      <FxLayer effects={store.shop.equipped.effects} />
      {!chatOpen && (
        <MascotFloat
          ctx={mascotCtx}
          onOpen={() => {
            sfx('open');
            setChatOpen(true);
          }}
        />
      )}
      {chatOpen && (
        <OracleChat
          ctx={mascotCtx}
          aiBaseUrl={store.settings.aiBaseUrl}
          aiModel={store.settings.aiModel}
          onClose={() => setChatOpen(false)}
        />
      )}
      {needsProfile(store) && <ProfileSetup onSave={saveProfile} />}
      {evolvedTo != null && <EvolveOverlay stage={evolvedTo} onClose={() => setEvolvedTo(null)} />}
      {translateOpen && (
        <Suspense fallback={null}>
          <TranslatePopup
            words={store.toeicWords}
            hk={store.hienKim}
            today={today}
            onHk={updateHienKim}
            onClose={() => setTranslateOpen(false)}
          />
        </Suspense>
      )}

      <div className="app" style={rankStyle}>
        <header className="app-header">
          <TabBar tab={tab} onChange={setTab} />
          {/* Hai ví xếp chồng: tinh thạch (shop) và hiện kim (tab Nhãn Thần). */}
          <div className="wallet-stack">
            <button
              type="button"
              className="crystal-chip"
              onClick={() => {
                sfx('open');
                setShowShop(true);
              }}
              aria-label={`${STR.shop.open}: ${balance} ${STR.shop.currency}`}
            >
              <CrystalIcon size={14} />
              <span>{Math.max(0, balance).toLocaleString('vi-VN')}</span>
            </button>
            <button
              type="button"
              className="hk-chip"
              onClick={() => {
                sfx('open');
                setTab('mascot');
              }}
              aria-label={`${STR.hk.name}: ${hkBalance}`}
            >
              <HienKimIcon size={14} />
              <span>{hkBalance.toLocaleString('vi-VN')}</span>
            </button>
          </div>
          <button
            type="button"
            className="shop-btn"
            onClick={() => {
              sfx('open');
              setShowShop(true);
            }}
            aria-label={STR.shop.open}
          >
            <ShopIcon size={44} />
          </button>
          <button
            type="button"
            className="gear-btn"
            onClick={() => setShowSettings(true)}
            aria-label={STR.cards.settings}
          >
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        </header>

        <SwipeTabs
          tabs={TABS}
          tab={tab}
          onChange={setTab}
          panes={{
            gymmer: (
              <>
                <Hero
                  store={store}
                  todayKey={today}
                  kg={kg}
                  onBodyCheck={setBodyCheck}
                  onRescueStreak={applyStreakSave}
                  onClaimStreak={() => claimStreakBonus(today)}
                />
                {showRecap && <RecapCard recap={recap} />}
                <MonthCalendar
                  store={store}
                  selectedDate={selectedDate}
                  today={today}
                  viewYear={viewYear}
                  viewMonth={viewMonth}
                  onSelect={(k) => {
                    setSelectedDate(k);
                    setOpenDay(k);
                  }}
                  onViewMonth={changeView}
                />
                <MonthCard store={store} viewYear={viewYear} viewMonth={viewMonth} onViewMonth={changeView} />
              </>
            ),
            stats: (
              <Suspense fallback={null}>
                <StatsCard store={store} todayKey={today} kg={kg} onSetWeight={setWeight} />
              </Suspense>
            ),
            toeic: (
              <Suspense fallback={null}>
                <ToeicScreen
                  words={store.toeicWords}
                  reading={store.reading}
                  mastered={store.mastered}
                  onMastered={markMastered}
                  onForget={unmarkMastered}
                  onDelete={deleteWord}
                  onSeed={seedWords}
                  onSaveReading={saveReading}
                  hk={store.hienKim}
                  today={today}
                  onHk={updateHienKim}
                  aiBaseUrl={store.settings.aiBaseUrl}
                  aiModel={store.settings.aiModel}
                />
              </Suspense>
            ),
            mascot: (
              <Suspense fallback={null}>
                <MascotScreen
                  evo={evo}
                  hk={store.hienKim}
                  today={today}
                  mastered={masteredCount}
                  onEvolve={evolve}
                  autoTranslate={store.settings.autoTranslate !== false}
                  onAutoTranslate={(on) => updateSettings({ autoTranslate: on })}
                  ownedSkins={store.shop.owned}
                  onPickSkin={pickSkin}
                />
              </Suspense>
            ),
          }}
        />

        {openDay && (
          <Suspense fallback={null}>
            <DayScreen
              store={store}
              day={store.days[openDay] ?? createDay(openDay)}
              kg={kgForDay(store, openDay)}
              dateKey={openDay}
              today={today}
              settings={store.settings}
              onSelectDate={setOpenDay}
              onChangeDay={(updater) => updateDay(openDay, updater)}
              onClose={() => setOpenDay(null)}
            />
          </Suspense>
        )}

        {showSettings && (
          <div
            className="settings-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowSettings(false);
            }}
          >
            <div
              className="settings-panel"
              ref={settingsPanelRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
            >
              <div className="settings-head">
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => setShowSettings(false)}
                  aria-label="Đóng cài đặt"
                >
                  ×
                </button>
              </div>
              <SettingsCard
                settings={store.settings}
                personal={personalTargetsFor(store, today)}
                currentKg={kg}
                onUpdate={updateSettings}
                onExport={exportJson}
                onImport={importJson}
                onClear={clearAll}
                onBackupNow={backupNow}
              />
            </div>
          </div>
        )}

        {showShop && (
          <Suspense fallback={null}>
            <ShopScreen
              store={store}
              todayKey={today}
              onBuy={(id) => buyItem(id, today)}
              onEquip={equipItem}
              onClose={() => setShowShop(false)}
            />
          </Suspense>
        )}

        {hkToast && (
          <div key={hkToast.key} className="reward-toast hk-toast" role="status">
            <HienKimIcon size={22} />
            <strong>+{hkToast.n}</strong>
            <span>{STR.hk.short}</span>
          </div>
        )}

        {skinToast && (
          <button type="button" className="skin-unlock-toast" onClick={() => setSkinToast(false)} role="status">
            <strong>{STR.streak.skinUnlocked}</strong>
          </button>
        )}
        {vocabToast && (
          <div className="vocab-toast" role="status">
            <span className="muted">{STR.toeic.randomWord}</span>
            <strong>{vocabToast.en}</strong>
            <span>{vocabToast.vi}</span>
            <button type="button" className="btn btn-icon" onClick={() => setVocabToast(null)}>
              ×
            </button>
          </div>
        )}
      </div>
    </SkinContext.Provider>
  );
}
