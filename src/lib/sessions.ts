import { BUCKET, supabase } from './supabase';
import type { Adjust, EditSettings, FilterKind, FrameKind, Layout } from './types';
import { isUuid, setHostToken } from './utils';

export interface BoothSession {
  id: string;
  mode: 'solo' | 'duo';
  status: 'waiting' | 'complete';
  host_date: string;
  guest_date: string | null;
  host_photos: string[];
  guest_photos: string[];
  final_path: string | null;
  caption: string;
  filter: FilterKind;
  layout: Layout;
  frame: FrameKind;
  /** 필터 세부 조절 (서버에서 온 값은 normalizeAdjust 로 정리해서 사용) */
  adjust?: Partial<Adjust> | null;
  gap: number;
  margin: number;
  created_at: string;
  expires_at: string;
}

export interface SessionView extends BoothSession {
  host_urls: string[];
  guest_urls: string[];
  final_url: string | null;
}

function client() {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  return supabase;
}

function publicUrl(path: string): string {
  return client().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

const rand = () => crypto.randomUUID().slice(0, 8);

async function uploadJpeg(path: string, blob: Blob) {
  const { error } = await client()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false });
  if (error) throw error;
}

/** 만료되었거나 없는 세션이면 null */
export async function fetchSession(id: string): Promise<SessionView | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await client().rpc('get_session', { p_id: id });
  if (error) throw error;
  if (!data) return null;
  const s = data as BoothSession;
  return {
    ...s,
    host_photos: s.host_photos ?? [],
    guest_photos: s.guest_photos ?? [],
    host_urls: (s.host_photos ?? []).map(publicUrl),
    guest_urls: (s.guest_photos ?? []).map(publicUrl),
    final_url: s.final_path ? publicUrl(s.final_path) : null,
  };
}

/** A: 사진 4장 업로드 → 세션 생성. host 토큰은 이 브라우저에만 저장됩니다. */
export async function createDuoSession(photos: Blob[], date: string): Promise<{ id: string }> {
  const id = crypto.randomUUID();
  const paths = photos.map((_, i) => `${id}/host-${i}-${rand()}.jpg`);
  await Promise.all(photos.map((b, i) => uploadJpeg(paths[i], b)));
  const { data, error } = await client().rpc('create_duo_session', {
    p_id: id,
    p_host_photos: paths,
    p_host_date: date,
  });
  if (error) throw error;
  setHostToken(id, data as string);
  return { id };
}

/** B: 사진 4장 업로드 → 세션 완료 처리 */
export async function submitGuest(id: string, photos: Blob[], date: string): Promise<void> {
  const paths = photos.map((_, i) => `${id}/guest-${i}-${rand()}.jpg`);
  await Promise.all(photos.map((b, i) => uploadJpeg(paths[i], b)));
  const { data, error } = await client().rpc('submit_guest_photos', {
    p_id: id,
    p_guest_photos: paths,
    p_guest_date: date,
  });
  if (error) throw error;
  if (!data) throw new Error('SESSION_UNAVAILABLE');
}

/** 혼자 촬영한 완성본을 공유 링크로 만들기 */
export async function createSoloShare(
  finalJpeg: Blob,
  date: string,
  caption: string,
): Promise<{ id: string }> {
  const id = crypto.randomUUID();
  const path = `${id}/final-${rand()}.jpg`;
  await uploadJpeg(path, finalJpeg);
  const { data, error } = await client().rpc('create_solo_share', {
    p_id: id,
    p_final_path: path,
    p_date: date,
    p_caption: caption,
  });
  if (error) throw error;
  setHostToken(id, data as string);
  return { id };
}

/** 호스트만 공유 기본 설정(필터·레이아웃·간격·문구)을 저장할 수 있어요. */
export async function saveSettings(id: string, token: string, s: EditSettings): Promise<boolean> {
  const { data, error } = await client().rpc('update_session_settings', {
    p_id: id,
    p_token: token,
    p_caption: s.caption,
    p_filter: s.filter,
    p_layout: s.layout,
    p_frame: s.frame,
    p_adjust: s.adjust,
    p_gap: Math.round(s.gap),
    p_margin: Math.round(s.margin),
  });
  if (error) throw error;
  return Boolean(data);
}

/** 호스트 토큰을 검증한 뒤 서버(Vercel Function)에서 사진 파일과 세션을 삭제합니다. */
export async function deleteSession(id: string, token: string): Promise<void> {
  const res = await fetch('/api/delete-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, token }),
  });
  if (!res.ok) throw new Error(`delete failed: ${res.status}`);
}
