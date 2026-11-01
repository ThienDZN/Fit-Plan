import { useState } from 'react';
import { canSpeak, speak } from '../core/speech';
import { STR } from '../strings';

interface Props {
  /** Từ cần đọc. */
  text: string;
  size?: number;
  /** Hiện thêm nhãn chữ bên cạnh. */
  label?: string;
}

/**
 * Nút loa phát âm một từ tiếng Anh.
 *
 * Máy không có giọng đọc tiếng Anh (một số máy Android thiếu
 * Google TTS) thì nút vẫn hiện nhưng báo "máy chưa có giọng đọc".
 */
export default function SpeakerButton({ text, size = 20, label }: Props) {
  const [failed, setFailed] = useState(false);
  // Không cần state: chỉ đọc một lần lúc render, máy có hỗ trợ hay không
  // không đổi trong lúc app chạy.
  const supported = canSpeak();

  const play = () => {
    const ok = speak(text);
    setFailed(!ok);
    if (!ok) window.setTimeout(() => setFailed(false), 2600);
  };

  return (
    <span className="speaker-wrap">
      <button
        type="button"
        className={`speaker-btn${failed ? ' failed' : ''}`}
        onClick={play}
        aria-label={`${STR.toeic.listen} ${text}`}
        title={supported ? STR.toeic.listen : STR.toeic.noVoice}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {/* loa */}
          <path d="M4 9.2h3.1L12 5.4v13.2L7.1 14.8H4z" fill="currentColor" stroke="none" opacity="0.9" />
          {/* hai cung sóng */}
          <path d="M15.4 9.1a4 4 0 0 1 0 5.8" />
          <path d="M18.1 6.6a7.6 7.6 0 0 1 0 10.8" />
        </svg>
        {label && <em>{label}</em>}
      </button>
      {failed && <span className="speaker-note">{STR.toeic.noVoice}</span>}
    </span>
  );
}
