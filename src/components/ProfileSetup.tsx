import { useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio/sfx';
import { ACTIVITY_FACTORS } from '../core/bodyCheck';
import { validProfile, type ProfileInput } from '../core/profile';
import type { ActivityLevel, Gender } from '../core/types';
import { STR } from '../strings';

/**
 * Màn nhập thông tin cơ thể bắt buộc: hiện khi máy chưa có thông tin cá nhân
 * (cài mới). Không đóng được cho tới khi nhập đủ.
 */
export default function ProfileSetup({ onSave }: { onSave: (p: ProfileInput) => void }) {
  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [goal, setGoal] = useState('');
  const [activity, setActivity] = useState<ActivityLevel>('light');
  const [error, setError] = useState(false);

  const submit = () => {
    const p: ProfileInput = {
      gender,
      age: Math.round(Number(age)),
      heightCm: Number(height),
      weight: Number(weight),
      goalWeight: Number(goal),
      activity,
    };
    if (!validProfile(p)) {
      setError(true);
      sfx('fail');
      return;
    }
    sfx('success');
    onSave(p);
  };

  const num = (label: string, value: string, set: (v: string) => void, step = '1') => (
    <label className="field">
      <span>{label}</span>
      <input type="number" inputMode="decimal" step={step} min={0} value={value} onChange={(e) => set(e.target.value)} />
    </label>
  );

  return createPortal(
    <div className="profile-setup" role="dialog" aria-modal="true" aria-label={STR.profile.title}>
      <form
        className="profile-sheet"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 className="card-title">{STR.profile.title}</h2>
        <p className="muted">{STR.profile.intro}</p>

        <fieldset className="oil-seg">
          <legend>{STR.profile.gender}</legend>
          {(['male', 'female'] as Gender[]).map((g) => (
            <label key={g} className={gender === g ? 'active' : ''}>
              <input type="radio" name="p-gender" checked={gender === g} onChange={() => setGender(g)} />
              <span>{g === 'male' ? STR.profile.male : STR.profile.female}</span>
            </label>
          ))}
        </fieldset>

        <div className="grid2 profile-grid">
          {num(STR.profile.age, age, setAge)}
          {num(STR.profile.height, height, setHeight)}
          {num(STR.profile.weight, weight, setWeight, '0.1')}
          {num(STR.profile.goal, goal, setGoal, '0.1')}
        </div>

        <div className="field-label">{STR.profile.activity}</div>
        <div className="profile-activity">
          {ACTIVITY_FACTORS.map((a) => (
            <button
              key={a.key}
              type="button"
              className={`bc-pick${activity === a.key ? ' active' : ''}`}
              aria-pressed={activity === a.key}
              onClick={() => setActivity(a.key)}
            >
              {STR.bodyCheck.activityLevels[a.key]}
            </button>
          ))}
        </div>

        {error && <p className="error">{STR.profile.invalid}</p>}
        <button type="submit" className="btn btn-primary profile-save">
          {STR.profile.save}
        </button>
      </form>
    </div>,
    document.body,
  );
}
