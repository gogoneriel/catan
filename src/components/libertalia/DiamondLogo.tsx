export function DiamondLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden>
      <path d="M16 2L4 16l12 14 12-14L16 2zm0 4.5L24.5 16 16 25.5 7.5 16 16 6.5z" />
    </svg>
  );
}
