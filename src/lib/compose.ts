import { applyFilter } from './filters';
import { CAPTURE_RATIO } from './camera';
import { DEFAULT_ADJUST, type Adjust, type FilterKind, type FrameKind, type Layout } from './types';
import { SITE_TITLE } from './site';
import { fmtDate } from './utils';

export interface PhotoGroup {
  images: ImageBitmap[];
  /** YYYY-MM-DD */
  date: string;
}

export interface ComposeOptions {
  /** 1개 = 혼자 / 2개 = 친구와 함께 (A, B 순서) */
  groups: PhotoGroup[];
  layout: Layout;
  frame: FrameKind;
  filter: FilterKind;
  /** 필터 세부 조절 (없으면 기본 필터 그대로) */
  adjust?: Adjust;
  gap: number;
  margin: number;
  caption: string;
}

const FOOT = 300; // 하단 문구 영역
const HEAD = 90; // 함께 모드의 날짜 헤더
const MAX_PIXELS = 16000000; // iOS Safari 캔버스 한계(약 16.7MP) 아래로 유지

const FONT_SERIF = '"Gowun Batang","Noto Serif KR",serif';
const FONT_MONO = '"DM Mono","SFMono-Regular",Menlo,monospace';
const FONT_SANS = '"Noto Sans KR",sans-serif';

interface Theme {
  /** 큰 글씨(문구·날짜) */
  ink: string;
  /** 작은 글씨(브랜드·보조 문구) */
  muted: string;
  /** 사진 테두리·구분선 */
  line: string;
  /** 하단 별 장식 */
  star: string;
}

const THEMES: Record<FrameKind, Theme> = {
  white: { ink: '#3a2c20', muted: '#9a8468', line: 'rgba(58,44,32,0.12)', star: '#96621f' },
  black: { ink: '#f1e6d2', muted: '#a8977a', line: 'rgba(255,240,215,0.14)', star: '#c49a45' },
  wood: { ink: '#f6ead3', muted: '#d9bf90', line: 'rgba(25,12,4,0.45)', star: '#e0b85a' },
  'christmas-red': { ink: '#fff3dc', muted: '#f3d49a', line: 'rgba(240,200,120,0.9)', star: '#ffd36b' },
  'christmas-green': { ink: '#fff3dc', muted: '#f3d49a', line: 'rgba(240,200,120,0.9)', star: '#ffd36b' },
};

/** 크리스마스 프레임은 위쪽 가렌드가 들어갈 자리가 더 필요해요. */
const XMAS_TOP = 110;
const isXmas = (k: FrameKind) => k === 'christmas-red' || k === 'christmas-green';

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 프레임 배경. 우드는 월넛 판자의 결을 시드 고정 난수로 그려서
 * 미리보기와 저장 결과가 항상 똑같습니다. (결은 긴 변 방향으로 흘러요)
 */
function paintFrame(ctx: CanvasRenderingContext2D, W: number, H: number, kind: FrameKind, s: number) {
  if (kind === 'white') {
    ctx.fillStyle = '#fffcf4';
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (kind === 'black') {
    ctx.fillStyle = '#17120e';
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (kind === 'christmas-red' || kind === 'christmas-green') {
    paintChristmas(ctx, W, H, s, kind === 'christmas-red' ? 'red' : 'green');
    return;
  }

  // wood: 긴 변 방향으로 결이 흐르도록 좌표계를 돌립니다.
  ctx.save();
  const vertical = H > W;
  const L = vertical ? H : W; // 결의 길이 방향
  const S = vertical ? W : H; // 결이 쌓이는 방향
  if (vertical) {
    ctx.translate(W, 0);
    ctx.rotate(Math.PI / 2);
  }
  const base = ctx.createLinearGradient(0, 0, 0, S);
  base.addColorStop(0, '#6a4326');
  base.addColorStop(0.5, '#5a3820');
  base.addColorStop(1, '#4b2f1a');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, L, S);

  const rand = mulberry(20241203);
  ctx.lineCap = 'round';
  const lines = Math.max(60, Math.round(S / (7 * s)));
  for (let i = 0; i < lines; i++) {
    const y = rand() * S;
    const amp = (2 + rand() * 9) * s;
    const f1 = (0.0008 + rand() * 0.0016) / s;
    const f2 = (0.004 + rand() * 0.006) / s;
    const ph = rand() * Math.PI * 2;
    const dark = rand() < 0.68;
    const a = dark ? 0.05 + rand() * 0.16 : 0.03 + rand() * 0.07;
    ctx.strokeStyle = dark ? `rgba(28,13,5,${a})` : `rgba(255,214,160,${a})`;
    ctx.lineWidth = (0.6 + rand() * 2.6) * s;
    ctx.beginPath();
    const step = 24 * s;
    for (let x = -step; x <= L + step; x += step) {
      const yy = y + Math.sin(x * f1 + ph) * amp + Math.sin(x * f2 + ph * 2) * amp * 0.25;
      if (x < 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 가장자리가 살짝 어두워지는 비네팅 (오래된 나무판 느낌)
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(20,9,2,0.32)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // 황동 느낌의 가는 안쪽 테두리
  const inset = 14 * s;
  ctx.strokeStyle = 'rgba(214,170,84,0.55)';
  ctx.lineWidth = Math.max(1, 2 * s);
  ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
}


/* ───────────── 크리스마스 프레임 ─────────────
 * 따뜻한 벽난로 방(레드·그린 체크, 솔잎 가렌드, 반짝이는 전구, 선물 상자) 분위기를
 * 캔버스로 직접 그립니다. 난수는 고정 시드라서 미리보기와 저장 결과가 항상 같아요.
 */

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace('A', String(alpha)));
  g.addColorStop(1, color.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function bauble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, hi: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.arc(x + r * 0.15, y + r * 0.2, r * 0.9, 0.2, Math.PI * 1.1);
  ctx.fill();
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.18, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a04a';
  ctx.fillRect(x - r * 0.22, y - r - r * 0.28, r * 0.44, r * 0.3);
}

function bow(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, color = '#c4252d') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  // 리본 꼬리
  ctx.fillStyle = '#9d1a22';
  ctx.beginPath();
  ctx.moveTo(-4, 4);
  ctx.lineTo(-22, 40);
  ctx.lineTo(-10, 34);
  ctx.lineTo(-2, 44);
  ctx.lineTo(4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(4, 4);
  ctx.lineTo(22, 42);
  ctx.lineTo(10, 35);
  ctx.lineTo(3, 46);
  ctx.lineTo(-2, 6);
  ctx.closePath();
  ctx.fill();
  // 두 개의 고리
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(sgn * 22, -2, 24, 15, sgn * -0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(sgn * 22, 1, 15, 8, sgn * -0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#d93a40';
  ctx.beginPath();
  ctx.ellipse(0, 2, 9, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintChristmas(ctx: CanvasRenderingContext2D, W: number, H: number, s: number, tone: 'red' | 'green') {
  ctx.save();
  ctx.scale(s, s);
  const w = W / s;
  const h = H / s;
  const rand = mulberry(1224);
  const red = tone === 'red';

  // 1) 단색에 가까운 배경 (아주 살짝 위가 밝은 그라데이션)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (red) {
    bg.addColorStop(0, '#a8212b');
    bg.addColorStop(1, '#85171f');
  } else {
    bg.addColorStop(0, '#1d5a37');
    bg.addColorStop(1, '#134228');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2) 위쪽 솔잎 가렌드 (3개의 스웨그). 그린 배경에서는 가렌드를 조금 더 밝게 해서 묻히지 않게 합니다.
  const swags = 3;
  const sag = 34;
  const base = 22;
  const pathY = (x: number) => {
    const seg = w / swags;
    const f = (((x % seg) + seg) % seg) / seg;
    return base + sag * Math.sin(Math.PI * f);
  };
  ctx.lineCap = 'round';
  ctx.strokeStyle = red ? '#1b4326' : '#2f7a44';
  ctx.lineWidth = 38;
  ctx.beginPath();
  for (let x = -20; x <= w + 20; x += 10) {
    if (x === -20) ctx.moveTo(x, pathY(x));
    else ctx.lineTo(x, pathY(x));
  }
  ctx.stroke();
  const greens = red
    ? ['#2c6a39', '#1d4f2b', '#3d7f49', '#15381f', '#4a8f55']
    : ['#4a9a5c', '#2f7a44', '#5fae6f', '#256a39', '#7bc088'];
  for (let x = -16; x <= w + 16; x += 5) {
    for (let k = 0; k < 3; k++) {
      const y = pathY(x) + (rand() - 0.5) * 30;
      const a = Math.PI / 2 + (rand() - 0.5) * 2.2;
      const len = 12 + rand() * 16;
      ctx.strokeStyle = greens[(rand() * greens.length) | 0];
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * 0.8);
      ctx.stroke();
    }
  }
  // 붉은 열매 몇 알
  for (let i = 0; i < Math.round(w / 90); i++) {
    const x = rand() * w;
    ctx.fillStyle = '#d22f37';
    ctx.beginPath();
    ctx.arc(x, pathY(x) + (rand() - 0.5) * 18, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3) 전구와 오너먼트
  const lightColors = ['rgba(255,214,120,A)', 'rgba(255,170,90,A)', 'rgba(255,236,170,A)'];
  let li = 0;
  for (let x = 30; x < w - 20; x += 52) {
    const y = pathY(x) + 6;
    glow(ctx, x, y, 22, lightColors[li++ % lightColors.length], 0.55);
    ctx.fillStyle = '#fff4cf';
    ctx.beginPath();
    ctx.arc(x, y, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const seg = w / swags;
  for (let i = 0; i < swags; i++) {
    for (const [f, kind] of [[0.3, 0], [0.7, 1]] as const) {
      const x = i * seg + seg * f;
      const y0 = pathY(x) + 14;
      ctx.strokeStyle = 'rgba(230,200,120,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 + 20);
      ctx.stroke();
      // 레드 배경에서는 금색·실버, 그린 배경에서는 레드·금색 오너먼트로 배경과 구분되게
      const col = red ? (kind ? '#e0b04a' : '#e9edf1') : kind ? '#e0b04a' : '#c4252d';
      bauble(ctx, x, y0 + 32, 13, col, 'rgba(255,255,255,0.7)');
    }
  }
  // 가렌드 이음새의 리본 (레드 배경에서는 크림색으로 구분)
  for (let i = 0; i <= swags; i++) {
    const x = i === 0 ? 46 : i === swags ? w - 46 : i * seg;
    bow(ctx, x, base - 4, 0.8, red ? '#f1dfb3' : '#c4252d');
  }
  ctx.restore();
}

interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
  img: ImageBitmap;
  seed: number;
}
interface Header {
  x: number;
  w: number;
  y: number;
  text: string;
}
interface Plan {
  W: number;
  H: number;
  cells: Cell[];
  headers: Header[];
  footerTop: number;
  duo: boolean;
  date: string;
}

/** 디자인 단위(px)로 레이아웃 계산. 실제 출력 크기는 scale 로 결정됩니다. */
export function planLayout(o: ComposeOptions): Plan {
  const m = o.margin;
  const g = o.gap;
  const duo = o.groups.length > 1;
  const cells: Cell[] = [];
  const headers: Header[] = [];
  const A = o.groups[0];
  let W = 0;
  let footerTop = 0;

  if (!duo) {
    if (o.layout === 'strip') {
      W = 1200;
      const c = W - 2 * m;
      A.images.slice(0, 4).forEach((img, i) =>
        cells.push({ x: m, y: m + i * (c + g), w: c, h: c, img, seed: i + 1 }),
      );
      footerTop = m + 4 * c + 3 * g;
    } else {
      W = 1800;
      const cw = (W - 2 * m - g) / 2;
      const ch = cw * CAPTURE_RATIO;
      A.images.slice(0, 4).forEach((img, i) =>
        cells.push({
          x: m + (i % 2) * (cw + g),
          y: m + Math.floor(i / 2) * (ch + g),
          w: cw,
          h: ch,
          img,
          seed: i + 1,
        }),
      );
      footerTop = m + 2 * ch + g;
    }
  } else if (o.layout === 'strip') {
    // 좌: A 4장 / 우: B 4장
    const c = 900;
    const gutter = g + 24;
    W = 2 * m + 2 * c + gutter;
    const top = m + HEAD;
    o.groups.slice(0, 2).forEach((grp, gi) => {
      const x = m + gi * (c + gutter);
      headers.push({ x, w: c, y: m, text: fmtDate(grp.date) });
      grp.images.slice(0, 4).forEach((img, i) =>
        cells.push({ x, y: top + i * (c + g), w: c, h: c, img, seed: gi * 4 + i + 1 }),
      );
    });
    footerTop = top + 4 * c + 3 * g;
  } else {
    // 위: A 2×2 / 아래: B 2×2
    W = 1800;
    const cw = (W - 2 * m - g) / 2;
    const ch = cw * CAPTURE_RATIO;
    const blockH = 2 * ch + g;
    const mid = 60;
    o.groups.slice(0, 2).forEach((grp, gi) => {
      const y0 = m + gi * (HEAD + blockH + mid);
      headers.push({ x: m, w: W - 2 * m, y: y0, text: fmtDate(grp.date) });
      grp.images.slice(0, 4).forEach((img, i) =>
        cells.push({
          x: m + (i % 2) * (cw + g),
          y: y0 + HEAD + Math.floor(i / 2) * (ch + g),
          w: cw,
          h: ch,
          img,
          seed: gi * 4 + i + 1,
        }),
      );
    });
    footerTop = m + 2 * (HEAD + blockH) + mid;
  }

  if (isXmas(o.frame)) {
    cells.forEach((c) => (c.y += XMAS_TOP));
    headers.forEach((hd) => (hd.y += XMAS_TOP));
    footerTop += XMAS_TOP;
  }
  return { W, H: footerTop + FOOT, cells, headers, footerTop, duo, date: A.date };
}

export function planSize(o: ComposeOptions): { width: number; height: number } {
  const p = planLayout(o);
  return { width: p.W, height: p.H };
}

export async function ensureFonts(extra = ''): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  const text = `오늘의 기록 Today’s Moment 함께 기록한 순간 0123456789. ${extra}`;
  try {
    await Promise.all([
      document.fonts.load('400 40px "Gowun Batang"', text),
      document.fonts.load('400 40px "DM Mono"', text),
      document.fonts.load('400 40px "Noto Sans KR"', text),
    ]);
  } catch {
    /* 폰트 로드에 실패해도 기본 폰트로 계속 진행 */
  }
}

/** 원본 이미지를 셀 비율로 cover 크롭 → 새 캔버스에 그린 뒤 필터 적용 (원본은 그대로) */
export function renderCell(
  img: ImageBitmap,
  w: number,
  h: number,
  kind: FilterKind,
  seed: number,
  adjust: Adjust = DEFAULT_ADJUST,
): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w));
  cv.height = Math.max(1, Math.round(h));
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  if (!ctx) return cv;
  const scale = Math.max(cv.width / img.width, cv.height / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.imageSmoothingQuality = 'high';
  // 세로로 잘릴 때는 머리가 잘리지 않도록 위쪽을 조금 더 남김
  ctx.drawImage(img, (cv.width - dw) / 2, (cv.height - dh) * 0.4, dw, dh);
  applyFilter(cv, kind, seed, adjust);
  return cv;
}

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
  ctx.fill();
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  const c = ctx as unknown as { letterSpacing?: string };
  if ('letterSpacing' in c) c.letterSpacing = `${px}px`;
}

function drawFooter(ctx: CanvasRenderingContext2D, plan: Plan, o: ComposeOptions, s: number) {
  const t = THEMES[o.frame];
  const cx = (plan.W / 2) * s;
  let y = (plan.footerTop + 105) * s;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const caption = o.caption.trim();
  if (caption) {
    let size = 58;
    const maxW = (plan.W - 2 * o.margin - 40) * s;
    ctx.font = `400 ${size * s}px ${FONT_SERIF}`;
    while (size > 26 && ctx.measureText(caption).width > maxW) {
      size -= 2;
      ctx.font = `400 ${size * s}px ${FONT_SERIF}`;
    }
    ctx.fillStyle = t.ink;
    ctx.fillText(caption, cx, y);
    y += 75 * s;
  }

  // 메인 타이틀
  ctx.font = `400 ${50 * s}px ${FONT_SERIF}`;
  ctx.fillStyle = t.ink;
  setSpacing(ctx, 2 * s);
  ctx.fillText(SITE_TITLE, cx, y);
  const half = ctx.measureText(SITE_TITLE).width / 2;
  setSpacing(ctx, 0);
  ctx.fillStyle = t.star;
  star(ctx, cx - half - 40 * s, y - 16 * s, 11 * s);
  star(ctx, cx + half + 40 * s, y - 16 * s, 11 * s);
  y += 66 * s;

  // 날짜 (함께 모드는 두 사람의 날짜가 위에 있으니 문구로)
  ctx.fillStyle = t.muted;
  if (plan.duo) {
    ctx.font = `400 ${34 * s}px ${FONT_SERIF}`;
    ctx.fillText('함께 기록한 순간', cx, y);
  } else {
    ctx.font = `400 ${34 * s}px ${FONT_MONO}`;
    setSpacing(ctx, 3 * s);
    ctx.fillText(fmtDate(plan.date), cx, y);
    setSpacing(ctx, 0);
  }

}

/**
 * 네컷(또는 8컷) 합성. 화면 캡처가 아니라 원본 사진 픽셀을 직접 캔버스에 합성합니다.
 * targetWidth 를 생략하면 디자인 크기(고해상도 원본 출력), 미리보기는 작은 값을 넘기세요.
 */
export async function composeBooth(o: ComposeOptions, targetWidth?: number): Promise<HTMLCanvasElement> {
  await ensureFonts(o.caption);
  const plan = planLayout(o);

  let s = targetWidth ? targetWidth / plan.W : 1;
  if (plan.W * s * plan.H * s > MAX_PIXELS) s = Math.sqrt(MAX_PIXELS / (plan.W * plan.H));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(plan.W * s);
  canvas.height = Math.round(plan.H * s);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D 캔버스를 사용할 수 없어요.');

  const theme = THEMES[o.frame];
  paintFrame(ctx, canvas.width, canvas.height, o.frame, s);

  // 사진
  ctx.strokeStyle = theme.line;
  ctx.lineWidth = Math.max(1, s * 2);
  for (const c of plan.cells) {
    const x = Math.round(c.x * s);
    const y = Math.round(c.y * s);
    const cv = renderCell(c.img, c.w * s, c.h * s, o.filter, c.seed, o.adjust);
    ctx.drawImage(cv, x, y);
    ctx.strokeRect(x + 0.5, y + 0.5, cv.width - 1, cv.height - 1);
  }

  // 함께 모드 날짜 헤더
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const h of plan.headers) {
    ctx.font = `400 ${38 * s}px ${FONT_MONO}`;
    ctx.fillStyle = theme.ink;
    setSpacing(ctx, 3 * s);
    ctx.fillText(h.text, (h.x + h.w / 2) * s, (h.y + 52) * s);
    setSpacing(ctx, 0);
    ctx.fillStyle = theme.line;
    ctx.fillRect(h.x * s, (h.y + HEAD - 16) * s, h.w * s, Math.max(1, 2 * s));
  }

  drawFooter(ctx, plan, o, s);
  return canvas;
}
