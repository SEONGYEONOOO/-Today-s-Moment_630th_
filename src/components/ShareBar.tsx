import { useEffect, useState } from 'react';
import { canvasToBlob, copyText, downloadBlob } from '../lib/utils';

interface Props {
  /** 저장용 고해상도 캔버스를 만들어주는 함수 (화면 캡처가 아니라 사진 합성 결과) */
  getCanvas: () => Promise<HTMLCanvasElement>;
  shareUrl: string | null;
  /** 아직 링크가 없을 때 링크를 만드는 동작 (혼자 촬영 결과용) */
  onCreateLink?: () => void;
  creating?: boolean;
  filenameBase: string;
  disabled?: boolean;
}

type Busy = null | 'png' | 'jpg' | 'file';

export default function ShareBar({ getCanvas, shareUrl, onCreateLink, creating, filenameBase, disabled }: Props) {
  const [busy, setBusy] = useState<Busy>(null);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const canShareLink = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    try {
      const f = new File([new Blob(['x'])], 'a.jpg', { type: 'image/jpeg' });
      setCanShareFiles(typeof navigator.canShare === 'function' && navigator.canShare({ files: [f] }));
    } catch {
      setCanShareFiles(false);
    }
  }, []);

  const save = async (kind: 'png' | 'jpg') => {
    setBusy(kind);
    setMsg(null);
    try {
      const cv = await getCanvas();
      const blob = await canvasToBlob(cv, kind === 'png' ? 'image/png' : 'image/jpeg', 0.95);
      downloadBlob(blob, `${filenameBase}.${kind}`);
    } catch {
      setMsg('저장 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(null);
    }
  };

  const shareFile = async () => {
    setBusy('file');
    setMsg(null);
    try {
      const cv = await getCanvas();
      const blob = await canvasToBlob(cv, 'image/jpeg', 0.95);
      const file = new File([blob], `${filenameBase}.jpg`, { type: 'image/jpeg' });
      await navigator.share({ files: [file], title: '오늘의 기록' });
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') setMsg('이미지 공유에 실패했어요. 다운로드를 이용해 주세요.');
    } finally {
      setBusy(null);
    }
  };

  const shareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.share({ title: '오늘의 기록', text: '오늘의 기록으로 남긴 순간이에요 ✦', url: shareUrl });
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') setMsg('공유에 실패했어요. 링크 복사를 이용해 주세요.');
    }
  };

  const copy = async () => {
    if (!shareUrl) return;
    const ok = await copyText(shareUrl);
    setCopied(ok);
    setMsg(ok ? null : '복사하지 못했어요. 링크를 길게 눌러 직접 복사해 주세요.');
    if (ok) window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-mocha">Save</p>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-primary" disabled={disabled || busy !== null} onClick={() => save('png')}>
            {busy === 'png' ? '저장 중…' : 'PNG 다운로드'}
          </button>
          <button className="btn btn-outline" disabled={disabled || busy !== null} onClick={() => save('jpg')}>
            {busy === 'jpg' ? '저장 중…' : 'JPG 다운로드'}
          </button>
        </div>
        {canShareFiles && (
          <button className="btn btn-outline mt-2 w-full" disabled={disabled || busy !== null} onClick={shareFile}>
            {busy === 'file' ? '준비 중…' : '이미지 공유 · 사진 앱에 저장'}
          </button>
        )}
      </div>

      <div>
        <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-mocha">Share</p>
        {shareUrl ? (
          <div className="space-y-2">
            <input
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-2xl border border-beige bg-white/80 px-4 py-3 font-mono text-xs text-mocha"
              aria-label="공유 링크"
            />
            <div className={`grid gap-2 ${canShareLink ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <button className="btn btn-primary" onClick={copy}>
                {copied ? '복사했어요 ✓' : '링크 복사'}
              </button>
              {canShareLink && (
                <button className="btn btn-outline" onClick={shareLink}>
                  공유하기
                </button>
              )}
            </div>
            <p className="text-xs leading-relaxed text-mocha/70">
              복사한 링크를 카카오톡 등 메신저에 붙여넣어 보내세요.
            </p>
          </div>
        ) : (
          onCreateLink && (
            <button className="btn btn-outline w-full" disabled={disabled || creating} onClick={onCreateLink}>
              {creating ? '링크 만드는 중…' : '공유 링크 만들기'}
            </button>
          )
        )}
      </div>

      {msg && <p role="alert" className="text-sm text-accent">{msg}</p>}
    </div>
  );
}
