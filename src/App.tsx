import { useEffect, useRef, useState } from 'react';
import './styles.css';
import DayScreen from './components/DayScreen';
import Hero from './components/Hero';
import MonthCalendar from './components/MonthCalendar';
import StatsCard from './components/StatsCard';
import MonthCard from './components/MonthCard';
import SettingsCard from './components/SettingsCard';
import TabBar, { type AppTab } from './components/TabBar';
import ToeicCard from './components/ToeicCard';
import { todayKey } from './core/dates';
import { kgForDay } from './core/summary';
import type { VocabWord } from './core/types';
import { useStore } from './hooks/useStore';
import { createDay } from './storage/seed';
import { STR } from './strings';

const initialNow = new Date();

export default function App() {
  const {
    store,
    ensureDay,
    updateDay,
    updateSettings,
    setWeight,
    setBodyCheck,
    saveMeasurement,
    deleteMeasurement,
    addWord,
    deleteWord,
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

  return (
    <div className="app">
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

      {tab === 'gymmer' ? (
        <>
          <Hero store={store} todayKey={today} kg={kg} onBodyCheck={setBodyCheck} />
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
            onViewMonth={(y, m) => {
              setViewYear(y);
              setViewMonth(m);
            }}
          />
          <MonthCard
            store={store}
            viewYear={viewYear}
            viewMonth={viewMonth}
            onViewMonth={(y, m) => {
              setViewYear(y);
              setViewMonth(m);
            }}
          />
        </>
      ) : tab === 'stats' ? (
        <StatsCard
          store={store}
          todayKey={today}
          kg={kg}
          onSetWeight={setWeight}
          onSaveMeasurement={saveMeasurement}
          onDeleteMeasurement={deleteMeasurement}
        />
      ) : (
        <ToeicCard
            words={store.toeicWords}
            onAdd={addWord}
            onDelete={deleteWord}
            onSeed={(list) => list.forEach(addWord)}
          />
      )}

      {openDay && (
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
            />
          </div>
        </div>
      )}

      <footer className="footer">{STR.estimateNote}</footer>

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
  );
}
