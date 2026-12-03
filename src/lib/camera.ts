import { useCallback, useEffect, useRef, useState } from 'react';

export type Facing = 'user' | 'environment';
export type CamStatus =
  | 'idle'
  | 'starting'
  | 'ready'
  | 'denied'
  | 'nodevice'
  | 'insecure'
  | 'unsupported'
  | 'error';

/** 촬영 원본 비율 (높이 / 너비) = 4:5 세로 */
export const CAPTURE_RATIO = 1.25;
const MAX_CAPTURE_WIDTH = 1440;

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const reqId = useRef(0);
  const facingRef = useRef<Facing>('user');
  const statusRef = useRef<CamStatus>('idle');

  const [facing, setFacing] = useState<Facing>('user');
  const [status, _setStatus] = useState<CamStatus>('idle');
  const [canSwitch, setCanSwitch] = useState(false);

  const setStatus = useCallback((s: CamStatus) => {
    statusRef.current = s;
    _setStatus(s);
  }, []);

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    const v = videoRef.current;
    if (v) {
      try {
        v.pause();
      } catch {
        /* noop */
      }
      v.srcObject = null;
    }
  }, []);

  /** 카메라를 완전히 끕니다 (미디어 스트림 정리). */
  const stop = useCallback(() => {
    reqId.current++;
    releaseStream();
    setStatus('idle');
  }, [releaseStream, setStatus]);

  const start = useCallback(
    async (f: Facing) => {
      const id = ++reqId.current;
      releaseStream();
      facingRef.current = f;
      setFacing(f);

      if (!window.isSecureContext) {
        setStatus('insecure');
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatus('unsupported');
        return;
      }
      setStatus('starting');

      // 가장 좋은 조건부터 시도하고, 안 되면 점점 단순하게
      const attempts: MediaStreamConstraints[] = [
        {
          video: { facingMode: { ideal: f }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        },
        { video: { facingMode: f }, audio: false },
        { video: true, audio: false },
      ];

      let stream: MediaStream | null = null;
      let lastErr: unknown = null;
      for (const c of attempts) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(c);
          break;
        } catch (e) {
          lastErr = e;
          const name = (e as DOMException)?.name;
          if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'NotFoundError') break;
        }
      }

      // 대기하는 사이 다른 요청/종료가 있었다면 이 스트림은 버립니다.
      if (id !== reqId.current) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (!stream) {
        const name = (lastErr as DOMException)?.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') setStatus('denied');
        else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') setStatus('nodevice');
        else setStatus('error');
        return;
      }

      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.muted = true;
        v.playsInline = true;
        v.srcObject = stream;
        try {
          await v.play();
        } catch {
          /* 자동재생이 막혀도 autoPlay 속성이 처리해요 */
        }
      }
      if (id !== reqId.current) return;
      setStatus('ready');

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        setCanSwitch(devices.filter((d) => d.kind === 'videoinput').length > 1);
      } catch {
        setCanSwitch(false);
      }
    },
    [releaseStream, setStatus],
  );

  const flip = useCallback(() => {
    void start(facingRef.current === 'user' ? 'environment' : 'user');
  }, [start]);

  /** 현재 프레임을 4:5 비율로 잘라 JPEG Blob으로 반환 (전면 카메라는 미리보기와 동일하게 좌우반전) */
  const capture = useCallback((): Promise<Blob> => {
    const v = videoRef.current;
    if (!v || !v.videoWidth || !v.videoHeight) return Promise.reject(new Error('camera not ready'));

    const vw = v.videoWidth;
    const vh = v.videoHeight;
    let sw = vw;
    let sh = vw * CAPTURE_RATIO;
    if (sh > vh) {
      sh = vh;
      sw = vh / CAPTURE_RATIO;
    }
    const sx = (vw - sw) / 2;
    const sy = (vh - sh) / 2;

    const outW = Math.min(Math.round(sw), MAX_CAPTURE_WIDTH);
    const outH = Math.round(outW * CAPTURE_RATIO);
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.reject(new Error('no 2d context'));
    ctx.imageSmoothingQuality = 'high';
    if (facingRef.current === 'user') {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, sx, sy, sw, sh, 0, 0, outW, outH);

    return new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', 0.92),
    );
  }, []);

  // 페이지를 떠나거나 컴포넌트가 사라질 때 반드시 스트림을 끕니다.
  useEffect(() => {
    const onHide = () => {
      reqId.current++;
      releaseStream();
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (statusRef.current !== 'ready') return;
      const t = streamRef.current?.getVideoTracks()[0];
      if (!t || t.readyState === 'ended') void start(facingRef.current);
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisible);
      reqId.current++;
      releaseStream();
    };
  }, [releaseStream, start]);

  return { videoRef, status, facing, canSwitch, start, stop, flip, capture };
}
