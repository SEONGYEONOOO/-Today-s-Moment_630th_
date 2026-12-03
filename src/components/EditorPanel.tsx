import type { ReactNode } from 'react';
import AdjustPanel from './AdjustPanel';
import { CAPTION_MAX, type EditSettings, type FrameKind } from '../lib/types';

interface Props {
  settings: EditSettings;
  onChange: (patch: Partial<EditSettings>) => void;
  hideFilter?: boolean;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-mocha">{title}</p>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-full border border-beige bg-cream/70 p-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-full px-3 py-2.5 text-sm transition ${
            value === o.value ? 'bg-ink text-ivory shadow-sm' : 'text-mocha hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const FRAME_OPTIONS: { value: FrameKind; label: string; swatch: string }[] = [
  {
    value: 'wood',
    label: '우드',
    swatch:
      'repeating-linear-gradient(100deg, rgba(25,10,3,0.28) 0 2px, rgba(0,0,0,0) 2px 7px), linear-gradient(135deg, #7a4f2d, #4b2f1a)',
  },
  { value: 'white', label: '화이트', swatch: 'linear-gradient(135deg, #fffdf6, #efe6d2)' },
  { value: 'black', label: '블랙', swatch: 'linear-gradient(135deg, #2a221b, #0f0b08)' },
  {
    value: 'christmas-red',
    label: '크리스마스 레드',
    swatch:
      'radial-gradient(circle at 20% 12%, #ffd36b 0 3px, rgba(0,0,0,0) 4px), radial-gradient(circle at 50% 8%, #fff4cf 0 3px, rgba(0,0,0,0) 4px), radial-gradient(circle at 80% 12%, #ffd36b 0 3px, rgba(0,0,0,0) 4px), linear-gradient(180deg, #1b4326 0 22%, #a8212b 22%)',
  },
  {
    value: 'christmas-green',
    label: '크리스마스 그린',
    swatch:
      'radial-gradient(circle at 20% 12%, #ffd36b 0 3px, rgba(0,0,0,0) 4px), radial-gradient(circle at 50% 8%, #fff4cf 0 3px, rgba(0,0,0,0) 4px), radial-gradient(circle at 80% 12%, #ffd36b 0 3px, rgba(0,0,0,0) 4px), linear-gradient(180deg, #4a9a5c 0 22%, #1d5a37 22%)',
  },
];

function FramePicker({ value, onChange }: { value: FrameKind; onChange: (v: FrameKind) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="프레임 색상">
      {FRAME_OPTIONS.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex flex-col items-center gap-2 rounded-2xl border px-2 py-3 text-sm transition ${
              on ? 'border-ink bg-white shadow-sm' : 'border-beige bg-cream/60 text-mocha hover:bg-white'
            }`}
          >
            <span
              className={`block h-10 w-10 rounded-full border ${on ? 'border-brass ring-2 ring-brass/60' : 'border-sand'}`}
              style={{ background: o.swatch }}
            />
            <span className={`text-center text-[13px] leading-tight ${on ? 'font-medium text-ink' : ''}`}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between text-sm text-mocha">
        {label}
        <span className="font-mono text-xs text-ink">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer accent-accent"
      />
    </label>
  );
}

export default function EditorPanel({ settings, onChange, hideFilter }: Props) {
  return (
    <div className="space-y-6">
      <Section title="Frame color">
        <FramePicker value={settings.frame} onChange={(frame) => onChange({ frame })} />
      </Section>

      <Section title="Layout">
        <Segmented
          value={settings.layout}
          onChange={(layout) => onChange({ layout })}
          options={[
            { value: 'strip', label: '세로 4컷' },
            { value: 'grid', label: '2 × 2' },
          ]}
        />
      </Section>

      {!hideFilter && (
        <Section title="Filter">
          <Segmented
            value={settings.filter}
            onChange={(filter) => onChange({ filter })}
            options={[
              { value: 'color', label: 'COLOR' },
              { value: 'bw', label: 'BLACK & WHITE' },
            ]}
          />
          <div className="mt-3">
            <AdjustPanel
              filter={settings.filter}
              adjust={settings.adjust}
              onChange={(adjust) => onChange({ adjust })}
            />
          </div>
        </Section>
      )}

      <Section title="Spacing">
        <div className="space-y-4">
          <Range label="사진 사이 간격" value={settings.gap} min={0} max={80} step={2} onChange={(gap) => onChange({ gap })} />
          <Range label="프레임 여백" value={settings.margin} min={20} max={120} step={2} onChange={(margin) => onChange({ margin })} />
        </div>
      </Section>

      <Section title="Caption">
        <input
          type="text"
          value={settings.caption}
          maxLength={CAPTION_MAX}
          onChange={(e) => onChange({ caption: e.target.value })}
          placeholder="짧은 문구를 적어보세요"
          className="w-full rounded-2xl border border-beige bg-white/80 px-4 py-3 text-[16px] text-ink placeholder:text-mocha/50 focus:border-accent focus:outline-none"
        />
        <p className="mt-1 text-right font-mono text-[11px] text-mocha/60">
          {settings.caption.length}/{CAPTION_MAX}
        </p>
      </Section>
    </div>
  );
}
