import { DEFAULT_ADJUST, type Adjust, type FilterKind } from './types';

/**
 * 필터는 항상 "원본 픽셀"이 그려진 새 캔버스에 적용합니다.
 * (원본 Blob/ImageBitmap은 절대 수정하지 않으므로 필터를 몇 번 바꿔도 화질이 누적 손상되지 않아요.)
 * 그레인은 시드 기반이라 미리보기와 저장 결과의 분포가 같습니다.
 */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 표준편차 ≈ 1 인 근사 가우시안 노이즈 */
const gauss = (r: () => number) => (r() + r() + r() + r() - 2) * 1.732;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => x * x * (3 - 2 * x);

/** COLOR: 살짝 들뜬 블랙 + 완만한 S커브 + 하이라이트 숄더 (과하지 않은 필름 느낌) */
const LUT_COLOR = (() => {
  const l = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    let x = i / 255;
    x = x * 0.7 + smooth(x) * 0.3;
    x = 0.022 + x * (0.972 - 0.022);
    if (x > 0.86) x = 0.86 + (x - 0.86) * 0.8;
    l[i] = Math.round(clamp01(x) * 255);
  }
  return l;
})();

/** B&W: 깊이 있는 블랙(강한 S커브) + 부드럽게 눌러주는 하이라이트 */
const LUT_BW = (() => {
  const l = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    let x = i / 255;
    x = x * 0.45 + smooth(x) * 0.55;
    x = Math.max(0, (x - 0.015) / 0.985);
    if (x > 0.78) x = 0.78 + (x - 0.78) * 0.72;
    l[i] = Math.round(clamp01(x) * 255);
  }
  return l;
})();

/**
 * 선명도: 약한 언샵 마스크. 번짐(박스 블러)을 만든 뒤 원본과의 차이를 더해 윤곽을 살립니다.
 * 이미지 크기에 따라 반경을 키워서 작은 미리보기와 큰 저장본의 느낌이 비슷하도록 맞춰요.
 */
function sharpen(d: Uint8ClampedArray, w: number, h: number, amount: number) {
  const r = Math.max(1, Math.round(Math.min(w, h) / 600));
  const n = w * h;
  const tmp = new Uint8ClampedArray(n * 3);
  const blur = new Uint8ClampedArray(n * 3);
  const win = 2 * r + 1;

  // 가로 방향 평균
  for (let y = 0; y < h; y++) {
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      const row = y * w;
      for (let x = -r; x <= r; x++) sum += d[(row + Math.min(w - 1, Math.max(0, x))) * 4 + c];
      for (let x = 0; x < w; x++) {
        tmp[(row + x) * 3 + c] = sum / win;
        const add = Math.min(w - 1, x + r + 1);
        const sub = Math.max(0, x - r);
        sum += d[(row + add) * 4 + c] - d[(row + sub) * 4 + c];
      }
    }
  }
  // 세로 방향 평균
  for (let x = 0; x < w; x++) {
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += tmp[(Math.min(h - 1, Math.max(0, y)) * w + x) * 3 + c];
      for (let y = 0; y < h; y++) {
        blur[(y * w + x) * 3 + c] = sum / win;
        const add = Math.min(h - 1, y + r + 1);
        const sub = Math.max(0, y - r);
        sum += tmp[(add * w + x) * 3 + c] - tmp[(sub * w + x) * 3 + c];
      }
    }
  }
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const k = i * 3;
    d[j] += (d[j] - blur[k]) * amount;
    d[j + 1] += (d[j + 1] - blur[k + 1]) * amount;
    d[j + 2] += (d[j + 2] - blur[k + 2]) * amount;
  }
}

export function applyFilter(
  canvas: HTMLCanvasElement,
  kind: FilterKind,
  seed = 1,
  adj: Adjust = DEFAULT_ADJUST,
): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  if (!w || !h) return;

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const rand = mulberry32(seed * 9973 + 7);

  // 세부 조절 값 → 계산용 수치 (기본값이면 모두 "아무 일도 안 하는" 값)
  const bOff = adj.brightness * 1.3; // 밝기: ±65
  const cFac = 1 + adj.contrast / 100; // 대비: 0.5 ~ 1.5
  const sFac = 1 + adj.saturation / 100; // 채도: 0 ~ 2
  const wShift = adj.warmth * 0.55; // 색감: R/B 이동
  const grainMul = adj.grain / 50; // 질감: 0 ~ 2 (1 = 기본)
  const tone = bOff !== 0 || cFac !== 1;

  if (adj.sharpness > 0) sharpen(d, w, h, (adj.sharpness / 100) * 1.4);

  if (kind === 'color') {
    for (let i = 0; i < d.length; i += 4) {
      // 1) 따뜻하고 부드러운 화이트밸런스 (피부톤이 푸르뎅뎅해지지 않도록 R↑ B↓ 소폭)
      let r = Math.min(255, Math.max(0, d[i]) * 1.025);
      let g = Math.min(255, Math.max(0, d[i + 1]));
      let b = Math.min(255, Math.max(0, d[i + 2]) * 0.975);

      // 2) 톤 커브 (적당한 대비, 살짝 들뜬 블랙, 하이라이트 보호)
      r = LUT_COLOR[r | 0];
      g = LUT_COLOR[g | 0];
      b = LUT_COLOR[b | 0];

      // 3) 바이브런스: 채도가 낮은 색을 더 살리고, 이미 진한 색(피부·붉은 계열)은 덜 건드림
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const sat = mx === 0 ? 0 : (mx - mn) / mx;
      const boost = 0.06 + 0.14 * (1 - sat);
      let lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * (1 + boost) ;
      g = lum + (g - lum) * (1 + boost);
      b = lum + (b - lum) * (1 + boost);

      // 4) 사용자가 고른 세부 조절: 채도 → 색감 → 대비·밝기
      if (sFac !== 1) {
        lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = lum + (r - lum) * sFac;
        g = lum + (g - lum) * sFac;
        b = lum + (b - lum) * sFac;
      }
      if (wShift !== 0) {
        r += wShift;
        g += wShift * 0.12;
        b -= wShift;
      }
      if (tone) {
        r = (r - 128) * cFac + 128 + bOff;
        g = (g - 128) * cFac + 128 + bOff;
        b = (b - 128) * cFac + 128 + bOff;
      }

      // 5) 은은한 필름 그레인 (중간 밝기에서 가장 많이) — 질감 슬라이더로 세기 조절
      const l2 = 0.299 * r + 0.587 * g + 0.114 * b;
      const n = gauss(rand) * 2.4 * grainMul * (1 - Math.abs((Math.min(255, Math.max(0, l2)) / 255) * 2 - 1) * 0.4);
      d[i] = r + n;
      d[i + 1] = g + n;
      d[i + 2] = b + n;
    }
  } else {
    const cx = w / 2;
    const cy = h / 2;
    const maxD = cx * cx + cy * cy;
    let p = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++, p += 4) {
        // 필름처럼 녹색·적색에 조금 더 민감한 채널 믹스
        const lum = Math.min(255, Math.max(0, (0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2]) | 0));
        let v = LUT_BW[lum];

        // 가장자리 비네팅 (아주 약하게)
        const dx = x - cx;
        const dy = y - cy;
        v *= 1 - 0.2 * ((dx * dx + dy * dy) / maxD);

        // 사용자가 고른 대비·밝기
        if (tone) v = (v - 128) * cFac + 128 + bOff;

        // 필름 그레인 — 질감 슬라이더로 세기 조절
        const vc = Math.min(255, Math.max(0, v));
        v += gauss(rand) * 9 * grainMul * (1 - Math.abs((vc / 255) * 2 - 1) * 0.5);

        d[p] = v;
        d[p + 1] = v;
        d[p + 2] = v;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
}
