import Image from "next/image";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[oklch(0.2_0.055_263)] text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <SunRays />
        <div className="relative flex items-center gap-3">
          <Image src="/brand/logo-white.png" alt="Genius Solar" width={220} height={64} priority className="h-11 w-auto" />
        </div>
        <div className="relative max-w-md">
          <p className="eyebrow !text-[oklch(0.8_0.155_75)]">Genius OS</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-[-0.035em]">
            Every lead, call, quote and rooftop. <span className="text-[oklch(0.82_0.15_78)]">One place.</span>
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/70">
            The internal workspace of Genius Solar Services, Indore. Sign in with your email or employee ID.
          </p>
        </div>
        <p className="relative text-xs text-white/45">Let the Sun pay your Bills!</p>
      </aside>
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Image src="/brand/logo-dark.png" alt="Genius Solar" width={200} height={58} priority className="h-10 w-auto" />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

function SunRays() {
  const rays = Array.from({ length: 36 }, (_, i) => i * 10);
  return (
    <svg aria-hidden viewBox="0 0 800 800" className="pointer-events-none absolute -right-40 -bottom-48 h-[760px] w-[760px] opacity-90">
      <defs>
        <radialGradient id="sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="oklch(0.92 0.12 88)" />
          <stop offset="38%" stopColor="oklch(0.84 0.16 78)" />
          <stop offset="64%" stopColor="oklch(0.78 0.16 70 / 0.5)" />
          <stop offset="100%" stopColor="oklch(0.78 0.16 70 / 0)" />
        </radialGradient>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="oklch(0.8 0.16 72 / 0.35)" />
          <stop offset="100%" stopColor="oklch(0.8 0.16 72 / 0)" />
        </radialGradient>
      </defs>
      <circle cx="400" cy="400" r="400" fill="url(#glow)" />
      {rays.map((deg) => (
        <line
          key={deg}
          x1="400"
          y1="400"
          x2={400 + 380 * Math.cos((deg * Math.PI) / 180)}
          y2={400 + 380 * Math.sin((deg * Math.PI) / 180)}
          stroke="oklch(0.8 0.16 72 / 0.16)"
          strokeWidth="2"
        />
      ))}
      {[150, 210, 270].map((r) => (
        <circle key={r} cx="400" cy="400" r={r} fill="none" stroke="oklch(0.8 0.16 72 / 0.14)" strokeWidth="1.5" />
      ))}
      <circle cx="400" cy="400" r="150" fill="url(#sun)" />
    </svg>
  );
}
