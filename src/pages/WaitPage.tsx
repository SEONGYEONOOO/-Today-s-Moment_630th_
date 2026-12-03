import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ConfigNotice from '../components/ConfigNotice';
import Layout from '../components/Layout';
import { deleteSession, fetchSession, type SessionView } from '../lib/sessions';
import { supabaseConfigured } from '../lib/supabase';
import { clearHostToken, copyText, getHostToken } from '../lib/utils';

/** 친구 초대 대기: 3초마다 서버를 확인하고, 친구가 촬영을 마치면 결과 페이지로 이동 */
export default function WaitPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [session, setSession] = useState<SessionView | null | undefined>(undefined);
  const [netError, setNetError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const hostToken = getHostToken(id);
  const inviteUrl = `${window.location.origin}/join/${id}`;

  useEffect(() => {
    if (!supabaseConfigured) return;
    let stopped = false;
    const tick = async () => {
      try {
        const s = await fetchSession(id);
        if (stopped) return;
        setSession(s);
        setNetError(false);
        if (s && s.status === 'complete') nav(`/r/${id}`, { replace: true });
      } catch {
        if (!stopped) setNetError(true);
      }
    };
    void tick();
    const t = window.setInterval(tick, 3000);
    return () => {
      stopped = true;
      window.clearInterval(t);
    };
  }, [id, nav]);

  if (!supabaseConfigured) {
    return (
      <Layout>
        <ConfigNotice />
      </Layout>
    );
  }

  const copy = async () => {
    const ok = await copyText(inviteUrl);
    setCopied(ok);
    setMsg(ok ? null : '복사하지 못했어요. 링크를 길게 눌러 직접 복사해 주세요.');
    if (ok) window.setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    try {
      await navigator.share({
        title: '오늘의 기록',
        text: '같이 네컷 사진 찍어요! 링크로 들어와서 4장만 찍어 주세요 ✦',
        url: inviteUrl,
      });
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') setMsg('공유에 실패했어요. 링크 복사를 이용해 주세요.');
    }
  };

  const remove = async () => {
    if (!hostToken) return;
    if (!window.confirm('이 세션과 업로드된 사진을 지금 삭제할까요? 되돌릴 수 없어요.')) return;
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

  if (session === undefined) {
    return (
      <Layout>
        <p className="mt-20 text-center font-mono text-sm tracking-widest text-mocha">
          {netError ? '연결을 확인하고 있어요…' : '불러오는 중…'}
        </p>
      </Layout>
    );
  }

  if (session === null) {
    return (
      <Layout>
        <div className="card mt-10 p-6 text-center">
          <p className="font-serif text-xl">세션을 찾을 수 없어요</p>
          <p className="mt-2 text-sm text-mocha">만료되었거나 삭제된 링크예요. 새로 촬영을 시작해 주세요.</p>
          <Link to="/mode?type=duo" className="btn btn-primary mt-5">
            새로 시작하기
          </Link>
        </div>
      </Layout>
    );
  }

  const canShare = typeof navigator.share === 'function';
  const expires = new Date(session.expires_at).toLocaleString('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Layout>
      <div className="animate-rise pt-2 text-center">
        <p className="eyebrow">Waiting for your friend</p>
        <h1 className="mt-2 font-serif text-3xl">친구를 기다리고 있어요</h1>
        <p className="mt-2 text-sm leading-relaxed text-mocha">
          아래 링크를 카카오톡 등으로 보내 주세요.
          <br />
          친구가 4장을 찍으면 이 화면이 자동으로 결과로 넘어가요.
        </p>

        <div className="mt-6 grid grid-cols-4 gap-2">
          {session.host_urls.map((u, i) => (
            <img key={u} src={u} alt={`내 ${i + 1}번째 사진`} className="aspect-[4/5] w-full rounded-xl object-cover" />
          ))}
        </div>

        <div className="mt-6 flex items-center justify-center gap-1.5" aria-label="대기 중">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-2 w-2 animate-dot rounded-full bg-accent" style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </div>

        <div className="card mt-6 p-4 text-left">
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-mocha">Invite link</p>
          <input
            readOnly
            value={inviteUrl}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="초대 링크"
            className="w-full rounded-2xl border border-beige bg-white/80 px-4 py-3 font-mono text-xs text-mocha"
          />
          <div className={`mt-2 grid gap-2 ${canShare ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <button className="btn btn-primary" onClick={copy}>
              {copied ? '복사했어요 ✓' : '링크 복사'}
            </button>
            {canShare && (
              <button className="btn btn-outline" onClick={share}>
                공유하기
              </button>
            )}
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-mocha/70">
          새로고침하거나 다른 기기에서 이 주소를 열어도 대기 상태가 유지돼요.
          <br />
          {expires}까지 친구가 참여하지 않으면 자동으로 삭제돼요.
        </p>

        {msg && (
          <p role="alert" className="mt-3 text-sm text-accent">
            {msg}
          </p>
        )}
        {netError && <p className="mt-3 text-xs text-mocha/70">연결이 불안정해요. 다시 확인하는 중…</p>}

        {hostToken && (
          <button className="btn btn-ghost mt-4" onClick={remove} disabled={deleting}>
            {deleting ? '삭제 중…' : '이 세션 지금 삭제하기'}
          </button>
        )}
      </div>
    </Layout>
  );
}
