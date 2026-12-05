/**
 * Hero picture for the non-US founder package: a wireframe globe, a route arcing to the
 * chosen US state, and the three documents the customer ends up with, stacked in depth.
 * Decorative only (the page states the same facts in text), so it is hidden from screen readers.
 */
export function FounderPackageVisual({ stateCode }: { stateCode: string }) {
  const cards = [
    { k: "LLC", title: "Articles of organization", status: "Filed with the state" },
    { k: "RA", title: "Registered agent", status: "Our address on the record" },
    { k: "EIN", title: "EIN from the IRS", status: "No SSN or ITIN needed" },
  ];
  return (
    <div aria-hidden className="relative isolate overflow-hidden rounded-[28px] bg-ink p-6 text-ink-fg shadow-[var(--shadow-lift)] sm:p-8">
      <svg viewBox="0 0 320 220" className="absolute inset-0 -z-10 h-full w-full opacity-90" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="fp-glow" cx="28%" cy="38%" r="60%">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--ink)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="220" fill="url(#fp-glow)" />
        <g fill="none" stroke="var(--ink-muted)" strokeOpacity="0.35" strokeWidth="0.6">
          <circle cx="88" cy="92" r="62" />
          <ellipse cx="88" cy="92" rx="26" ry="62" />
          <ellipse cx="88" cy="92" rx="48" ry="62" />
          <ellipse cx="88" cy="92" rx="62" ry="20" />
          <ellipse cx="88" cy="92" rx="62" ry="42" />
        </g>
        <path d="M 112 60 C 170 -6, 250 16, 262 70" fill="none" stroke="var(--highlight)" strokeWidth="1.4" strokeDasharray="3 4" className="fp-route" />
        <circle cx="262" cy="70" r="4.5" fill="var(--highlight)" />
        <circle cx="262" cy="70" r="10" fill="none" stroke="var(--highlight)" strokeOpacity="0.5" className="fp-ping" />
        <text x="262" y="92" textAnchor="middle" fill="var(--ink-fg)" fontSize="10" fontWeight="700" letterSpacing="1.5">{stateCode}</text>
      </svg>
      <div className="relative mt-24 grid gap-3 [perspective:900px] sm:mt-28">
        {cards.map((c, i) => (
          <div
            key={c.k}
            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3 backdrop-blur-sm [transform:rotateX(14deg)_rotateY(-16deg)] motion-safe:transition-transform"
            style={{ marginLeft: `${i * 18}px` }}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-highlight text-[11px] font-bold tracking-wide text-highlight-fg">{c.k}</span>
            <span className="grid">
              <span className="text-[15px] font-semibold leading-tight">{c.title}</span>
              <span className="text-[13px] text-ink-muted">{c.status}</span>
            </span>
          </div>
        ))}
      </div>
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .fp-route { animation: fp-dash 2.4s linear infinite; }
          .fp-ping { animation: fp-ping 2.4s ease-out infinite; transform-origin: 262px 70px; }
        }
        @keyframes fp-dash { to { stroke-dashoffset: -14; } }
        @keyframes fp-ping { 0% { transform: scale(0.6); opacity: 0.9 } 100% { transform: scale(1.8); opacity: 0 } }
      `}</style>
    </div>
  );
}
