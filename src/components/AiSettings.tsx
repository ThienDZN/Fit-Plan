import { useEffect, useState } from 'react';
import type { Settings } from '../core/types';
import {
  AI_PRESETS,
  AiError,
  DEFAULT_AI_BASE,
  DEFAULT_AI_MODEL,
  listModels,
  loadAiKey,
  normalizeBase,
  normalizeKey,
  saveAiKey,
  testAi,
  unlockWithBiometric,
} from '../native/ai';
import { isNative } from '../native/device';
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
  const [msg, setMsg] = useState<string | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState<'models' | 'test' | null>(null);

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
    // Trình duyệt không có vân tay: không mở khoá, chỉ cho xoá key để nhập lại.
    if (r === 'web') {
      setMsg(STR.settings.aiWebNoBiometric);
      return;
    }
    setBase(settings.aiBaseUrl ?? '');
    setModel(settings.aiModel ?? '');
    setKey(savedKey);
    setUnlocked(true);
  };

  /** Xoá key + Base URL + model (không để lộ gì nên không cần xác thực). */
  const reset = async () => {
    if (!window.confirm(STR.settings.aiResetConfirm)) return;
    try {
      await saveAiKey('');
      onUpdate({ aiBaseUrl: undefined, aiModel: undefined });
      setBase('');
      setModel('');
      setKey('');
      setSavedKey('');
      setMsg(STR.settings.aiRemoved);
    } catch {
      setMsg(STR.settings.aiSaveFail);
    }
  };

  const describe = (e: unknown) =>
    e instanceof AiError ? STR.settings.aiTestFail[e.kind] : STR.settings.aiTestFail.network;

  /** Tải danh sách model key được dùng; dịch vụ không hỗ trợ thì vẫn gõ tay được. */
  const loadModels = async () => {
    if (!normalizeKey(key)) {
      setMsg(STR.settings.aiNeedKey);
      return;
    }
    setBusy('models');
    setMsg(null);
    try {
      const list = await listModels(base || DEFAULT_AI_BASE, key);
      setModels(list);
      setMsg(list.length ? STR.settings.aiModelsFound(list.length) : STR.settings.aiModelsNone);
      if (list.length && !list.includes(model.trim())) setModel(list[0]);
    } catch (e) {
      setMsg(describe(e));
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    if (!normalizeKey(key)) {
      setMsg(STR.settings.aiNeedKey);
      return;
    }
    setBusy('test');
    setMsg(STR.settings.aiTesting);
    try {
      await testAi(
        { baseUrl: base || DEFAULT_AI_BASE, model: model.trim() || DEFAULT_AI_MODEL, key },
        (n) => setMsg(STR.oracle.retrying(n)),
      );
      setMsg(STR.settings.aiTestOk);
    } catch (e) {
      setMsg(describe(e));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    try {
      const clean = normalizeKey(key);
      await saveAiKey(clean);
      onUpdate({ aiBaseUrl: normalizeBase(base) || undefined, aiModel: model.trim() || undefined });
      setSavedKey(clean);
      setKey('');
      setUnlocked(false);
      setMsg(clean ? STR.settings.aiSaved : STR.settings.aiRemoved);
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
          {isNative() ? (
            <button type="button" className="btn btn-primary ai-unlock" onClick={() => void unlock()}>
              {STR.settings.aiUnlock}
            </button>
          ) : (
            <p className="muted ai-unlock">{STR.settings.aiWebNoBiometric}</p>
          )}
          <button type="button" className="btn btn-ghost ai-unlock" onClick={() => void reset()}>
            {STR.settings.aiReset}
          </button>
        </div>
      ) : (
        <>
          <p className="muted">{STR.settings.aiHint}</p>
          <div className="ai-presets" role="group" aria-label={STR.settings.aiPreset}>
            {AI_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`btn btn-ghost${normalizeBase(base) === p.baseUrl ? ' active' : ''}`}
                onClick={() => setBase(p.baseUrl)}
              >
                {p.label}
              </button>
            ))}
          </div>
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
              list="ai-model-list"
              onChange={(e) => setModel(e.target.value)}
            />
            <datalist id="ai-model-list">
              {models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>{STR.settings.aiKey}</span>
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-…"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </label>
          <div className="btn-row">
            <button type="button" className="btn" disabled={busy != null} onClick={() => void loadModels()}>
              {busy === 'models' ? STR.settings.aiLoading : STR.settings.aiLoadModels}
            </button>
            <button type="button" className="btn" disabled={busy != null} onClick={() => void test()}>
              {busy === 'test' ? STR.settings.aiLoading : STR.settings.aiTest}
            </button>
            <button type="button" className="btn btn-primary" disabled={busy != null} onClick={() => void save()}>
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
