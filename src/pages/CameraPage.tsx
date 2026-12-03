import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CameraBooth from '../components/CameraBooth';
import ConfigNotice from '../components/ConfigNotice';
import Layout from '../components/Layout';
import { useBooth } from '../lib/booth';
import { createDuoSession } from '../lib/sessions';
import { supabaseConfigured } from '../lib/supabase';
import { todayStr } from '../lib/utils';

/** role=solo: 촬영 → 필터 선택 / role=host: 촬영 → 업로드 → 친구 초대 대기 */
export default function CameraPage({ role }: { role: 'solo' | 'host' }) {
  const nav = useNavigate();
  const { setPhotos } = useBooth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (role === 'host' && !supabaseConfigured) {
    return (
      <Layout>
        <ConfigNotice />
      </Layout>
    );
  }

  const onDone = async (blobs: Blob[]) => {
    setErr(null);
    if (role === 'solo') {
      setPhotos(blobs);
      nav('/filter');
      return;
    }
    setBusy(true);
    try {
      const { id } = await createDuoSession(blobs, todayStr());
      nav(`/wait/${id}`, { replace: true });
    } catch {
      setErr('업로드에 실패했어요. 네트워크를 확인하고 다시 시도해 주세요.');
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="animate-rise pt-2">
        <p className="eyebrow text-center">{role === 'solo' ? 'Solo' : 'Together · 첫 번째 기록'}</p>
        <h1 className="mb-4 mt-2 text-center font-serif text-2xl">
          {role === 'solo' ? '네 컷을 담아 볼까요?' : '내 사진 4장을 먼저 찍어요'}
        </h1>
        <CameraBooth
          onDone={onDone}
          busy={busy}
          busyLabel="사진을 올리는 중…"
          errorMessage={err}
          doneLabel={role === 'solo' ? '다음 · 필터 고르기' : '초대 링크 만들기'}
        />
      </div>
    </Layout>
  );
}
