import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Logo from './Logo';
import { COPYRIGHT_HOLDER } from '../lib/site';

const widths = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-5xl' } as const;

export default function Layout({
  children,
  size = 'sm',
}: {
  children: ReactNode;
  size?: keyof typeof widths;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="px-5 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link to="/" aria-label="오늘의 기록 홈으로">
            <Logo />
          </Link>
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 px-5 pb-10 ${widths[size]}`}>{children}</main>
      <footer className="mt-4 border-t border-brass/30 bg-woodDark px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 text-ivory/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <p className="font-mono text-[11px] tracking-[0.3em] text-brass">✦ TODAY’S MOMENT ✦</p>
          <p className="font-mono text-xs tracking-wider text-ivory">{COPYRIGHT_HOLDER}</p>
        </div>
      </footer>
    </div>
  );
}
