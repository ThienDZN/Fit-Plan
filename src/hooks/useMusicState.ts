import { useEffect, useState } from 'react';
import { IDLE, onMusicState, type MusicState } from '../native/music';

/** Trạng thái trình phát nhạc, cập nhật theo sự kiện. */
export function useMusicState(): MusicState {
  const [state, setState] = useState<MusicState>(IDLE);
  useEffect(() => onMusicState(setState), []);
  return state;
}
