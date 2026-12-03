import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import ComposedCanvas from '../components/ComposedCanvas';
import ConfigNotice from '../components/ConfigNotice';
import EditorPanel from '../components/EditorPanel';
import Layout from '../components/Layout';
import ShareBar from '../components/ShareBar';
import { useBooth } from '../lib/booth';
import { composeBooth } from '../lib/compose';
import { toBitmap, useBoothImages } from '../lib/images';
import { createSoloShare, deleteSession, fetchSession, saveSettings, type SessionView } from '../lib/sessions';
import { supabaseConfigured } from '../lib/supabase';
import { DEFAULT_SETTINGS, normalizeAdjust, type EditSettings } from '../lib/types';
import { canvasToBlob, clearHostToken, getHostToken } from '../lib/utils';

export default function ResultPage() {
  const { id } = useParams();
  return id ? <RemoteResult id={id} /> : <LocalResult />;
}

/* ───────────── 혼자 촬영한 결과 (이 기기 메모리) ───────────── */
function LocalResult() {
  const nav = useNavigate();
  const { photos, shotDate, settings, reset } = useBooth();
  const defs = useMemo(() => (photos.length === 4 ? [{ sources: photos, date: shotDate }] : null), [photos, shotDate]);
  const { groups, error } = useBoothImages(defs);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [shareErr, setShareErr] = useState<string | null>(null);

  if (photos.length !== 4) return <Navigate to="/" replace />;

  // 저장용: 원본 해상도로 다시 합성 (화면 캡처 아님)
  const getCanvas = () => composeBooth({ groups: groups!, ...settings });

  const createLink = async () => {
    if (!groups) return;
    setCreating(true);
    setShareErr(null);
    try {
      // 링크 공유용으로는 용량을 줄여 업로드 (다운로드는 위의 고해상도 그대로)
      const cv = await composeBooth({ groups, ...settings }, 1000);
      const blob = await canvasToBlob(cv, 'image/jpeg', 0.88);
      const { id } = await createSoloShare(blob, shotDate, settings.caption);
      setShareUrl(`${window.location.origin}/r/${id}`);
    } catch {
      setShareErr('링크를 만들지 못했어요. 네트워크를 확인하고 다시 시도해 주세요.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Layout size="lg">
      <div className="animate-rise pt-2">
        <p className="eyebrow text-center">Complete</p>
        <h1 className="mb-6 mt-2 text-center font-serif text-3xl">오늘의 기록이 완성됐어요</h1>

        <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
          <div className="mx-auto w-full max-w-[420px]">
            <ComposedCanvas groups={groups} settings={settings} previewWidth={settings.layout === 'strip' ? 560 : 640} />
            {error && (
              <p role="alert" className="mt-3 text-center text-sm text-accent">
                {error}
              </p>
            )}
          </div>

          <div className="card p-5">
            <ShareBar
              getCanvas={getCanvas}
              shareUrl={shareUrl}
              onCreateLink={supabaseConfigured ? createLink : undefined}
              creating={creating}
              filenameBase={`todays-moment-${shotDate.replace(/-/g, '')}`}
              disabled={!groups}
            />
            {shareErr && (
              <p role="alert" className="mt-3 text-sm text-accent">
                {shareErr}
              </p>
            )}
            {supabaseConfigured && !shareUrl && (
              <p className="mt-3 text-xs leading-relaxed text-mocha/70">
                공유 링크를 만들면 완성본이 서버에 7일간 저장되고, 링크를 아는 사람만 볼 수 있어요.
              </p>
            )}
            <div className="mt-6 flex flex-col gap-2 border-t border-beige pt-5">
              <Link to="/edit" className="btn btn-outline">
                다시 꾸미기
              </Link>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  reset();
                  nav('/mode?type=solo');
                }}
              >
                새로 촬영하기
              </button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

/* ───────────── 서버에 저장된 결과 (/r/:id) ───────────── */
function RemoteResult({ id }: { id: string }) {
  const nav = useNavigate();
  const [session, setSession] = useState<SessionView | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);
  const [settings, setSettings] = useState<EditSettings>(DEFAULT_SETTINGS);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const hostToken = getHostToken(id);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let cancelled = false;
    fetchSession(id)
      .then((s) => !cancelled && setSession(s))
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [id]);

  // 서버에 저장된 공유 기본 설정으로 시작 (보는 사람은 자기 화면에서만 바꿔볼 수 있어요)
  useEffect(() => {
    if (!session) return;
    setSettings({
      filter: session.filter,
      adjust: normalizeAdjust(session.adjust),
      layout: session.layout,
      frame: session.frame ?? 'wood',
      gap: session.gap,
      margin: session.margin,
      caption: session.caption,
    });
  }, [session]);

  const defs = useMemo(
    () =>
      session && session.mode === 'duo' && session.status === 'complete'
        ? [
            { sources: session.host_urls, date: session.host_date },
            { sources: session.guest_urls, date: session.guest_date ?? session.host_date },
          ]
        : null,
    [session],
  );
  const { groups, error: imgError } = useBoothImages(defs);

  if (!supabaseConfigured) {
    return (
      <Layout>
        <ConfigNotice />
      </Layout>
    );
  }

  if (loadError) {
    return (
      <Layout>
        <div className="card mt-10 p-6 text-center">
          <p className="font-serif text-xl">불러오지 못했어요</p>
          <p className="mt-2 text-sm text-mocha">네트워크를 확인하고 다시 시도해 주세요.</p>
          <button className="btn btn-primary mt-5" onClick={() => window.location.reload()}>
            새로고침
          </button>
        </div>
      </Layout>
    );
  }

  if (session === undefined) {
    return (
      <Layout>
        <p className="mt-20 text-center font-mono text-sm tracking-widest text-mocha">사진을 현상하는 중…</p>
      </Layout>
    );
  }

  if (session === null) {
    return (
      <Layout>
        <div className="card mt-10 p-6 text-center">
          <p className="font-serif text-xl">사진을 찾을 수 없어요</p>
          <p className="mt-2 text-sm text-mocha">보관 기간이 지났거나 삭제된 링크예요.</p>
          <Link to="/" className="btn btn-primary mt-5">
            새로 촬영하기
          </Link>
        </div>
      </Layout>
    );
  }

  if (session.status === 'waiting') return <Navigate to={`/wait/${id}`} replace />;

  const shareUrl = `${window.location.origin}/r/${id}`;
  const expires = new Date(session.expires_at).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const remove = async () => {
    if (!hostToken) return;
    if (!window.confirm('이 사진과 공유 링크를 지금 삭제할까요? 되돌릴 수 없어요.')) return;
    setDeleting(true);
    try {
      await deleteSession(id, hostToken);
      clearHostToken(id);
      nav('/', { replace: true });
    } catch {
      setMsg('삭제하지 못했어요. 잠시 후 다시 시도해 주세요.');
      setDeleting(false);
    }
  };

  /* 혼자 촬영한 공유본: 완성된 이미지를 그대로 보여주고, 저장은 PNG/JPG로 변환 */
  if (session.mode === 'solo') {
    const getCanvas = async () => {
      const bmp = await toBitmap(session.final_url!);
      const cv = document.createElement('canvas');
      cv.width = bmp.width;
      cv.height = bmp.height;
      cv.getContext('2d')!.drawImage(bmp, 0, 0);
      return cv;
    };
    return (
      <Layout size="lg">
        <div className="animate-rise pt-2">
          <p className="eyebrow text-center">Shared moment</p>
          <h1 className="mb-6 mt-2 text-center font-serif text-3xl">오늘의 기록</h1>
          <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
            <div className="mx-auto w-full max-w-[420px]">
              {session.final_url && (
                <img
                  src={session.final_url}
                  alt="공유된 네컷 사진"
                  className="block h-auto w-full rounded-sm bg-white shadow-[0_18px_40px_rgba(80,60,30,0.18)]"
                />
              )}
            </div>
            <div className="card p-5">
              <ShareBar
                getCanvas={getCanvas}
                shareUrl={shareUrl}
                filenameBase={`todays-moment-${session.host_date.replace(/-/g, '')}`}
              />
              <p className="mt-4 text-xs text-mocha/70">{expires}까지 보관돼요.</p>
              {msg && <p role="alert" className="mt-2 text-sm text-accent">{msg}</p>}
              <div className="mt-6 flex flex-col gap-2 border-t border-beige pt-5">
                {hostToken && (
                  <button className="btn btn-ghost" onClick={remove} disabled={deleting}>
                    {deleting ? '삭제 중…' : '이 사진 지금 삭제하기'}
                  </button>
                )}
                <Link to="/mode?type=solo" className="btn btn-outline">
                  나도 촬영해 보기
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  /* 친구와 함께 촬영한 8컷 결과 */
  const getCanvas = () => composeBooth({ groups: groups!, ...settings });

  const persist = async () => {
    if (!hostToken) return;
    setSaving(true);
    setMsg(null);
    try {
      const ok = await saveSettings(id, hostToken, settings);
      setMsg(ok ? '이 설정이 공유 링크의 기본 모습으로 저장됐어요.' : '저장할 권한이 없어요.');
    } catch {
      setMsg('저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout size="lg">
      <div className="animate-rise pt-2">
        <p className="eyebrow text-center">Together</p>
        <h1 className="mb-6 mt-2 text-center font-serif text-3xl">함께 기록한 순간이 완성됐어요</h1>

        <div className="grid items-start gap-8 lg:grid-cols-[1fr_400px]">
          <div className="mx-auto w-full max-w-[520px] lg:sticky lg:top-6">
            <ComposedCanvas groups={groups} settings={settings} previewWidth={settings.layout === 'strip' ? 760 : 640} />
            {imgError && (
              <p role="alert" className="mt-3 text-center text-sm text-accent">
                {imgError}
              </p>
            )}
          </div>

          <div className="space-y-4">
            <div className="card p-5">
              <ShareBar
                getCanvas={getCanvas}
                shareUrl={shareUrl}
                filenameBase={`todays-moment-together-${session.host_date.replace(/-/g, '')}`}
                disabled={!groups}
              />
            </div>

            <details className="card p-5" open>
              <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-[0.2em] text-mocha">
                Customize
              </summary>
              <div className="mt-4">
                <EditorPanel settings={settings} onChange={(p) => setSettings((s) => ({ ...s, ...p }))} />
                {hostToken ? (
                  <button className="btn btn-outline mt-6 w-full" onClick={persist} disabled={saving}>
                    {saving ? '저장 중…' : '이 설정을 공유 기본값으로 저장'}
                  </button>
                ) : (
                  <p className="mt-4 text-xs leading-relaxed text-mocha/70">
                    여기서 바꾼 모습은 내 화면과 내 다운로드에만 적용돼요.
                  </p>
                )}
              </div>
            </details>

            <div className="px-1 text-xs leading-relaxed text-mocha/70">
              <p>{expires}까지 보관된 뒤 자동으로 삭제돼요.</p>
              {msg && <p role="alert" className="mt-2 text-sm text-accent">{msg}</p>}
              {hostToken && (
                <button className="btn btn-ghost mt-2 px-0" onClick={remove} disabled={deleting}>
                  {deleting ? '삭제 중…' : '이 세션과 사진 지금 삭제하기'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
