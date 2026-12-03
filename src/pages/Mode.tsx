import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabaseConfigured } from '../lib/supabase';

type Type = 'solo' | 'duo';

export default function Mode() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [type, setType] = useState<Type>(params.get('type') === 'duo' ? 'duo' : 'solo');
  const duoUnavailable = type === 'duo' && !supabaseConfigured;

  const go = () => nav(type === 'solo' ? '/camera/solo' : '/camera/host');

  const card = (value: Type, title: string, tag: string, body: string, extra?: ReactNode) => (
    <button
      type="button"
      role="radio"
      aria-checked={type === value}
      onClick={() => setType(value)}
      className={`card w-full p-5 text-left transition ${
        type === value ? 'border-ink bg-white shadow-[0_10px_30px_rgba(80,60,30,0.12)]' : 'hover:bg-white'
      }`}
    >
      <div className="flex items-center justify-between">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">{tag}</p>
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
            type === value ? 'border-ink bg-ink' : 'border-sand'
          }`}
        >
          {type === value && <span className="h-2 w-2 rounded-full bg-ivory" />}
        </span>
      </div>
      <p className="mt-2 font-serif text-xl">{title}</p>
      <p className="mt-1 text-sm leading-relaxed text-mocha">{body}</p>
      {extra}
    </button>
  );

  return (
    <Layout size="sm">
      <div className="animate-rise pt-4">
        <p className="eyebrow text-center">Step 1</p>
        <h1 className="mt-2 text-center font-serif text-3xl">어떻게 기록할까요?</h1>

        <div className="mt-6 space-y-3" role="radiogroup" aria-label="촬영 방식">
          {card('solo', '혼자 촬영하기', 'Solo', '네 장을 찍고 필터와 프레임을 고르면 끝. 바로 저장할 수 있어요.')}
          {card(
            'duo',
            '친구와 함께 촬영하기',
            'Together',
            '서로 다른 곳에 있어도 괜찮아요. 내가 4장을 찍고 링크를 보내면, 친구가 4장을 찍어 8컷이 한 장으로 합쳐져요.',
            <ol className="mt-3 space-y-1 text-xs text-mocha">
              <li>① 내 사진 4장 촬영</li>
              <li>② 초대 링크를 카카오톡 등으로 전달</li>
              <li>③ 친구가 촬영하면 결과 완성</li>
            </ol>,
          )}
        </div>

        {type === 'duo' && (
          <p className="mt-4 rounded-2xl bg-cream/80 px-4 py-3 text-xs leading-relaxed text-mocha">
            함께 촬영한 사진은 두 사람이 만날 수 있도록 서버에 임시 저장돼요. 링크를 아는 사람만 볼 수 있고, 대기 중인
            세션은 24시간, 완성된 사진은 7일 뒤 자동 삭제돼요. 원하면 언제든 직접 삭제할 수 있어요.
          </p>
        )}
        {duoUnavailable && (
          <p role="alert" className="mt-3 text-center text-xs text-accent">
            서버 설정(Supabase)이 아직 없어서 이 방식은 사용할 수 없어요. README의 설정 방법을 따라 주세요.
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2">
          <button className="btn btn-primary" onClick={go} disabled={duoUnavailable}>
            촬영 시작하기
          </button>
          <Link to="/" className="btn btn-ghost">
            돌아가기
          </Link>
        </div>
        <p className="mt-4 text-center text-xs text-mocha/70">촬영을 시작하면 브라우저가 카메라 사용 권한을 물어봐요.</p>
      </div>
    </Layout>
  );
}
