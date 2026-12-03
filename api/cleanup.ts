import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminClient, BUCKET, purgeSessions } from './_supabase';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 업로드는 됐지만 세션 생성(RPC)이 실패해 주인 없는 파일이 된 경우를 위한 유예 시간 */
const ORPHAN_GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * 세션 행이 없는데 Storage 에만 남은 폴더(업로드 후 네트워크 실패 등)를 지웁니다.
 * 한 번에 최대 1000개 폴더까지 확인하고, 크론이 매일 돌면서 정리해요.
 */
async function purgeOrphans(): Promise<number> {
  const db = adminClient();
  const PAGE = 100;
  const MAX_PAGES = 10; // 한 번 실행에 최대 1000개 폴더까지 확인
  let removed = 0;

  for (let page = 0; page < MAX_PAGES; page++) {
    const { data: folders, error } = await db.storage
      .from(BUCKET)
      .list('', { limit: PAGE, offset: page * PAGE, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw error;
    if (!folders || folders.length === 0) break;

    const ids = folders.map((f) => f.name).filter((n) => UUID.test(n));
    if (ids.length > 0) {
      const { data: rows, error: selErr } = await db.from('sessions').select('id').in('id', ids);
      if (selErr) throw selErr;
      const alive = new Set((rows ?? []).map((r) => r.id as string));

      for (const id of ids) {
        if (alive.has(id)) continue;
        const { data: files, error: listErr } = await db.storage.from(BUCKET).list(id, { limit: 100 });
        if (listErr) throw listErr;
        if (!files || files.length === 0) continue;

        // 가장 최근 파일이 유예 시간보다 오래된 폴더만 삭제 (방금 업로드 중인 파일은 건드리지 않음)
        const newest = Math.max(...files.map((f) => new Date(f.created_at ?? 0).getTime()));
        if (Date.now() - newest < ORPHAN_GRACE_MS) continue;

        const { error: rmErr } = await db.storage.from(BUCKET).remove(files.map((f) => `${id}/${f.name}`));
        if (rmErr) throw rmErr;
        removed += files.length;
      }
    }
    if (folders.length < PAGE) break;
  }
  return removed;
}

/**
 * 만료된 세션과 사진 파일을 삭제합니다.
 * vercel.json 의 crons 가 매일 호출하며, Vercel 이 CRON_SECRET 환경변수를
 * `Authorization: Bearer <값>` 헤더로 자동 첨부합니다.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const { data, error } = await adminClient()
      .from('sessions')
      .select('id, host_photos, guest_photos, final_path')
      .lt('expires_at', new Date().toISOString())
      .limit(200);
    if (error) throw error;

    await purgeSessions(data ?? []);

    // 고아 파일 정리는 실패해도 만료 세션 정리 결과에는 영향을 주지 않도록 분리
    let orphanFiles = 0;
    try {
      orphanFiles = await purgeOrphans();
    } catch (e) {
      console.error('orphan cleanup failed', e);
    }

    return res.status(200).json({ ok: true, deleted: data?.length ?? 0, orphanFiles });
  } catch (e) {
    console.error('cleanup failed', e);
    return res.status(500).json({ error: 'Server error' });
  }
}
