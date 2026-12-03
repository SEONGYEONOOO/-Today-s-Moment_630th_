export function todayStr(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 2026-12-02 → 2026.12.02 */
export function fmtDate(s: string): string {
  return s.replace(/-/g, '.');
}

export function isUuid(s: string | undefined | null): s is string {
  return !!s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallthrough */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** 카카오톡·인스타그램 등 인앱 브라우저는 카메라가 제한되는 경우가 있어요. */
export function isInAppBrowser(): boolean {
  return /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\//i.test(navigator.userAgent);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function canvasToBlob(c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality),
  );
}

/* ── 호스트 토큰: 세션을 만든 기기(브라우저)에만 저장되는 관리용 비밀 값 ── */
const hostKey = (id: string) => `tm:host:${id}`;

export function getHostToken(id: string): string | null {
  try {
    return localStorage.getItem(hostKey(id));
  } catch {
    return null;
  }
}

export function setHostToken(id: string, token: string) {
  try {
    localStorage.setItem(hostKey(id), token);
  } catch {
    /* 사생활 보호 모드 등에서는 저장이 안 될 수 있어요 */
  }
}

export function clearHostToken(id: string) {
  try {
    localStorage.removeItem(hostKey(id));
  } catch {
    /* noop */
  }
}
