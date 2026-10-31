import { useEffect, useState } from 'react';
import './styles.css';
import DayBar from './components/DayBar';
import Hero from './components/Hero';
import MealCard from './components/MealCard';
import MonthCard from './components/MonthCard';
import SettingsCard from './components/SettingsCard';
import TabBar, { type AppTab } from './components/TabBar';
import TaskCard from './components/TaskCard';
import ToeicCard from './components/ToeicCard';
import WeightCard from './components/WeightCard';
import WorkoutCard from './components/WorkoutCard';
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
  const today = todayKey(initialNow);

  useEffect(() => {
    ensureDay(selectedDate);
  }, [selectedDate, ensureDay]);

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

  const day = store.days[selectedDate] ?? createDay(selectedDate);
  const kg = kgForDay(store, selectedDate);

  const selectDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    ensureDay(dateKey);
    requestAnimationFrame(() => {
      document.getElementById('day-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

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
      <TabBar tab={tab} onChange={setTab} />

      {tab === 'gymmer' ? (
        <>
          <Hero store={store} todayKey={today} />
          <DayBar store={store} selectedDate={selectedDate} today={today} onSelect={selectDate} />
          <WeightCard
            store={store}
            viewYear={viewYear}
            viewMonth={viewMonth}
            today={today}
            onSelectDate={selectDate}
            onViewMonth={(y, m) => {
              setViewYear(y);
              setViewMonth(m);
            }}
            onWeight={setWeight}
          />
          <WorkoutCard day={day} kg={kg} onChange={(d) => updateDay(selectedDate, () => d)} />
          <MealCard day={day} kg={kg} settings={store.settings} />
          <TaskCard
            day={day}
            kg={kg}
            settings={store.settings}
            onChange={(d) => updateDay(selectedDate, () => d)}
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
      ) : (
        <ToeicCard words={store.toeicWords} onAdd={addWord} onDelete={deleteWord} />
      )}

      <button
        type="button"
        className="gear-btn"
        onClick={() => setShowSettings(true)}
        aria-label={STR.cards.settings}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" />
        </svg>
      </button>

      {showSettings && (
        <div className="settings-overlay" role="dialog" aria-modal="true">
          <div className="settings-panel">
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
