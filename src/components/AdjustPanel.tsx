import { ADJUST_RANGE, DEFAULT_ADJUST, type Adjust, type FilterKind } from '../lib/types';

interface Props {
  filter: FilterKind;
  adjust: Adjust;
  onChange: (next: Adjust) => void;
}

interface Row {
  key: keyof Adjust;
  label: string;
  hint?: [string, string];
  /** 컬러 필터에서만 의미 있는 항목 */
  colorOnly?: boolean;
}

const ROWS: Row[] = [
  { key: 'brightness', label: '밝기', hint: ['어둡게', '밝게'] },
  { key: 'contrast', label: '대비', hint: ['부드럽게', '진하게'] },
  { key: 'saturation', label: '채도', hint: ['차분하게', '선명하게'], colorOnly: true },
  { key: 'warmth', label: '색감', hint: ['차갑게', '따뜻하게'], colorOnly: true },
  { key: 'sharpness', label: '선명도', hint: ['자연스럽게', '또렷하게'] },
  { key: 'grain', label: '필름 질감', hint: ['매끈하게', '거칠게'] },
];

const PRESETS: { label: string; value: Adjust }[] = [
  { label: '기본', value: DEFAULT_ADJUST },
  { label: '또렷하게', value: { brightness: 0, contrast: 12, saturation: 10, warmth: 0, sharpness: 45, grain: 30 } },
  { label: '필름', value: { brightness: 0, contrast: 8, saturation: -10, warmth: 12, sharpness: 0, grain: 85 } },
  { label: '포근하게', value: { brightness: 8, contrast: -8, saturation: -5, warmth: 18, sharpness: 0, grain: 40 } },
];

const same = (a: Adjust, b: Adjust) => (Object.keys(a) as (keyof Adjust)[]).every((k) => a[k] === b[k]);

/** 필터 세부 조절 슬라이더: 움직이는 즉시 미리보기에 반영돼요. */
export default function AdjustPanel({ filter, adjust, onChange }: Props) {
  const rows = ROWS.filter((r) => !(r.colorOnly && filter === 'bw'));
  const changed = !same(adjust, DEFAULT_ADJUST);

  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-mono text-xs tracking-[0.2em] text-mocha">FINE TUNE</p>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_ADJUST)}
          disabled={!changed}
          className="rounded-full px-3 py-1 text-xs text-mocha transition enabled:hover:bg-cream disabled:opacity-40"
        >
          초기화
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="추천 보정">
        {PRESETS.map((p) => {
          const on = same(adjust, p.value);
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(p.value)}
              className={`rounded-full border px-3 py-1.5 text-xs transition ${
                on ? 'border-ink bg-ink text-ivory' : 'border-beige bg-cream/60 text-mocha hover:bg-white'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-4">
        {rows.map((r) => {
          const [min, max] = ADJUST_RANGE[r.key];
          const base = DEFAULT_ADJUST[r.key];
          const value = adjust[r.key];
          return (
            <label key={r.key} className="block">
              <span className="mb-1 flex items-center justify-between text-sm text-mocha">
                {r.label}
                <span className="font-mono text-xs text-ink">
                  {value > base && min < 0 ? '+' : ''}
                  {value}
                </span>
              </span>
              <input
                type="range"
                min={min}
                max={max}
                step={1}
                value={value}
                onChange={(e) => onChange({ ...adjust, [r.key]: Number(e.target.value) })}
                onDoubleClick={() => onChange({ ...adjust, [r.key]: base })}
                aria-label={r.label}
                className="h-2 w-full cursor-pointer accent-accent"
              />
              {r.hint && (
                <span className="mt-0.5 flex justify-between text-[11px] text-mocha/60">
                  <span>{r.hint[0]}</span>
                  <span>{r.hint[1]}</span>
                </span>
              )}
            </label>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-mocha/60">슬라이더를 두 번 누르면 그 항목만 처음 값으로 돌아가요.</p>
    </div>
  );
}
