import { useEffect, useState } from 'react';
import type { PhotoGroup } from './compose';

export async function toBitmap(src: Blob | string): Promise<ImageBitmap> {
  let blob: Blob;
  if (typeof src === 'string') {
    const res = await fetch(src, { mode: 'cors' });
    if (!res.ok) throw new Error(`image fetch failed: ${res.status}`);
    blob = await res.blob();
  } else {
    blob = src;
  }
  return createImageBitmap(blob);
}

export interface GroupDef {
  sources: (Blob | string)[];
  date: string;
}

/** Blob 또는 URL 배열을 ImageBitmap 그룹으로 읽어옵니다. defs 는 useMemo 로 고정해서 넘겨주세요. */
export function useBoothImages(defs: GroupDef[] | null) {
  const [state, setState] = useState<{ groups: PhotoGroup[] | null; error: string | null }>({
    groups: null,
    error: null,
  });

  useEffect(() => {
    if (!defs) {
      setState({ groups: null, error: null });
      return;
    }
    let cancelled = false;
    let loaded: PhotoGroup[] | null = null;
    const closeAll = (gs: PhotoGroup[] | null) => gs?.forEach((g) => g.images.forEach((b) => b.close()));
    setState({ groups: null, error: null });
    Promise.all(
      defs.map(async (d) => ({
        date: d.date,
        images: await Promise.all(d.sources.map(toBitmap)),
      })),
    )
      .then((groups) => {
        if (cancelled) {
          closeAll(groups); // 이미 화면을 떠난 경우 메모리를 바로 돌려줍니다
          return;
        }
        loaded = groups;
        setState({ groups, error: null });
      })
      .catch(() => {
        if (!cancelled) setState({ groups: null, error: '사진을 불러오지 못했어요. 새로고침해 주세요.' });
      });
    return () => {
      cancelled = true;
      closeAll(loaded);
    };
  }, [defs]);

  return state;
}
