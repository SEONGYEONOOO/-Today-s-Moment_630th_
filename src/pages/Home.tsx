import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import SampleStrip from '../components/SampleStrip';

const STRIP_A = ['/samples/strip-a-1.jpg', '/samples/strip-a-2.jpg', '/samples/strip-a-3.jpg', '/samples/strip-a-4.jpg'];

const features = [
  { no: '01', title: '4컷 촬영', body: '3초 카운트다운과 함께 네 장을 차례로 담아요.' },
  { no: '02', title: '필름 보정', body: 'COLOR와 BLACK & WHITE, 밝기·선명도·질감까지 직접 맞추고 우드·크리스마스 프레임으로 꾸며요.' },
  { no: '03', title: '함께 8컷', body: '멀리 있는 친구와 링크 하나로 한 장의 포토부스를 완성해요.' },
];

export default function Home() {
  return (
    <Layout size="lg">
      <section className="grid items-center gap-10 pt-4 md:grid-cols-2 md:gap-6 md:pt-12">
        <div className="order-2 animate-rise text-center md:order-1 md:text-left">
          <p className="eyebrow">오늘의 기록</p>
          <h1 className="mt-4 font-serif text-[2.6rem] font-bold leading-[1.2] tracking-tight text-ink md:text-[3.6rem]">
            Today’s Moment
          </h1>
          <p className="mt-5 break-keep font-serif text-lg leading-relaxed text-ink md:text-xl">
            평범했던 하루가 특별한 순간으로 남기를
          </p>
          <p className="mx-auto mt-4 max-w-sm break-keep text-base leading-[1.9] text-mocha md:mx-0 md:text-[17px]">
            모든 순간은 지나간 뒤에야 비로소 추억이 된다
            <br />
            그렇게 오늘을 기록하며
          </p>

          <div className="mx-auto mt-8 flex max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center md:justify-start">
            <Link to="/mode?type=solo" className="btn btn-primary">
              혼자 촬영하기
            </Link>
            <Link to="/mode?type=duo" className="btn btn-outline">
              친구와 함께 촬영하기
            </Link>
          </div>
          <p className="mt-4 font-mono text-[11px] tracking-widest text-mocha/60">
            회원가입 없이 · 바로 촬영 · 사진은 내 기기에서 보정돼요
          </p>
        </div>

        <div className="relative order-1 flex justify-center md:order-2">
          <svg className="absolute left-[8%] top-2 h-6 w-6 text-accent/70" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 1 Q12 12 23 12 Q12 12 12 23 Q12 12 1 12 Q12 12 12 1Z" fill="currentColor" />
          </svg>
          <svg className="absolute bottom-10 right-[6%] h-4 w-4 text-sand" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 1 Q12 12 23 12 Q12 12 12 23 Q12 12 1 12 Q12 12 12 1Z" fill="currentColor" />
          </svg>
          <div className="flex items-center justify-center -space-x-5 py-2">
            <SampleStrip
              variant="color"
              frame="wood"
              photos={STRIP_A}
              className="h-[400px] w-auto -rotate-3 drop-shadow-[0_20px_28px_rgba(80,60,30,0.2)] md:h-[540px]"
            />
            <img
              src="/samples/christmas.jpg"
              alt="크리스마스 프레임 네컷 사진 미리보기"
              className="relative z-10 -mt-4 h-[400px] w-auto drop-shadow-[0_20px_28px_rgba(80,40,30,0.3)] md:h-[540px]"
              width={480}
              height={1952}
            />
            <img
              src="/samples/grid-bw.jpg"
              alt="블랙 프레임 흑백 2×2 네컷 사진 미리보기"
              className="translate-y-6 rotate-3 h-[230px] w-auto drop-shadow-[0_20px_28px_rgba(80,60,30,0.2)] md:h-[340px]"
              width={520}
              height={708}
            />
          </div>
        </div>
      </section>

      <section className="mt-14 grid gap-3 md:mt-20 md:grid-cols-3">
        {features.map((f) => (
          <div key={f.no} className="card p-5">
            <p className="font-mono text-xs text-accent">{f.no}</p>
            <p className="mt-2 font-serif text-lg">{f.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-mocha">{f.body}</p>
          </div>
        ))}
      </section>
    </Layout>
  );
}
