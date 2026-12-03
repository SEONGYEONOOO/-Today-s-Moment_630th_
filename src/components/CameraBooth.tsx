import { useEffect, useRef, useState } from 'react';
import { useCamera, type CamStatus } from '../lib/camera';
import { copyText, isInAppBrowser } from '../lib/utils';

interface Shot {
  blob: Blob;
  url: string;
}

interface Props {
  onDone: (blobs: Blob[]) => void | Promise<void>;
  doneLabel: string;
  busy?: boolean;
  busyLabel?: string;
  errorMessage?: string | null;
}

const TOTAL = 4;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function statusText(s: CamStatus): { title: string; body: string } | null {
  switch (s) {
    case 'denied':
      return {
        title: '카메라 권한이 필요해요',
        body: '주소창 옆의 카메라 아이콘이나 브라우저 설정에서 카메라를 허용한 뒤 다시 시도해 주세요.',
      };
    case 'nodevice':
      return { title: '카메라를 찾지 못했어요', body: '연결된 카메라가 있는지 확인하고 다시 시도해 주세요.' };
    case 'insecure':
      return { title: '안전한 연결이 필요해요', body: '카메라는 HTTPS 주소(또는 localhost)에서만 사용할 수 있어요.' };
    case 'unsupported':
      return {
        title: '이 브라우저는 카메라를 지원하지 않아요',
        body: '최신 Safari, Chrome, Edge 등에서 열어 주세요.',
      };
    case 'error':
      return {
        title: '카메라를 시작하지 못했어요',
        body: '다른 앱이 카메라를 사용 중이라면 종료한 뒤 다시 시도해 주세요.',
      };
    default:
      return null;
  }
}

export default function CameraBooth({ onDone, doneLabel, busy, busyLabel, errorMessage }: Props) {
  const { videoRef, status, facing, canSwitch, start, stop, flip, capture } = useCamera();

  const [shots, setShots] = useState<(Shot | null)[]>(() => Array(TOTAL).fill(null));
  const [phase, setPhase] = useState<'live' | 'review'>('live');
  const [shooting, setShooting] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [flash, setFlash] = useState(0);
  const [retake, setRetake] = useState<number | null>(null);
  const [localErr, setLocalErr] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const token = useRef(0);
  const shotsRef = useRef(shots);
  shotsRef.current = shots;

  // 마운트 시 카메라 시작 / 언마운트 시 촬영 중단 + 스트림 정리 + 미리보기 URL 해제
  useEffect(() => {
    void start('user');
    return () => {
      token.current++;
      stop();
      shotsRef.current.forEach((s) => s && URL.revokeObjectURL(s.url));
    };
  }, [start, stop]);

  const runShots = async (indices: number[]) => {
    const my = ++token.current;
    setShooting(true);
    setLocalErr(null);
    try {
      for (let k = 0; k < indices.length; k++) {
        const idx = indices[k];
        setActive(idx);
        for (let n = 3; n >= 1; n--) {
          setCount(n);
          await wait(1000);
          if (token.current !== my) return;
        }
        setCount(null);
        const blob = await capture();
        if (token.current !== my) return;
        setFlash((f) => f + 1);
        setShots((prev) => {
          const next = [...prev];
          const old = next[idx];
          if (old) URL.revokeObjectURL(old.url);
          next[idx] = { blob, url: URL.createObjectURL(blob) };
          return next;
        });
        await wait(k < indices.length - 1 ? 900 : 700);
        if (token.current !== my) return;
      }
      setRetake(null);
      setPhase('review');
      stop(); // 촬영이 끝나면 카메라를 끕니다
    } catch {
      if (token.current === my) setLocalErr('촬영에 실패했어요. 카메라 상태를 확인하고 다시 시도해 주세요.');
    } finally {
      if (token.current === my) {
        setShooting(false);
        setCount(null);
      }
    }
  };

  const cancelShooting = () => {
    token.current++;
    setShooting(false);
    setCount(null);
  };

  const onShutter = () => void runShots(retake !== null ? [retake] : [0, 1, 2, 3]);

  const retakeOne = (i: number) => {
    setRetake(i);
    setActive(i);
    setPhase('live');
    void start(facing);
  };

  const retakeAll = () => {
    setShots((prev) => {
      prev.forEach((s) => s && URL.revokeObjectURL(s.url));
      return Array(TOTAL).fill(null);
    });
    setRetake(null);
    setActive(0);
    setPhase('live');
    void start(facing);
  };

  const cancelRetake = () => {
    setRetake(null);
    setPhase('review');
    stop();
  };

  const complete = () => {
    const blobs = shots.map((s) => s?.blob).filter((b): b is Blob => !!b);
    if (blobs.length === TOTAL) void onDone(blobs);
  };

  const info = statusText(status);
  const showHelp = info && isInAppBrowser();

  /* ───────── 확인 화면 ───────── */
  if (phase === 'review') {
    return (
      <div className="animate-rise">
        <p className="eyebrow text-center">Review</p>
        <h2 className="mt-2 text-center font-serif text-2xl">사진을 확인해 주세요</h2>
        <p className="mt-1 text-center text-sm text-mocha">마음에 들지 않는 컷은 따로 다시 찍을 수 있어요.</p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          {shots.map((s, i) => (
            <div key={i} className="relative overflow-hidden rounded-2xl bg-cream shadow-sm">
              {s && <img src={s.url} alt={`${i + 1}번째 사진`} className="aspect-[4/5] w-full object-cover" />}
              <span className="absolute left-2 top-2 rounded-full bg-ink/70 px-2 py-0.5 font-mono text-[11px] text-ivory">
                {i + 1}
              </span>
              <button
                onClick={() => retakeOne(i)}
                disabled={busy}
                className="absolute inset-x-2 bottom-2 rounded-full bg-white/90 py-2 text-xs font-medium text-ink backdrop-blur hover:bg-white disabled:opacity-50"
              >
                다시 찍기
              </button>
            </div>
          ))}
        </div>

        {errorMessage && (
          <p role="alert" className="mt-4 text-center text-sm text-accent">
            {errorMessage}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2">
          <button className="btn btn-primary" onClick={complete} disabled={busy}>
            {busy ? busyLabel ?? '처리 중…' : doneLabel}
          </button>
          <button className="btn btn-ghost" onClick={retakeAll} disabled={busy}>
            전체 다시 촬영하기
          </button>
        </div>
      </div>
    );
  }

  /* ───────── 촬영 화면 ───────── */
  return (
    <div>
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px] bg-ink shadow-[0_18px_40px_rgba(43,38,32,0.25)]">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="absolute inset-0 h-full w-full object-cover"
          style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }}
        />

        {/* 구도 가이드 */}
        <div className="pointer-events-none absolute inset-4 rounded-2xl border border-white/25" />

        <div className="absolute left-4 top-4 rounded-full bg-black/40 px-3 py-1 font-mono text-xs text-white backdrop-blur">
          {Math.min(active + 1, TOTAL)} / {TOTAL}
        </div>

        {status !== 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/85 px-6 text-center text-ivory">
            {info ? (
              <>
                <p className="font-serif text-xl">{info.title}</p>
                <p className="text-sm leading-relaxed text-ivory/80">{info.body}</p>
                {showHelp && (
                  <div className="mt-1 rounded-2xl bg-white/10 p-3 text-xs leading-relaxed text-ivory/85">
                    카카오톡·인스타그램 같은 앱 안의 브라우저에서는 카메라가 제한될 수 있어요. 화면의 ⋯ 메뉴에서
                    ‘다른 브라우저로 열기’를 선택하거나, 링크를 복사해 Safari/Chrome에서 열어 주세요.
                    <button
                      className="mt-2 block w-full rounded-full bg-white/90 py-2 font-medium text-ink"
                      onClick={async () => {
                        const ok = await copyText(window.location.href);
                        setLinkCopied(ok);
                      }}
                    >
                      {linkCopied ? '복사했어요 ✓' : '현재 주소 복사'}
                    </button>
                  </div>
                )}
                {status !== 'insecure' && status !== 'unsupported' && (
                  <button className="btn btn-primary mt-1 bg-ivory !text-ink hover:!bg-white" onClick={() => start(facing)}>
                    다시 시도
                  </button>
                )}
              </>
            ) : (
              <p className="font-mono text-sm tracking-widest">카메라를 준비하고 있어요…</p>
            )}
          </div>
        )}

        {count !== null && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span key={count} className="animate-pop font-serif text-[9rem] leading-none text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
              {count}
            </span>
          </div>
        )}

        {flash > 0 && <div key={flash} className="pointer-events-none absolute inset-0 animate-flash bg-white" />}
      </div>

      <p className="mt-3 text-center text-sm text-mocha">
        {shooting
          ? '움직이지 말고 웃어 보세요 ✦'
          : retake !== null
            ? `${retake + 1}번 컷을 다시 찍어요`
            : '버튼을 누르면 3초 간격으로 4장이 자동 촬영돼요'}
      </p>

      {/* 컨트롤 */}
      <div className="mt-4 grid grid-cols-3 items-center">
        <div className="justify-self-start">
          {canSwitch && (
            <button
              onClick={flip}
              disabled={shooting || status === 'starting'}
              aria-label="전면/후면 카메라 전환"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-sand bg-white/70 text-ink transition hover:bg-white disabled:opacity-40"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 7h-3.5l-1.5-2h-6L7.5 7H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1Z" />
                <path d="M9.5 13a2.7 2.7 0 0 1 4.6-1.6M14.5 13a2.7 2.7 0 0 1-4.6 1.6M14.2 10.8v.9h-.9M9.8 15.2v-.9h.9" />
              </svg>
            </button>
          )}
        </div>

        <button
          onClick={onShutter}
          disabled={shooting || status !== 'ready'}
          aria-label={retake !== null ? `${retake + 1}번 컷 촬영` : '촬영 시작'}
          className="justify-self-center rounded-full border-4 border-ink/80 p-1 transition active:scale-95 disabled:opacity-40"
        >
          <span className="block h-[62px] w-[62px] rounded-full bg-ink" />
        </button>

        <div className="justify-self-end">
          {shooting ? (
            <button className="btn btn-ghost px-2" onClick={cancelShooting}>
              취소
            </button>
          ) : retake !== null ? (
            <button className="btn btn-ghost px-2" onClick={cancelRetake}>
              돌아가기
            </button>
          ) : null}
        </div>
      </div>

      {localErr && (
        <p role="alert" className="mt-3 text-center text-sm text-accent">
          {localErr}
        </p>
      )}

      {/* 촬영된 컷 */}
      <div className="mt-5 grid grid-cols-4 gap-2">
        {shots.map((s, i) => (
          <div
            key={i}
            className={`relative aspect-[4/5] overflow-hidden rounded-xl bg-cream ${
              shooting && active === i ? 'ring-2 ring-accent' : ''
            }`}
          >
            {s ? (
              <img src={s.url} alt={`${i + 1}번째 사진`} className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full items-center justify-center font-mono text-xs text-mocha/50">{i + 1}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
