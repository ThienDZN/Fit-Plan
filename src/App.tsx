import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import './styles.css';
import Hero from './components/Hero';
import MascotFloat, { EvolveOverlay, type MascotContext } from './components/Mascot';
import OracleChat from './components/OracleChat';
import MonthCalendar from './components/MonthCalendar';
import MonthCard from './components/MonthCard';
import { RANK_PALETTES } from './components/rankPalette';
import RecapCard from './components/RecapCard';
import SettingsCard from './components/SettingsCard';
import StarParallax from './components/StarParallax';
import SwipeTabs from './components/SwipeTabs';
import TabBar, { type AppTab } from './components/TabBar';
import { todayKey, weekdayOf } from './core/dates';
import { evolution, masteredLastWeek } from './core/mascot';
import { RANKS, rankFor } from './core/rank';
import { loadReading } from './core/reading';
import { dayKind, kgForDay, lastWeekRecap, streakOf, totalBurn } from './core/summary';
import type { VocabWord } from './core/types';
import { useBackHandler } from './hooks/useBackHandler';
import { useStore } from './hooks/useStore';
import { backupDue, scheduleReminders, writeBackup } from './native/device';
import { createDay } from './storage/seed';
import { STR } from './strings';

// Màn hình phụ tách chunk riêng: mở app nhanh hơn, tải khi cần.
const loadDayScreen = () => import('./components/DayScreen');
const DayScreen = lazy(loadDayScreen);
const StatsCard = lazy(() => import('./components/StatsCard'));
const ToeicScreen = lazy(() => import('./components/ToeicScreen'));

const initialNow = new Date();
const TABS: readonly AppTab[] = ['gymmer', 'stats', 'toeic'];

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
    evolveMascot,
    clearAll,
    importJson,
  } = useStore();

  const [tab, setTab] = useState<AppTab>('gymmer');
  const [showSettings, setShowSettings] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => todayKey(initialNow));
  const [viewYear, setViewYear] = useState(() => initialNow.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => initialNow.getMonth());
  const [vocabToast, setVocabToast] = useState<VocabWord | null>(null);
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

  // Lên lịch lại thông báo nhắc tập mỗi khi dữ liệu đổi (gộp trong 0,8 giây).
  useEffect(() => {
    const t = window.setTimeout(() => {
      scheduleReminders(store, today).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
  }, [store, today]);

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

  const evo = evolution(store.mascotStage, Object.keys(store.mastered).length);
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
    lastWeek: masteredLastWeek(store.mastered, openedAt),
    recap,
    kg: kgForDay(store, today),
    goalKg: store.settings.goal,
    totalKcal: Math.round(totalBurn(store)),
    rankName: rankFor(totalBurn(store)).current.name,
  };
  const [chatOpen, setChatOpen] = useState(false);

  const [evolvedTo, setEvolvedTo] = useState<number | null>(null);
  const evolve = () => {
    const stage = evolveMascot();
    if (stage != null) setEvolvedTo(stage);
  };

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

  return (
    <>
      <StarParallax />
      {!chatOpen && <MascotFloat ctx={mascotCtx} onOpen={() => setChatOpen(true)} />}
      {chatOpen && (
        <OracleChat
          ctx={mascotCtx}
          aiBaseUrl={store.settings.aiBaseUrl}
          aiModel={store.settings.aiModel}
          onClose={() => setChatOpen(false)}
        />
      )}
      {evolvedTo != null && <EvolveOverlay stage={evolvedTo} onClose={() => setEvolvedTo(null)} />}

      <div className="app" style={rankStyle}>
        <header className="app-header">
          <TabBar tab={tab} onChange={setTab} />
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
                <Hero store={store} todayKey={today} kg={kg} onBodyCheck={setBodyCheck} />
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
                  evo={evo}
                  onEvolve={evolve}
                  onDelete={deleteWord}
                  onSeed={(list) => list.forEach(addWord)}
                  onSaveReading={saveReading}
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
    </>
  );
}
