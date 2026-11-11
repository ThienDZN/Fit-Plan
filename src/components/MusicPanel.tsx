import { useState } from 'react';
import { useMusicState } from '../hooks/useMusicState';
import { sfx } from '../audio/sfx';
import { isNative } from '../native/device';
import {
  addTracks,
  listTracks,
  nextTrack,
  pauseMusic,
  playShuffled,
  prevTrack,
  removeTrack,
  resumeMusic,
  stopMusic,
  type Track,
} from '../native/music';
import { STR } from '../strings';

const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICON = {
  play: 'M8 5v14l11-7Z',
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
  next: 'M6 6l8.5 6L6 18ZM16 6h2v12h-2z',
  prev: 'M18 6l-8.5 6L18 18ZM6 6h2v12H6z',
  stop: 'M6 6h12v12H6z',
  shuffle:
    'M17 3l4 4-4 4V8h-2.6l-2.2 3-1.3-1.7L13.4 6H17zM3 6h4.6l8.8 12H17v-3l4 4-4 4v-3h-2.6L5.6 8H3zM3 16h2.6l2.3-3.1 1.3 1.7L7.6 18H3z',
  trash: 'M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7z',
};

/** Mục Music trong tab TOEIC: thêm nhạc, phát xáo trộn, điều khiển. */
export default function MusicPanel() {
  const [tracks, setTracks] = useState<Track[]>(() => listTracks());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const state = useMusicState();

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      setTracks(await addTracks());
    } catch {
      setError(STR.music.addError);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setTracks(await removeTrack(id));
  };

  const start = async () => {
    sfx('tap');
    setError(null);
    try {
      await playShuffled(tracks);
    } catch {
      setError(STR.music.error);
    }
  };

  return (
    <section className="card music-card">
      <h2 className="card-title">{STR.music.title}</h2>
      <p className="muted music-hint">{STR.music.hint}</p>
      <p className="muted music-hint">{isNative() ? STR.music.hintBg : STR.music.hintWeb}</p>

      <div className={`music-player${state.playing ? ' playing' : ''}`}>
        <div className="music-eq" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="music-now">
          <span className="muted">
            {state.active ? `${STR.music.nowPlaying} · ${state.index + 1}/${state.count}` : STR.music.count(tracks.length)}
          </span>
          <strong>{state.active ? state.title : '—'}</strong>
        </div>
        <div className="music-ctrl">
          {state.active ? (
            <>
              <button type="button" className="music-btn" onClick={() => void prevTrack()} aria-label={STR.music.prev}>
                <Icon d={ICON.prev} />
              </button>
              <button
                type="button"
                className="music-btn main"
                onClick={() => void (state.playing ? pauseMusic() : resumeMusic())}
                aria-label={state.playing ? STR.music.pause : STR.music.play}
              >
                <Icon d={state.playing ? ICON.pause : ICON.play} size={26} />
              </button>
              <button type="button" className="music-btn" onClick={() => void nextTrack()} aria-label={STR.music.next}>
                <Icon d={ICON.next} />
              </button>
              <button type="button" className="music-btn" onClick={() => void stopMusic()} aria-label={STR.music.stop}>
                <Icon d={ICON.stop} size={16} />
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div className="music-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void start()}
          disabled={tracks.length === 0}
        >
          <Icon d={ICON.shuffle} size={18} /> {STR.music.shuffle}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => void add()} disabled={busy}>
          ＋ {busy ? STR.music.adding : STR.music.add}
        </button>
      </div>
      {error && <p className="task-error">{error}</p>}

      {tracks.length === 0 ? (
        <p className="muted music-empty">{STR.music.empty}</p>
      ) : (
        <ul className="music-list">
          {tracks.map((t) => (
            <li key={t.id} className={state.active && state.title === t.name ? 'on' : ''}>
              <span>{t.name}</span>
              <button
                type="button"
                className="btn btn-icon"
                onClick={() => void remove(t.id)}
                aria-label={`${STR.music.remove}: ${t.name}`}
              >
                <Icon d={ICON.trash} size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Thanh nhạc nhỏ ở góc trái, hiện ở mọi tab khi đang có danh sách phát. */
export function MusicMini() {
  const state = useMusicState();
  if (!state.active) return null;
  return (
    <div className="music-mini" role="group" aria-label={STR.music.nowPlaying}>
      <span>{state.title}</span>
      <button
        type="button"
        className="music-btn"
        onClick={() => void (state.playing ? pauseMusic() : resumeMusic())}
        aria-label={state.playing ? STR.music.pause : STR.music.play}
      >
        <Icon d={state.playing ? ICON.pause : ICON.play} size={16} />
      </button>
      <button type="button" className="music-btn" onClick={() => void nextTrack()} aria-label={STR.music.next}>
        <Icon d={ICON.next} size={16} />
      </button>
    </div>
  );
}
