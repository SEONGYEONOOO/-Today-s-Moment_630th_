import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminClient, purgeSessions } from './_supabase';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 호스트 토큰이 맞을 때만 세션과 사진 파일을 즉시 삭제합니다. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { id, token } = (req.body ?? {}) as { id?: string; token?: string };
  if (!id || !token || !UUID.test(id) || !UUID.test(token)) {
    return res.status(400).json({ error: 'Invalid request' });
  }

  try {
    const { data, error } = await adminClient()
      .from('sessions')
      .select('id, host_photos, guest_photos, final_path')
      .eq('id', id)
      .eq('host_token', token)
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(403).json({ error: 'Forbidden' });

    await purgeSessions([data]);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('delete-session failed', e);
    return res.status(500).json({ error: 'Server error' });
  }
}
