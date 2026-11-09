import { useEffect, useRef, useState } from 'react';
import { APP_VERSION } from '../config';
import { ACTIVITY_FACTORS } from '../core/bodyCheck';
import type { ActivityLevel, Gender, Settings } from '../core/types';
import { DEFAULT_AI_BASE, DEFAULT_AI_MODEL, loadAiKey, saveAiKey } from '../native/ai';
import { isNative, requestNotifyPermission } from '../native/device';
import { STR } from '../strings';

interface Props {
  settings: Settings;
  currentKg: number;
  onUpdate: (patch: Partial<Settings>) => void;
  onExport: () => void;
  onImport: (raw: unknown) => void;
  onClear: () => void;
  /** Ghi file sao lưu ngay; trả về đường dẫn file. */
  onBackupNow: () => Promise<string>;
}

export default function SettingsCard({
  settings,
  currentKg,
  onUpdate,
  onExport,
  onImport,
  onClear,
  onBackupNow,
}: Props) {
  const native = isNative();
  const [deviceMsg, setDeviceMsg] = useState<string | null>(null);
  const [aiKey, setAiKey] = useState(loadAiKey);
  const [showKey, setShowKey] = useState(false);

  const toggleRemind = async (on: boolean) => {
    setDeviceMsg(null);
    if (on && !(await requestNotifyPermission())) {
      setDeviceMsg(STR.settings.remindDenied);
      return;
    }
    onUpdate({ remind: on });
  };

  const backupNow = async () => {
    try {
      setDeviceMsg(STR.settings.backupDone(await onBackupNow()));
    } catch {
      setDeviceMsg(STR.settings.backupFail);
    }
  };

  const fileRef = useRef<HTMLInputElement>(null);
  const [height, setHeight] = useState<string>(
    settings.heightCm != null ? String(settings.heightCm) : '',
  );
  const [age, setAge] = useState<string>(settings.age != null ? String(settings.age) : '');
  const gender: Gender = settings.gender ?? 'male';
  const activity: ActivityLevel = settings.activity ?? 'light';

  useEffect(() => {
    const h = Number(height);
    const a = Number(age);
    if (!h || !a) return;
    // Mifflin-St Jeor, nhân hệ số vận động đang chọn
    const bmr = 10 * currentKg + 6.25 * h - 5 * a + (gender === 'female' ? -161 : 5);
    const factor = ACTIVITY_FACTORS.find((x) => x.key === activity)?.factor ?? 1.2;
    onUpdate({ base: Math.round(bmr * factor), heightCm: h, age: a });
  }, [height, age, currentKg, gender, activity, onUpdate]);

  const handleImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImport(JSON.parse(String(reader.result)));
      } catch {
        // bỏ qua file JSON không hợp lệ
      }
    };
    reader.readAsText(file);
  };

  return (
    <section className="card">
      <h2 className="card-title">{STR.cards.settings}</h2>
      <p className="muted">{STR.settings.estimate}</p>
      <p className="app-version">
        {STR.settings.version} <strong>{APP_VERSION}</strong>
      </p>

      <div className="grid2">
        <label className="field">
          <span>{STR.settings.base}</span>
          <input
            type="number"
            value={settings.base}
            onChange={(e) => onUpdate({ base: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          <span>{STR.settings.height}</span>
          <input
            type="number"
            inputMode="numeric"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
          />
        </label>
        <label className="field">
          <span>{STR.settings.age}</span>
          <input
            type="number"
            inputMode="numeric"
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />
        </label>
      </div>

      <fieldset className="oil-seg">
        <legend>{STR.settings.gender}</legend>
        {(['male', 'female'] as Gender[]).map((g) => (
          <label key={g} className={gender === g ? 'active' : ''}>
            <input
              type="radio"
              name="gender"
              value={g}
              checked={gender === g}
              onChange={() => onUpdate({ gender: g })}
            />
            <span>{g === 'male' ? STR.settings.male : STR.settings.female}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="oil-seg oil-wrap">
        <legend>{STR.settings.activity}</legend>
        {ACTIVITY_FACTORS.map((a) => (
          <label key={a.key} className={activity === a.key ? 'active' : ''}>
            <input
              type="radio"
              name="activity"
              value={a.key}
              checked={activity === a.key}
              onChange={() => onUpdate({ activity: a.key })}
            />
            <span>{STR.bodyCheck.activityLevels[a.key]}</span>
          </label>
        ))}
      </fieldset>
      <p className="muted settings-hint">{STR.settings.baseHint}</p>

      <div className="grid2">
        <label className="field">
          <span>{STR.settings.def}</span>
          <input
            type="number"
            value={settings.def}
            onChange={(e) => onUpdate({ def: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          <span>{STR.settings.goal}</span>
          <input
            type="number"
            step="0.1"
            value={settings.goal}
            onChange={(e) => onUpdate({ goal: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          <span>{STR.settings.sug}</span>
          <input
            type="number"
            value={settings.sug}
            onChange={(e) => onUpdate({ sug: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          <span>{STR.settings.protMin}</span>
          <input
            type="number"
            value={settings.protMin}
            onChange={(e) => onUpdate({ protMin: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          <span>{STR.settings.alarm}</span>
          <input
            type="time"
            value={settings.alarm}
            onChange={(e) => onUpdate({ alarm: e.target.value })}
          />
        </label>
      </div>

      <div className="device-opts">
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={!!settings.remind}
            disabled={!native}
            onChange={(e) => void toggleRemind(e.target.checked)}
          />
          <span>
            <strong>{STR.settings.remind}</strong>
            <em>{native ? STR.settings.remindHint : STR.settings.nativeOnly}</em>
          </span>
        </label>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={!!settings.autoBackup}
            disabled={!native}
            onChange={(e) => onUpdate({ autoBackup: e.target.checked })}
          />
          <span>
            <strong>{STR.settings.autoBackup}</strong>
            <em>
              {native ? STR.settings.autoBackupHint : STR.settings.nativeOnly}
              {settings.lastBackup ? ` ${STR.settings.lastBackup(settings.lastBackup)}` : ''}
            </em>
          </span>
        </label>
        {native && (
          <button type="button" className="btn" onClick={() => void backupNow()}>
            {STR.settings.backupNow}
          </button>
        )}
        {deviceMsg && <p className="muted device-msg">{deviceMsg}</p>}
      </div>

      <div className="ai-opts">
        <h3 className="ai-title">{STR.settings.aiTitle}</h3>
        <p className="muted">{STR.settings.aiHint}</p>
        <label className="field">
          <span>{STR.settings.aiBaseUrl}</span>
          <input
            type="url"
            inputMode="url"
            placeholder={DEFAULT_AI_BASE}
            value={settings.aiBaseUrl ?? ''}
            onChange={(e) => onUpdate({ aiBaseUrl: e.target.value.trim() || undefined })}
          />
        </label>
        <label className="field">
          <span>{STR.settings.aiModel}</span>
          <input
            type="text"
            placeholder={DEFAULT_AI_MODEL}
            value={settings.aiModel ?? ''}
            onChange={(e) => onUpdate({ aiModel: e.target.value.trim() || undefined })}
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
              value={aiKey}
              onChange={(e) => {
                setAiKey(e.target.value);
                saveAiKey(e.target.value);
              }}
            />
            <button type="button" className="btn btn-ghost" onClick={() => setShowKey((v) => !v)}>
              {showKey ? STR.settings.aiHide : STR.settings.aiShow}
            </button>
          </span>
        </label>
        <p className="muted ai-note">{STR.settings.aiKeyNote}</p>
      </div>

      <div className="btn-row">
        <button type="button" className="btn" onClick={onExport}>
          {STR.settings.export}
        </button>
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          {STR.settings.import}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImport(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            if (window.confirm(STR.settings.clearConfirm)) onClear();
          }}
        >
          {STR.settings.clear}
        </button>
      </div>
    </section>
  );
}
