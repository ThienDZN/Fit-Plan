import { createContext } from 'react';

/** Skin Nhãn Thần đang trang bị (id món trong shop, vd. 'skin-ember'); undefined = mặc định. */
export const SkinContext = createContext<string | undefined>(undefined);
