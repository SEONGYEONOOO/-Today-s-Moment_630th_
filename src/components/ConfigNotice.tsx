import { Link } from 'react-router-dom';

/** Supabase 환경변수가 없을 때 보여주는 안내 (친구와 함께 촬영 기능에 필요) */
export default function ConfigNotice() {
  return (
    <div className="card mt-8 p-6 text-center">
      <p className="font-serif text-xl">서버 설정이 아직 필요해요</p>
      <p className="mt-3 text-sm leading-relaxed text-mocha">
        ‘친구와 함께 촬영’과 ‘공유 링크’는 Supabase 데이터베이스를 사용해요.
        <br />
        <code className="rounded bg-cream px-1.5 py-0.5 text-xs">.env</code> 파일에{' '}
        <code className="rounded bg-cream px-1.5 py-0.5 text-xs">VITE_SUPABASE_URL</code>,{' '}
        <code className="rounded bg-cream px-1.5 py-0.5 text-xs">VITE_SUPABASE_ANON_KEY</code>를 설정한 뒤
        개발 서버를 다시 시작해 주세요. (README 참고)
      </p>
      <Link to="/" className="btn btn-outline mt-5">
        홈으로
      </Link>
    </div>
  );
}
