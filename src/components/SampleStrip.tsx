import { fmtDate, todayStr } from '../lib/utils';

const W = 192;
const M = 16;
const C = 160;
const G = 8;
const H = 750;

type Frame = 'wood' | 'white' | 'black';

const frames = {
  white: { text: '#3a2c20', muted: '#9a8468', star: '#96621f' },
  black: { text: '#f1e6d2', muted: '#a8977a', star: '#c49a45' },
  wood: { text: '#f6ead3', muted: '#d9bf90', star: '#e0b85a' },
} as const;

/** 우드 프레임용 결 무늬 (고정 값이라 항상 같은 모양) */
const GRAIN = [
  [34, 0.18, 1.4], [61, 0.1, 0.8], [88, 0.22, 2.0], [132, 0.12, 1.0], [171, 0.2, 1.6], [219, 0.1, 0.8],
  [262, 0.24, 2.2], [301, 0.12, 1.0], [356, 0.18, 1.4], [402, 0.1, 0.8], [447, 0.22, 1.8], [489, 0.12, 1.0],
  [533, 0.2, 1.6], [578, 0.1, 0.8], [622, 0.24, 2.0], [668, 0.12, 1.0], [706, 0.18, 1.4], [731, 0.1, 0.8],
] as const;

const palettes = {
  color: {
    sky1: '#f6d9b0', sky2: '#f1b88a', sun: '#fff3dc', hill1: '#c98b5e', hill2: '#8f6a4a',
    night1: '#3b3b52', night2: '#6b5d7a', wall: '#e8d8bd', frame: '#96621f', cup: '#fffaf0', leaf: '#7d8f5b',
  },
  bw: {
    sky1: '#dcdcdc', sky2: '#a9a9a9', sun: '#f4f4f4', hill1: '#6f6f6f', hill2: '#3c3c3c',
    night1: '#1e1e1e', night2: '#4a4a4a', wall: '#c9c9c9', frame: '#555555', cup: '#f2f2f2', leaf: '#5a5a5a',
  },
} as const;

function sparkle(x: number, y: number, r: number) {
  return `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;
}

/** 메인 화면용 샘플 포토 스트립 (일러스트). 실제 결과물과 같은 비율/구성이에요. */
export default function SampleStrip({
  variant = 'color',
  frame = 'white',
  photos,
  className = '',
}: {
  variant?: 'color' | 'bw';
  frame?: Frame;
  /** 사진 4장의 주소(정사각형). 없으면 일러스트를 보여줘요. */
  photos?: readonly string[];
  className?: string;
}) {
  const p = palettes[variant];
  const v = `${variant}-${frame}`;
  const f = frames[frame];
  const y = (i: number) => M + i * (C + G);
  const footerTop = M + 4 * C + 3 * G;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={className}
      role="img"
      aria-label={`${variant === 'color' ? '컬러' : '흑백'} 네컷 사진 미리보기`}
    >
      <defs>
        <linearGradient id={`${v}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.sky1} />
          <stop offset="1" stopColor={p.sky2} />
        </linearGradient>
        <linearGradient id={`${v}-night`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.night1} />
          <stop offset="1" stopColor={p.night2} />
        </linearGradient>
        <linearGradient id={`${v}-wood`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6a4326" />
          <stop offset="0.5" stopColor="#5a3820" />
          <stop offset="1" stopColor="#4b2f1a" />
        </linearGradient>
        <clipPath id={`${v}-clip`}>
          <rect width={C} height={C} />
        </clipPath>
      </defs>

      {frame === 'white' && <rect width={W} height={H} fill="#fffcf4" />}
      {frame === 'black' && <rect width={W} height={H} fill="#17120e" />}
      {frame === 'wood' && (
        <g>
          <rect width={W} height={H} fill={`url(#${v}-wood)`} />
          {GRAIN.map(([gy, a, w], i) => (
            <path
              key={i}
              d={`M0 ${gy} Q${W * 0.3} ${gy - 6 - (i % 3) * 2} ${W * 0.55} ${gy + 3} T${W} ${gy - 2}`}
              fill="none"
              stroke={i % 3 === 0 ? '#ffd6a0' : '#1c0d05'}
              strokeOpacity={i % 3 === 0 ? a * 0.45 : a}
              strokeWidth={w}
            />
          ))}
          <rect x="6" y="6" width={W - 12} height={H - 12} fill="none" stroke="#d6aa54" strokeOpacity="0.55" strokeWidth="1" />
        </g>
      )}

      {photos && photos.length >= 4
        ? photos.slice(0, 4).map((src, i) => (
            <g key={src} transform={`translate(${M} ${y(i)})`}>
              <image href={src} width={C} height={C} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${v}-clip)`} />
              <rect width={C} height={C} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
            </g>
          ))
        : (
          <>
      {/* 1: 해돋이 언덕 */}
      <g transform={`translate(${M} ${y(0)})`} clipPath={`url(#${v}-clip)`}>
        <rect width={C} height={C} fill={`url(#${v}-sky)`} />
        <circle cx="104" cy="74" r="26" fill={p.sun} opacity="0.95" />
        <path d="M0 118 Q50 84 100 110 T160 98 V160 H0Z" fill={p.hill1} />
        <path d="M0 142 Q60 114 120 138 T160 130 V160 H0Z" fill={p.hill2} />
      </g>

      {/* 2: 아치 창문 */}
      <g transform={`translate(${M} ${y(1)})`} clipPath={`url(#${v}-clip)`}>
        <rect width={C} height={C} fill={p.wall} />
        <path d="M42 130 V68 A38 38 0 0 1 118 68 V130 Z" fill={`url(#${v}-sky)`} stroke={p.frame} strokeWidth="5" />
        <path d="M80 30 V130 M42 86 H118" stroke={p.frame} strokeWidth="3" />
        <ellipse cx="124" cy="146" rx="18" ry="9" fill={p.leaf} />
        <ellipse cx="108" cy="140" rx="12" ry="7" fill={p.leaf} opacity="0.8" />
      </g>

      {/* 3: 따뜻한 한 잔 */}
      <g transform={`translate(${M} ${y(2)})`} clipPath={`url(#${v}-clip)`}>
        <rect width={C} height={C} fill={p.sky1} />
        <ellipse cx="78" cy="128" rx="44" ry="8" fill={p.hill2} opacity="0.35" />
        <rect x="50" y="76" width="56" height="48" rx="10" fill={p.cup} />
        <path d="M106 88 Q128 88 126 104 Q124 118 104 114" fill="none" stroke={p.cup} strokeWidth="7" strokeLinecap="round" />
        <path d="M64 62 Q58 52 66 44 Q74 36 66 26 M86 62 Q80 52 88 44 Q96 36 88 26" fill="none" stroke={p.sun} strokeWidth="3" strokeLinecap="round" opacity="0.9" />
      </g>

      {/* 4: 별이 뜬 밤 */}
      <g transform={`translate(${M} ${y(3)})`} clipPath={`url(#${v}-clip)`}>
        <rect width={C} height={C} fill={`url(#${v}-night)`} />
        <circle cx="112" cy="54" r="20" fill={p.sun} opacity="0.95" />
        <circle cx="120" cy="48" r="18" fill={p.night1} opacity="0.55" />
        <path d={sparkle(36, 40, 9)} fill={p.sun} />
        <path d={sparkle(70, 92, 6)} fill={p.sun} opacity="0.85" />
        <path d={sparkle(128, 112, 8)} fill={p.sun} opacity="0.9" />
        <path d={sparkle(30, 124, 5)} fill={p.sun} opacity="0.7" />
        <path d="M0 150 Q50 128 100 146 T160 138 V160 H0Z" fill={p.hill2} />
      </g>
          </>
        )}

      {/* 하단 */}
      <text x={W / 2} y={footerTop + 40} textAnchor="middle" fontFamily='"Gowun Batang",serif' fontSize="14" letterSpacing="0.6" fill={f.text}>
        Today’s Moment
      </text>
      <text x={W / 2} y={footerTop + 60} textAnchor="middle" fontFamily='"DM Mono",monospace' fontSize="9" letterSpacing="1" fill={f.muted}>
        {fmtDate(todayStr())}
      </text>
      <path d={sparkle(W / 2 - 60, footerTop + 35, 3.5)} fill={f.star} />
      <path d={sparkle(W / 2 + 60, footerTop + 35, 3.5)} fill={f.star} />
    </svg>
  );
}
