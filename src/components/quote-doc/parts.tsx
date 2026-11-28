/* eslint-disable @next/next/no-img-element -- print documents need plain <img> */
import type { QuoteData } from "@/lib/quote/defaults";
import { accentParts, fillTokens, type BankInfo, type Calc, type CompanyInfo, type Tokens } from "@/lib/quote/compute";

export type Design = "bold" | "clean" | "royal";
export const DESIGNS: { id: Design; label: string; note: string }[] = [
  { id: "bold", label: "Bold", note: "Deep navy and sun gold, image-led" },
  { id: "clean", label: "Clean", note: "White editorial, gold accents" },
  { id: "royal", label: "Royal", note: "Bright brand blue, white cards" },
];

export type RenderShot = { src: string; pins?: Record<string, { x: number; y: number }> };
export type Renders = { roof?: RenderShot; building?: RenderShot };

export type DocContext = {
  company: CompanyInfo;
  bank: BankInfo;
  number: string;
  issueDate: string; // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD
  renders?: Renders;
  /** Draft watermark tag on the cover */
  draft?: boolean;
};

export type PageProps = {
  q: QuoteData;
  c: Calc;
  t: Tokens;
  ctx: DocContext;
  design: Design;
  n: number;
  total: number;
};

export const PHOTO = (file: string) => (file.startsWith("http") || file.startsWith("/") || file.startsWith("data:") ? file : `/quote/photos/${file}`);

const LOGO_FILES: Record<string, string> = {
  adani: "/quote/logos/color-adani-solar.png",
  havells: "/quote/logos/color-havells.png",
  polycab: "/quote/logos/color-polycab.png",
  "rr kabel": "/quote/logos/color-rr-kabel.png",
  rr: "/quote/logos/color-rr-kabel.png",
  vikram: "/quote/logos/color-vikram-solar.png",
  waaree: "/quote/logos/color-waaree.png",
  growatt: "/quote/logos/color-growatt.png",
  sofar: "/quote/logos/color-sofar.png",
  sungrow: "/quote/logos/color-sungrow.png",
};

/** Brand logo for a make like "Adani Solar" or "Havells (Enviro)". */
export function logoFor(make: string | undefined | null): string | null {
  const m = (make ?? "").toLowerCase();
  for (const [k, v] of Object.entries(LOGO_FILES)) if (m.includes(k)) return v;
  return null;
}

/** Fill tokens and turn *words* into the accent style. */
export function Rich({ s, t }: { s: string | undefined; t: Tokens }) {
  return (
    <>
      {accentParts(fillTokens(s, t)).map((p, i) => (p.accent ? <em key={i}>{p.text}</em> : <span key={i}>{p.text}</span>))}
    </>
  );
}

export const fmtDocDate = (iso: string) => {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00+05:30`);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
};

export function Page({
  id,
  design,
  children,
  className,
  chrome = true,
  n,
  total,
  title,
  q,
  ctx,
  head,
  t,
}: {
  id: string;
  design: Design;
  children: React.ReactNode;
  className?: string;
  chrome?: boolean;
  n: number;
  total: number;
  /** Short name in the footer. */
  title?: string;
  q: QuoteData;
  ctx: DocContext;
  /** The title band at the top of the page. */
  head?: { eyebrow: string; title: string; lead?: string };
  t?: Tokens;
}) {
  const client = [q.client.salutation, q.client.name].filter(Boolean).join(" ");
  return (
    <section className={`qd-page ${className ?? ""}`} data-design={design} data-page={id}>
      {chrome && head ? (
        <header className="qd-band">
          <SunMotif size={72} opacity={design === "clean" ? 0.55 : 0.4} style={{ position: "absolute", right: "-26mm", top: "12mm" }} />
          <div className="top">
            <img data-edit="settings:company" src={design === "clean" ? "/brand/logo-dark.png" : "/brand/logo-white.png"} alt="Genius Solar" />
            <span className="ref" data-edit="customer:client.name">
              {ctx.number}
              {client ? ` · ${client}` : ""}
            </span>
          </div>
          <div className="eyebrow">{head.eyebrow}</div>
          <h2 className="h1" data-edit={`wording:copy.${id}.title`}>
            <Rich s={head.title} t={t ?? {}} />
          </h2>
          {head.lead ? (
            <p className="lead" data-edit={`wording:copy.${id}.lead`}>
              <Rich s={head.lead} t={t ?? {}} />
            </p>
          ) : null}
        </header>
      ) : null}
      {children}
      {chrome ? (
        <footer className="qd-foot" data-edit="settings:company">
          <span>
            <span className="num">{String(n).padStart(2, "0")}</span> / {String(total).padStart(2, "0")} · {title}
          </span>
          <span>
            {ctx.company.web} · {ctx.company.phones?.[0]}
          </span>
        </footer>
      ) : null}
    </section>
  );
}

/** Rupees for the document; nothing (not ₹0) when a price is missing. */
export const money = (v: number, fmt: (n: number) => string) => (v > 0 ? fmt(v) : "—");

/** Engine SVG strings (charts, drawings). */
export function Svg({ html, style, className }: { html: string; style?: React.CSSProperties; className?: string }) {
  return <div className={className} style={style} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="7.2" fill="currentColor" opacity="0.14" />
      <path d="M4.8 8.3l2.1 2.1 4.3-4.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Concentric rings + rays: the brand's sun, drawn in code. */
export function SunMotif({ size = 120, color = "var(--gold)", opacity = 1, style }: { size?: number; color?: string; opacity?: number; style?: React.CSSProperties }) {
  const rays = Array.from({ length: 48 }, (_, i) => i * 7.5);
  return (
    <svg viewBox="0 0 200 200" width={`${size}mm`} height={`${size}mm`} style={{ opacity, ...style }} aria-hidden>
      <defs>
        <radialGradient id="qd-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffe08a" />
          <stop offset="38%" stopColor="#ffc233" />
          <stop offset="62%" stopColor="#f5a300" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#f5a300" stopOpacity="0" />
        </radialGradient>
      </defs>
      {rays.map((d) => (
        <line
          key={d}
          x1={100 + 34 * Math.cos((d * Math.PI) / 180)}
          y1={100 + 34 * Math.sin((d * Math.PI) / 180)}
          x2={100 + 98 * Math.cos((d * Math.PI) / 180)}
          y2={100 + 98 * Math.sin((d * Math.PI) / 180)}
          stroke={color}
          strokeOpacity={0.22}
          strokeWidth={0.7}
        />
      ))}
      {[46, 62, 80].map((r) => (
        <circle key={r} cx="100" cy="100" r={r} fill="none" stroke={color} strokeOpacity={0.3} strokeWidth={0.6} />
      ))}
      <circle cx="100" cy="100" r="44" fill="url(#qd-sun)" />
    </svg>
  );
}

/** Solar panel grid icon drawn as SVG (used in place of photos where needed). */
export function PanelArt({ cols = 6, rows = 2, style }: { cols?: number; rows?: number; style?: React.CSSProperties }) {
  const w = cols * 22 + 8;
  const h = rows * 38 + 8;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={style} aria-hidden>
      {Array.from({ length: rows }).flatMap((_, r) =>
        Array.from({ length: cols }).map((__, c) => (
          <g key={`${r}-${c}`} transform={`translate(${4 + c * 22} ${4 + r * 38})`}>
            <rect width="20" height="36" rx="1.5" fill="#16294a" stroke="#c9d3e2" strokeWidth="0.8" />
            {[1, 2].map((i) => (
              <line key={i} x1={(20 / 3) * i} y1="0" x2={(20 / 3) * i} y2="36" stroke="#2b4677" strokeWidth="0.5" />
            ))}
            {[1, 2, 3, 4, 5].map((i) => (
              <line key={i} x1="0" y1={6 * i} x2="20" y2={6 * i} stroke="#2b4677" strokeWidth="0.5" />
            ))}
          </g>
        )),
      )}
    </svg>
  );
}

export type { BankInfo, Calc, CompanyInfo, QuoteData, Tokens };
