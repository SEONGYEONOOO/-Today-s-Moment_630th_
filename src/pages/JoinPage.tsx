import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import CameraBooth from '../components/CameraBooth';
import ConfigNotice from '../components/ConfigNotice';
import Layout from '../components/Layout';
import { fetchSession, submitGuest, type SessionView } from '../lib/sessions';
import { supabaseConfigured } from '../lib/supabase';
import { fmtDate, todayStr } from '../lib/utils';

/** 친구(B)가 초대 링크로 들어와 자신의 사진 4장을 촬영하는 페이지 */
export default function JoinPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [session, setSession] = useState<SessionView | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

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
        <p className="mt-20 text-center font-mono text-sm tracking-widest text-mocha">초대장을 여는 중…</p>
      </Layout>
    );
  }

  if (session === null || session.mode !== 'duo') {
    return (
      <Layout>
        <div className="card mt-10 p-6 text-center">
          <p className="font-serif text-xl">초대 링크가 만료되었어요</p>
          <p className="mt-2 text-sm text-mocha">링크가 잘못되었거나 이미 삭제된 세션이에요. 친구에게 새 링크를 부탁해 보세요.</p>
          <Link to="/" className="btn btn-outline mt-5">
            홈으로
          </Link>
        </div>
      </Layout>
    );
  }

  if (session.status === 'complete') {
    return (
      <Layout>
        <div className="card mt-10 p-6 text-center">
          <p className="font-serif text-xl">이미 완성된 포토부스예요</p>
          <p className="mt-2 text-sm text-mocha">이 초대는 이미 사용되었어요. 완성된 사진을 확인해 보세요.</p>
          <Link to={`/r/${id}`} className="btn btn-primary mt-5">
            결과 보기
          </Link>
        </div>
      </Layout>
    );
  }

  const onDone = async (blobs: Blob[]) => {
    setErr(null);
    setBusy(true);
    try {
      await submitGuest(id, blobs, todayStr());
      nav(`/r/${id}`, { replace: true });
    } catch (e) {
      const unavailable = (e as Error)?.message === 'SESSION_UNAVAILABLE';
      setErr(
        unavailable
          ? '이 세션은 이미 완료되었거나 만료되었어요.'
          : '업로드에 실패했어요. 네트워크를 확인하고 다시 시도해 주세요.',
      );
      setBusy(false);
    }
  };

  if (!started) {
    return (
      <Layout>
        <div className="animate-rise pt-4 text-center">
          <p className="eyebrow">You’re invited</p>
          <h1 className="mt-2 font-serif text-3xl">친구가 초대했어요</h1>
          <p className="mt-3 text-sm leading-relaxed text-mocha">
            {fmtDate(session.host_date)}에 친구가 먼저 4장을 찍어 두었어요.
            <br />
            이제 내 차례예요. 4장을 찍으면 두 사람의 사진이 한 장으로 합쳐져요.
          </p>
          <div className="mt-6 grid grid-cols-4 gap-2 opacity-90">
            {session.host_urls.map((u, i) => (
              <div key={u} className="relative aspect-[4/5] overflow-hidden rounded-xl bg-cream">
                <img src={u} alt="" className="h-full w-full object-cover blur-md" />
                <span className="absolute inset-0 flex items-center justify-center font-mono text-xs text-ivory drop-shadow">
                  {i + 1}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-mocha/60">친구의 사진은 완성 후에 함께 볼 수 있어요.</p>
          <button className="btn btn-primary mt-8 w-full" onClick={() => setStarted(true)}>
            내 사진 촬영하기
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="animate-rise pt-2">
        <p className="eyebrow text-center">Together · 두 번째 기록</p>
        <h1 className="mb-4 mt-2 text-center font-serif text-2xl">내 사진 4장을 찍어요</h1>
        <CameraBooth
          onDone={onDone}
          busy={busy}
          busyLabel="사진을 합치는 중…"
          errorMessage={err}
          doneLabel="촬영 완료 · 결과 보기"
        />
      </div>
    </Layout>
  );
}
