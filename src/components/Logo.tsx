export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 1 Q12 12 23 12 Q12 12 12 23 Q12 12 1 12 Q12 12 12 1Z"
          fill="#96621f"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="font-serif text-[19px] font-bold tracking-tight text-ink">오늘의 기록</span>
        <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.3em] text-mocha/80">
          Today’s Moment
        </span>
      </span>
    </span>
  );
}
