import { useState } from 'react';
import { speak } from '../native/speech';
import { STR } from '../strings';

/** Nút loa: bấm để nghe phát âm tiếng Anh của `text` (bản 4.5). */
export default function SpeakButton({ text, className = '' }: { text: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'on' | 'fail'>('idle');
  return (
    <button
      type="button"
      className={`speak-btn ${state} ${className}`.trim()}
      aria-label={`${STR.rewards.speak}: ${text}`}
      title={state === 'fail' ? STR.rewards.speakFail : STR.rewards.speak}
      onClick={(e) => {
        e.stopPropagation();
        void speak(text).then((ok) => {
          setState(ok ? 'on' : 'fail');
          window.setTimeout(() => setState('idle'), ok ? 900 : 2000);
        });
      }}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" fillOpacity="0.25" />
        <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
      </svg>
    </button>
  );
}
