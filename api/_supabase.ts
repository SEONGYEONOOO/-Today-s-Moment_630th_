import { createClient } from '@supabase/supabase-js';

export function adminClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const BUCKET = 'photos';

interface Row {
  id: string;
  host_photos: string[] | null;
  guest_photos: string[] | null;
  final_path: string | null;
}

/** 세션에 연결된 Storage 파일을 모두 지우고 세션 행을 삭제합니다. */
export async function purgeSessions(rows: Row[]) {
  if (rows.length === 0) return;
  const db = adminClient();

  const paths = rows.flatMap((r) => [...(r.host_photos ?? []), ...(r.guest_photos ?? []), ...(r.final_path ? [r.final_path] : [])]);
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await db.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    if (error) throw error;
  }

  const { error } = await db.from('sessions').delete().in('id', rows.map((r) => r.id));
  if (error) throw error;
}
