import { useEffect, useRef, useState } from 'react';
import { composeBooth, type PhotoGroup } from '../lib/compose';
import type { EditSettings } from '../lib/types';

interface Props {
  groups: PhotoGroup[] | null;
  settings: EditSettings;
  /** 미리보기 캔버스의 실제 픽셀 너비 (저장은 별도로 원본 크기로 합성) */
  previewWidth?: number;
  className?: string;
}

/** 설정이 바뀔 때마다 원본에서 다시 보정·합성해 실시간으로 미리보기를 그립니다. */
export default function ComposedCanvas({ groups, settings, previewWidth = 720, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const seq = useRef(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!groups) {
      setReady(false);
      return;
    }
    const id = ++seq.current;
    const t = window.setTimeout(async () => {
      try {
        const cv = await composeBooth({ groups, ...settings }, previewWidth);
        if (id !== seq.current) return;
        const el = ref.current;
        if (!el) return;
        el.width = cv.width;
        el.height = cv.height;
        el.getContext('2d')?.drawImage(cv, 0, 0);
        setReady(true);
        setFailed(false);
      } catch {
        if (id === seq.current) setFailed(true);
      }
    }, 30);
    return () => window.clearTimeout(t);
  }, [groups, settings, previewWidth]);

  return (
    <div className={`relative ${className}`}>
      <canvas
        ref={ref}
        aria-label="완성된 사진 미리보기"
        className={`block h-auto w-full rounded-sm bg-white shadow-[0_18px_40px_rgba(80,60,30,0.18)] transition-opacity duration-300 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-mono text-xs tracking-widest text-mocha/70">
            {failed ? '미리보기를 만들지 못했어요' : '현상 중…'}
          </span>
        </div>
      )}
    </div>
  );
}
