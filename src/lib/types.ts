export type FilterKind = 'color' | 'bw';
export type Layout = 'strip' | 'grid';
/** 프레임(배경): 빈티지 우드 / 화이트 / 블랙 / 크리스마스(레드·그린) */
export type FrameKind = 'wood' | 'white' | 'black' | 'christmas-red' | 'christmas-green';
export const FRAME_KINDS: FrameKind[] = ['wood', 'white', 'black', 'christmas-red', 'christmas-green'];

/**
 * 필터 세부 조절. 모두 0(또는 grain 50)이 기본 필터 그대로의 모습이에요.
 * 원본 사진은 건드리지 않고, 값이 바뀔 때마다 원본에서 다시 계산합니다.
 */
export interface Adjust {
  /** 밝기 -50 ~ 50 */
  brightness: number;
  /** 대비 -50 ~ 50 */
  contrast: number;
  /** 채도 -100 ~ 100 (컬러 필터에서만) */
  saturation: number;
  /** 색감: 차갑게(-) ~ 따뜻하게(+) -50 ~ 50 (컬러 필터에서만) */
  warmth: number;
  /** 선명도 0 ~ 100 */
  sharpness: number;
  /** 필름 질감(그레인) 0 ~ 100, 50이 기본 */
  grain: number;
}

export const DEFAULT_ADJUST: Adjust = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  sharpness: 0,
  grain: 50,
};

export const ADJUST_RANGE: Record<keyof Adjust, [number, number]> = {
  brightness: [-50, 50],
  contrast: [-50, 50],
  saturation: [-100, 100],
  warmth: [-50, 50],
  sharpness: [0, 100],
  grain: [0, 100],
};

/** 서버/저장소에서 온 값을 안전한 범위로 정리합니다 (없거나 이상하면 기본값). */
export function normalizeAdjust(raw: unknown): Adjust {
  const out: Adjust = { ...DEFAULT_ADJUST };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  (Object.keys(ADJUST_RANGE) as (keyof Adjust)[]).forEach((k) => {
    const v = Number(r[k]);
    if (Number.isFinite(v)) {
      const [lo, hi] = ADJUST_RANGE[k];
      out[k] = Math.round(Math.min(hi, Math.max(lo, v)));
    }
  });
  return out;
}

export interface EditSettings {
  filter: FilterKind;
  adjust: Adjust;
  layout: Layout;
  frame: FrameKind;
  /** 사진 사이 간격 (디자인 단위 px) */
  gap: number;
  /** 프레임 바깥 여백 (디자인 단위 px) */
  margin: number;
  caption: string;
}

export const DEFAULT_SETTINGS: EditSettings = {
  filter: 'color',
  adjust: DEFAULT_ADJUST,
  layout: 'strip',
  frame: 'wood',
  gap: 30,
  margin: 60,
  caption: '',
};

export const CAPTION_MAX = 24;
