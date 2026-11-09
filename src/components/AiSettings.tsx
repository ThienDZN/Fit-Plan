import { useEffect, useState } from 'react';
import type { Settings } from '../core/types';
import { DEFAULT_AI_BASE, DEFAULT_AI_MODEL, loadAiKey, saveAiKey, unlockWithBiometric } from '../native/ai';
import { STR } from '../strings';

interface Props {
  settings: Settings;
  onUpdate: (patch: Partial<Settings>) => void;
}

/**
 * "Não AI cho Nhãn Thần": nhập Base URL, Model, API key. Đã lưu key thì cả
 * mục bị khoá và ẩn; muốn xem/sửa phải quét vân tay. Đóng Cài đặt hoặc
 * chuyển app xuống nền thì tự khoá lại.
 */
export default function AiSettings({ settings, onUpdate }: Props) {
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [base, setBase] = useState(settings.aiBaseUrl ?? '');
  const [model, setModel] = useState(settings.aiModel ?? '');
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadAiKey()
      .then((k) => alive && setSavedKey(k))
      .catch(() => alive && setSavedKey(''));
    return () => {
      alive = false;
    };
  }, []);

  // Chuyển sang app khác là khoá lại ngay.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        setUnlocked(false);
        setShowKey(false);
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  if (savedKey == null) return null;
  const locked = savedKey !== '' && !unlocked;

  const unlock = async () => {
    setMsg(null);
    const r = await unlockWithBiometric(STR.settings.aiUnlockTitle, STR.settings.aiUnlockSub);
    if (r === 'cancelled') {
      setMsg(STR.settings.aiUnlockFail);
      return;
    }
    if (r === 'web') setMsg(STR.settings.aiWebNoBiometric);
    setBase(settings.aiBaseUrl ?? '');
    setModel(settings.aiModel ?? '');
    setKey(savedKey);
    setUnlocked(true);
  };

  const save = async () => {
    try {
      await saveAiKey(key);
      onUpdate({ aiBaseUrl: base.trim() || undefined, aiModel: model.trim() || undefined });
      setSavedKey(key.trim());
      setKey('');
      setShowKey(false);
      setUnlocked(false);
      setMsg(key.trim() ? STR.settings.aiSaved : STR.settings.aiRemoved);
    } catch {
      setMsg(STR.settings.aiSaveFail);
    }
  };

  return (
    <div className="ai-opts">
      <h3 className="ai-title">{STR.settings.aiTitle}</h3>

      {locked ? (
        <div className="ai-locked">
          <span className="ai-lock-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          </span>
          <div>
            <strong>{STR.settings.aiLocked}</strong>
            <em>{STR.settings.aiLockedHint}</em>
          </div>
          <button type="button" className="btn btn-primary ai-unlock" onClick={() => void unlock()}>
            {STR.settings.aiUnlock}
          </button>
        </div>
      ) : (
        <>
          <p className="muted">{STR.settings.aiHint}</p>
          <label className="field">
            <span>{STR.settings.aiBaseUrl}</span>
            <input
              type="url"
              inputMode="url"
              placeholder={DEFAULT_AI_BASE}
              value={base}
              onChange={(e) => setBase(e.target.value)}
            />
          </label>
          <label className="field">
            <span>{STR.settings.aiModel}</span>
            <input
              type="text"
              placeholder={DEFAULT_AI_MODEL}
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
          </label>
          <label className="field">
            <span>{STR.settings.aiKey}</span>
            <span className="ai-key-row">
              <input
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                placeholder="sk-…"
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
              <button type="button" className="btn btn-ghost" onClick={() => setShowKey((v) => !v)}>
                {showKey ? STR.settings.aiHide : STR.settings.aiShow}
              </button>
            </span>
          </label>
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={() => void save()}>
              {key.trim() ? STR.settings.aiSaveLock : STR.settings.aiSaveNoKey}
            </button>
          </div>
        </>
      )}
      {msg && <p className="muted device-msg">{msg}</p>}
      <p className="muted ai-note">{STR.settings.aiKeyNote}</p>
    </div>
  );
}
