import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, type EditSettings } from './types';
import { todayStr } from './utils';

/** 혼자 촬영 흐름(촬영 → 필터 → 편집 → 결과) 동안 메모리에 들고 있는 상태 */
interface BoothCtx {
  photos: Blob[];
  shotDate: string;
  settings: EditSettings;
  setPhotos: (b: Blob[]) => void;
  updateSettings: (p: Partial<EditSettings>) => void;
  reset: () => void;
}

const Ctx = createContext<BoothCtx | null>(null);

export function BoothProvider({ children }: { children: ReactNode }) {
  const [photos, setPhotosState] = useState<Blob[]>([]);
  const [shotDate, setShotDate] = useState(todayStr());
  const [settings, setSettings] = useState<EditSettings>(DEFAULT_SETTINGS);

  const setPhotos = useCallback((b: Blob[]) => {
    setPhotosState(b);
    setShotDate(todayStr());
    setSettings((s) => ({ ...s, caption: '' }));
  }, []);

  const updateSettings = useCallback((p: Partial<EditSettings>) => {
    setSettings((s) => ({ ...s, ...p }));
  }, []);

  const reset = useCallback(() => {
    setPhotosState([]);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const value = useMemo(
    () => ({ photos, shotDate, settings, setPhotos, updateSettings, reset }),
    [photos, shotDate, settings, setPhotos, updateSettings, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBooth(): BoothCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('BoothProvider is missing');
  return c;
}
