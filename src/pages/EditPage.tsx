import { useMemo } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import ComposedCanvas from '../components/ComposedCanvas';
import EditorPanel from '../components/EditorPanel';
import Layout from '../components/Layout';
import { useBooth } from '../lib/booth';
import { useBoothImages } from '../lib/images';

export default function EditPage() {
  const nav = useNavigate();
  const { photos, shotDate, settings, updateSettings } = useBooth();
  const defs = useMemo(() => (photos.length === 4 ? [{ sources: photos, date: shotDate }] : null), [photos, shotDate]);
  const { groups, error } = useBoothImages(defs);

  if (photos.length !== 4) return <Navigate to="/" replace />;

  return (
    <Layout size="lg">
      <div className="animate-rise pt-2">
        <p className="eyebrow text-center">Step 4</p>
        <h1 className="mb-6 mt-2 text-center font-serif text-3xl">나만의 프레임으로 완성해요</h1>

        <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
          <div className="mx-auto w-full max-w-[420px] lg:sticky lg:top-6">
            <ComposedCanvas
              groups={groups}
              settings={settings}
              previewWidth={settings.layout === 'strip' ? 560 : 640}
            />
            {error && (
              <p role="alert" className="mt-3 text-center text-sm text-accent">
                {error}
              </p>
            )}
          </div>

          <div className="card p-5">
            <EditorPanel settings={settings} onChange={updateSettings} />
            <div className="mt-8 flex flex-col gap-2">
              <button className="btn btn-primary" onClick={() => nav('/result')} disabled={!groups}>
                완성하기
              </button>
              <Link to="/filter" className="btn btn-ghost">
                필터로 돌아가기
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
