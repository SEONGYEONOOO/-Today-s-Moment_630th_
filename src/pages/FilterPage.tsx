import { useEffect, useMemo, useRef } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import ComposedCanvas from '../components/ComposedCanvas';
import Layout from '../components/Layout';
import { useBooth } from '../lib/booth';
import { renderCell } from '../lib/compose';
import { useBoothImages } from '../lib/images';
import AdjustPanel from '../components/AdjustPanel';
import type { Adjust, FilterKind } from '../lib/types';

function FilterCard({
  kind,
  label,
  desc,
  selected,
  image,
  adjust,
  onSelect,
}: {
  kind: FilterKind;
  label: string;
  desc: string;
  selected: boolean;
  image: ImageBitmap | null;
  adjust: Adjust;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  // 항상 원본 이미지에서 다시 보정해 그립니다.
  useEffect(() => {
    if (!image || !ref.current) return;
    const cv = renderCell(image, 240, 300, kind, 1, adjust);
    const el = ref.current;
    el.width = cv.width;
    el.height = cv.height;
    el.getContext('2d')?.drawImage(cv, 0, 0);
  }, [image, kind, adjust]);

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`card overflow-hidden text-left transition ${
        selected ? 'border-ink shadow-[0_10px_30px_rgba(80,60,30,0.15)]' : 'opacity-90 hover:opacity-100'
      }`}
    >
      <canvas ref={ref} className="block aspect-[4/5] w-full bg-cream object-cover" />
      <div className="p-3">
        <p className="font-mono text-xs tracking-[0.15em]">{label}</p>
        <p className="mt-1 text-xs leading-relaxed text-mocha">{desc}</p>
      </div>
    </button>
  );
}

export default function FilterPage() {
  const nav = useNavigate();
  const { photos, shotDate, settings, updateSettings } = useBooth();
  const defs = useMemo(() => (photos.length === 4 ? [{ sources: photos, date: shotDate }] : null), [photos, shotDate]);
  const { groups, error } = useBoothImages(defs);

  if (photos.length !== 4) return <Navigate to="/" replace />;

  const first = groups?.[0]?.images[0] ?? null;

  return (
    <Layout size="md">
      <div className="animate-rise pt-2">
        <p className="eyebrow text-center">Step 3</p>
        <h1 className="mb-1 mt-2 text-center font-serif text-3xl">필터를 골라 보세요</h1>
        <p className="mb-5 text-center text-sm text-mocha">원본은 그대로 보관돼서 언제든 다시 바꿀 수 있어요.</p>

        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="필터">
          <FilterCard
            kind="color"
            label="COLOR"
            desc="자연스러운 피부톤, 따뜻하고 부드러운 색감"
            selected={settings.filter === 'color'}
            image={first}
            adjust={settings.adjust}
            onSelect={() => updateSettings({ filter: 'color' })}
          />
          <FilterCard
            kind="bw"
            label="BLACK & WHITE"
            desc="깊은 블랙과 은은한 그레인의 흑백 필름"
            selected={settings.filter === 'bw'}
            image={first}
            adjust={settings.adjust}
            onSelect={() => updateSettings({ filter: 'bw' })}
          />
        </div>

        <div className="mt-6">
          <AdjustPanel
            filter={settings.filter}
            adjust={settings.adjust}
            onChange={(adjust) => updateSettings({ adjust })}
          />
        </div>

        {error && (
          <p role="alert" className="mt-4 text-center text-sm text-accent">
            {error}
          </p>
        )}

        <div className="mx-auto mt-8 w-full max-w-[260px]">
          <ComposedCanvas groups={groups} settings={settings} previewWidth={520} />
        </div>

        <div className="mt-8 flex flex-col gap-2">
          <button className="btn btn-primary" onClick={() => nav('/edit')} disabled={!groups}>
            다음 · 프레임 꾸미기
          </button>
          <Link to="/camera/solo" className="btn btn-ghost">
            다시 촬영하기
          </Link>
        </div>
      </div>
    </Layout>
  );
}
