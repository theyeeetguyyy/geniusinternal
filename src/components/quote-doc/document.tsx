import "./fonts.css";
import "./quote-doc.css";

import type { PageId, QuoteData } from "@/lib/quote/defaults";
import { computeQuote, makeTokens, type SubsidyRules } from "@/lib/quote/compute";
import type { Design, DocContext, PageProps } from "./parts";
import { About, Components, Cover, System } from "./pages-1";
import { Journey, Price, Savings } from "./pages-2";
import { Accept, Bom, Compare, Drawings, Site, Warranty } from "./pages-3";
import { Gallery, Structure, Thanks } from "./pages-4";

const PAGES: Record<PageId, (p: PageProps) => React.ReactNode> = {
  cover: Cover,
  about: About,
  system: System,
  structure: Structure,
  components: Components,
  price: Price,
  savings: Savings,
  journey: Journey,
  warranty: Warranty,
  accept: Accept,
  thanks: Thanks,
  gallery: Gallery,
  site: Site,
  drawings: Drawings,
  bom: Bom,
  compare: Compare,
};

/** The whole proposal: same output on screen, at the customer link and in the PDF. */
export function QuoteDocument({
  data,
  ctx,
  rules,
  className,
  designOverride,
}: {
  data: QuoteData;
  ctx: DocContext;
  rules?: SubsidyRules;
  className?: string;
  /** Force one design for every page (design picker previews). */
  designOverride?: Design;
}) {
  const { q, c } = computeQuote(data, rules);
  const t = makeTokens(q, c);
  const pages = q.pages.filter((p) => p.on && p.id in PAGES);
  return (
    <div className={`qd qd-stack ${className ?? ""}`}>
      {pages.map((pg, i) => {
        const P = PAGES[pg.id];
        const design = designOverride ?? pg.design ?? q.meta.design ?? "bold";
        return <P key={pg.id} q={q} c={c} t={t} ctx={ctx} design={design} n={i + 1} total={pages.length} />;
      })}
    </div>
  );
}
