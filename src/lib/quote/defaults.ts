/**
 * The starting point for every quote. A saved quote stores only its own
 * values; missing keys are filled from here (and from the chosen template),
 * so older quotes keep working when new fields are added.
 *
 * Copy rules (customer-facing): short sentences, plain words, no em dashes,
 * never name another company. {tokens} are replaced with live figures.
 */

export type PageId =
  | "cover" | "about" | "system" | "structure" | "price" | "savings" | "journey" | "accept"
  | "gallery" | "site" | "drawings" | "bom" | "compare" | "thanks";

/** Pages that are on in a new quote: a tight 8-page proposal. */
export const CORE_PAGES: PageId[] = ["cover", "about", "system", "structure", "price", "savings", "journey", "accept"];
/** Pages a salesperson can switch on. */
export const OPTIONAL_PAGES: PageId[] = ["gallery", "site", "drawings", "bom", "compare", "thanks"];
/** Natural reading order of every page (new quotes start in this order). */
export const PAGE_ORDER: PageId[] = [
  "cover", "about", "gallery", "system", "structure", "site", "drawings", "bom",
  "price", "savings", "journey", "compare", "accept", "thanks",
];

export const PAGE_LABELS: Record<PageId, string> = {
  cover: "Cover",
  about: "Why Genius Solar",
  system: "Your system and components",
  structure: "Structure",
  price: "Price and payment",
  savings: "Savings",
  journey: "Process and warranty",
  accept: "Order and contact",
  gallery: "Our work and awards",
  site: "Site and roof layout",
  drawings: "Engineering drawings",
  bom: "Full bill of materials",
  compare: "How to compare quotes",
  thanks: "Thank-you page",
};

export type BomRow = { item: string; spec: string; make: string; qty: string; warranty?: string; logo?: string; productId?: string | null };
export type PriceItem = { label: string; detail?: string; amount: number };
export type Milestone = { label: string; detail?: string; pct: number };
export type WarrantyRow = { label: string; years: number; by: string; self?: boolean };
export type Step = { title: string; detail: string; days: string; owner: "us" | "you" | "discom" };
/** One EMI option: loan period in years and the finance company's flat interest a year. */
export type FinancePlan = { years: number; rate: number };
/** Template price list: total price (with GST) for a plant size. Sizes in between are worked out. */
export type PriceRow = { kw: number; price: number };

export const DEFAULT_QUOTE = {
  version: 2,
  meta: {
    number: "",
    date: "",
    validDays: 15,
    status: "draft" as "draft" | "final",
    preparedBy: "Dhirendra Bandil",
    preparedRole: "Proprietor",
    preparedPhone: "+91 98267 12299",
    design: "bold" as "bold" | "clean" | "royal",
    installDays: "3 to 4",
  },
  client: {
    salutation: "Mr.",
    name: "",
    shortName: "",
    phone: "",
    email: "",
    address: "",
    city: "Indore",
    consumerNo: "",
    connection: "Single phase, LT domestic",
    sanctionedLoad: "",
    category: "Residential",
    monthlyBill: 0,
  },
  site: {
    building: "G+1 residence",
    floors: 1,
    roof: "RCC flat terrace",
    latitude: 22.7196,
    longitude: 75.8577,
    azimuth: 180,
    tilt: 15,
    clearHeightFt: 8,
    inverterLocation: "Ground floor, wall mounted",
    discom: "MP West Discom (MPPKVVCL)",
    roofWidth: 10,
    roofDepth: 12,
    shading: "Shadow-free from 9 am to 3 pm (confirmed at the site survey).",
  },
  system: {
    type: "On-grid rooftop solar power plant",
    module: {
      productId: null as string | null,
      brand: "Adani Solar",
      model: "600 Wp N-type TOPCon bifacial (DCR)",
      watt: 600,
      count: 6,
      technology: "N-type TOPCon, bifacial, dual glass",
      cells: "144 half-cut N-type cells",
      efficiency: 22.2,
      lengthMm: 2382,
      widthMm: 1134,
      thicknessMm: 30,
      weightKg: 33.4,
      tempCoeff: -0.29,
      bifaciality: 80,
      degradationFirst: 1,
      degradationAnnual: 0.4,
      warrantyProduct: 12,
      warrantyPerformance: 30,
      certifications: "IEC 61215 · IEC 61730 · BIS · ALMM · DCR",
    },
    inverter: {
      productId: null as string | null,
      brand: "Havells",
      model: "Enviro 3.6 kW single-phase on-grid",
      kw: 3.6,
      phase: "Single phase",
      mppt: 2,
      maxEfficiency: 97.6,
      maxDcVoltage: 600,
      protection: "IP65, anti-islanding, DC and AC surge protection",
      monitoring: "Wi-Fi monitoring with mobile app",
      warranty: 10,
    },
    structure: {
      type: "Elevated hot-dip galvanised steel structure",
      columns: "140 × 40 mm GI C-channel",
      rafters: "80 × 40 mm GI C-channel",
      purlins: "41 × 41 × 2 mm GI strut channel",
      steel: "JSW, ISI marked",
      coating: "Hot-dip galvanised",
      foundation: "RCC pedestals with anchor bolts. No drilling into the roof.",
      wind: "Designed for Indore wind loads as per IS 875 (Part 3)",
      warranty: 10,
      designLife: 25,
    },
    layout: { rowsPerTable: 2, maxColumnsPerTable: 7, arrangement: "front-back" as "front-back" | "side-by-side" },
  },
  bom: [
    { item: "Solar panels", spec: "{watt} Wp {moduleTech}", make: "{moduleBrand}", qty: "{count} nos", warranty: "{panelWarranty}" },
    { item: "Grid-tie inverter", spec: "{inverterKw} kW on-grid, {mppt} MPPT, Wi-Fi monitoring, IP65", make: "{inverterBrand}", qty: "1 no", warranty: "{inverterWarranty} years" },
    { item: "Mounting structure", spec: "{structureType}, {clearHeight} ft clear height, RCC pedestals", make: "JSW, ISI marked", qty: "{kwp} kWp", warranty: "{structureWarranty} years" },
    { item: "DC cable", spec: "4 sq mm copper solar cable, UV resistant (EN 50618)", make: "Polycab", qty: "As required", warranty: "", logo: "polycab" },
    { item: "AC cable", spec: "Copper armoured cable, sized for the run", make: "Polycab", qty: "As required", warranty: "", logo: "polycab" },
    { item: "DC and AC distribution boxes", spec: "Fuses, isolator, MCB, Type II surge protection, IP65", make: "Havells", qty: "1 set", warranty: "", logo: "havells" },
    { item: "Earthing and lightning arrester", spec: "Chemical earthing, 3 pits. Spike type lightning arrester", make: "True Power", qty: "1 set", warranty: "" },
    { item: "Net meter", spec: "Bi-directional meter as specified by the DISCOM", make: "DISCOM approved", qty: "1 no", warranty: "" },
    { item: "Installation and commissioning", spec: "Transport, installation, testing, DISCOM liaison and subsidy filing", make: "Genius Solar", qty: "Turnkey", warranty: "5 years workmanship" },
  ] as BomRow[],
  energy: {
    monthlyYield: [127, 127, 148, 139, 142, 113, 88, 85, 109, 131, 126, 124],
    bifacialGain: 0,
    tariff: 8,
    escalation: 3,
    exportRate: 3,
    monthlyConsumption: 0,
    years: 25,
    emissionFactor: 0.71,
  },
  pricing: {
    mode: "inclusive" as "inclusive" | "exclusive",
    /** Used by templates: new quotes take their price from here for their size. */
    priceList: [] as PriceRow[],
    items: [
      { label: "{kwp} kWp rooftop solar power plant, turnkey", detail: "Panels, inverter, structure, cabling, protection, installation and commissioning", amount: 0 },
      { label: "Net metering and DISCOM work", detail: "Application, inspection and paperwork", amount: 0 },
      { label: "PM Surya Ghar subsidy filing", detail: "Portal registration and follow-up till credit", amount: 0 },
      { label: "5 years free service", detail: "Visits, generation check, breakdown support", amount: 0 },
    ] as PriceItem[],
    discount: { label: "", amount: 0 },
    gst: { supplyShare: 70, supplyRate: 5, serviceRate: 18 },
    subsidy: {
      enabled: true,
      auto: true,
      amount: 78000,
      label: "PM Surya Ghar subsidy",
      note: "Credited by the Government of India directly to your bank account after commissioning.",
    },
    included: [
      "{structureLine}",
      "Transport to site",
      "Earthing and lightning arrester",
      "Monitoring app setup",
      "Net-meter paperwork",
      "Subsidy filing",
      "5 years free service",
    ],
  },
  payment: {
    milestones: [
      { label: "Booking", detail: "With the signed order", pct: 20 },
      { label: "Material dispatch", detail: "Before material leaves our store", pct: 70 },
      { label: "Commissioning", detail: "After installation and testing", pct: 10 },
    ] as Milestone[],
    note: "Pay by UPI, NEFT, RTGS or cheque in favour of Genius Solar Services.",
  },
  /**
   * EMI option, worked out like the finance company's calculator: the customer
   * pays downPct of the project cost (price with GST), the rest is the loan.
   * Interest is flat: loan × rate × years, so EMI = loan × (1 + rate × years) ÷ months.
   * Processing fee and stamp duty (plus 18% GST on it) are one-time charges on the loan.
   */
  finance: {
    enabled: false,
    downPct: 10,
    plans: [
      { years: 2, rate: 8.76 },
      { years: 3, rate: 8.86 },
      { years: 5, rate: 9.19 },
    ] as FinancePlan[],
    feePct: 0.75,
    stampPct: 0.25,
    documents: [
      "PAN card",
      "Aadhaar card (address as on the light bill)",
      "Latest light bill",
      "Bank cheque photo",
      "Mobile number linked to Aadhaar",
      "DISCOM feasibility",
      "Your live photo and a geo-tagged site photo",
    ],
    note: "Indicative EMI with flat interest. The finance company approves the loan and confirms the final EMI. We help with the paperwork.",
  },
  documents: [
    "Latest electricity bill",
    "Aadhaar and PAN card",
    "Property tax receipt or ownership proof",
    "Cancelled cheque or passbook front page",
    "Passport size photograph",
  ],
  warranty: [
    { label: "Panel power output", years: 30, by: "{moduleBrand} · at least {powerAtEnd} in the last year" },
    { label: "Panel product", years: 12, by: "{moduleBrand} · manufacturing defects" },
    { label: "Inverter", years: 10, by: "{inverterBrand} · repair or replacement" },
    { label: "Mounting structure", years: 10, by: "Genius Solar · 25 year design life", self: true },
    { label: "Installation work", years: 5, by: "Genius Solar · wiring, joints, leakage", self: true },
    { label: "Free service", years: 5, by: "Genius Solar · visits and support", self: true },
  ] as WarrantyRow[],
  service: {
    items: [
      { t: "Maintenance visits", b: "Regular check of connections, earthing, bolts and the inverter." },
      { t: "Generation check", b: "We watch your generation on the app and call you if it drops." },
      { t: "Cleaning guidance", b: "We show your family the right way to clean the panels." },
      { t: "One number for everything", b: "Call our Vijay Nagar office. Response within 48 hours." },
      { t: "Warranty claims", b: "We file and follow up every claim with the manufacturer." },
    ],
    responseHours: 48,
    exclusions: "Physical damage, changes by others, and natural events like flood, fire or earthquake are not covered.",
  },
  journey: [
    { title: "Booking and site survey", detail: "Our engineer checks the roof, shadow and wiring path.", days: "Within 48 hours", owner: "us" },
    { title: "Registration and approval", detail: "PM Surya Ghar portal and DISCOM feasibility. We file everything.", days: "1 to 2 weeks", owner: "discom" },
    { title: "Material and installation", detail: "Structure, panels, inverter and wiring by our own team.", days: "{installDays} days", owner: "us" },
    { title: "Inspection and net meter", detail: "DISCOM inspects and fits the net meter. We follow up.", days: "2 to 4 weeks", owner: "discom" },
    { title: "Switch on", detail: "Commissioning, app setup and a handover session for your family.", days: "Same day", owner: "us" },
    { title: "Subsidy in your account", detail: "We file the claim. The Government credits it to your bank.", days: "About 30 days", owner: "discom" },
  ] as Step[],
  scope: {
    ours: [
      "Site survey, shadow check and design",
      "All material as per this proposal",
      "Transport, installation, testing and commissioning",
      "PM Surya Ghar registration, DISCOM and net-meter paperwork",
      "Subsidy claim and follow-up till credit",
      "Handover training and 5 years free service",
    ],
    client: [
      "Roof access during installation and service visits",
      "Water and electricity during installation",
      "Safe place to keep material for a few days",
      "Wi-Fi at the inverter location",
      "Load increase or name change, if the DISCOM asks for it",
    ],
    exclusions: ["DISCOM fees (meter testing, load enhancement)", "Civil or waterproofing work beyond the pedestals", "Battery backup (not part of an on-grid system)"],
  },
  terms: [
    "Prices are valid for {validDays} days from the date of this proposal.",
    "Payment as per the stages in this proposal. GST as applicable at billing.",
    "Subsidy amount and timing are as per MNRE guidelines on the commissioning date.",
    "Subsidy documents are uploaded after full payment and completion.",
    "Timelines depend on DISCOM approvals and site readiness.",
    "Product warranties are as per the manufacturer's terms. We handle all claims.",
    "Changes requested after design approval are charged separately.",
    "Subject to Indore jurisdiction.",
  ],
  compare: [
    { q: "Are the panel brand, model and technology written clearly?", a: "Yes. {moduleBrand} {watt} Wp, {moduleTech}.", show: true },
    { q: "Is one inverter brand fixed, or is it 'or equivalent'?", a: "Fixed: {inverterBrand} {inverterKw} kW.", show: true },
    { q: "What will the structure stand on?", a: "RCC pedestals. No drilling into your roof.", show: true },
    { q: "Who handles the subsidy and net metering?", a: "We do, from registration till the subsidy reaches your account.", show: true },
    { q: "Where is the service team?", a: "Our own team in Vijay Nagar, Indore. You can call the proprietor directly.", show: true },
  ],
  copy: {
    cover: { kicker: "Rooftop Solar Proposal", title: "Your *{kwp} kWp* solar power plant" },
    about: { title: "Indore's rooftop solar *specialists*", lead: "Our own engineers, our own installation team and one phone number for the life of your plant." },
    note: {
      body: "Thank you for considering solar with us. This proposal is designed for your roof, and every number is worked out for Indore's sunlight. If anything is unclear, call me directly.",
    },
    system: { title: "Your *system*", lead: "Designed for your roof in {city}. Named brands and exact models: nothing is left as 'or equivalent'." },
    structure: {
      title: "A structure built to *last*",
      lead: "Galvanised steel on concrete pedestals, braced against wind. Your plant sits {clearHeight} ft above the roof and the space below stays yours.",
    },
    price: { title: "Your *investment*", lead: "One clear price with GST. The subsidy comes from the Government straight to your bank account." },
    savings: { title: "What it *saves* you", lead: "About {annual} units a year from your roof. Your bill drops from the first month." },
    journey: { title: "From booking to *switch-on*", lead: "Installation takes {installDays} days. We handle every form and visit, and stand behind your plant for years." },
    accept: { title: "Let's get *started*", lead: "Sign below, pay the booking amount, and our engineer visits within 48 hours." },
    gallery: { title: "Homes across Indore run on *our* solar", lead: "A few of the plants we have built, and the recognition our team has earned." },
    site: { title: "Site and *design*", lead: "The system is designed on these details. We confirm them again at the site survey." },
    drawings: { title: "Engineering *drawings*", lead: "Structure, wiring and protection as designed for your site." },
    bom: { title: "Bill of *materials*", lead: "Complete list of material with make and specification." },
    compare: { title: "Points to check in *any* quotation", lead: "Before you decide, check these points in every quotation you have." },
    thanks: {
      title: "Thank *you*",
      body: "Thank you for considering Genius Solar for your home. Every number in this proposal is worked out for your roof. Call or WhatsApp us with any question, or visit our office in Vijay Nagar. We would be proud to power your home.",
    },
    tagline: "Let the Sun pay your *Bills!*",
  },
  photos: {
    cover: "elevated-array-terrace.jpg",
    about: ["team-under-array.jpg", "handover-ceremony.jpg", "crew-rooftop.jpg"],
    structure: "hdg-column.jpg",
    inverter: "havells-inverter.jpg",
    /** Large photo on the Structure page (callouts are drawn for known photos). */
    structureHero: "elevated-array-terrace.jpg",
    gallery: [
      { file: "elevated-garden.jpg", caption: "A raised array over a terrace garden" },
      { file: "mukherjee-nagar.jpg", caption: "Mukherjee Nagar: the terrace stays usable" },
      { file: "chota-bangarda.jpg", caption: "Chota Bangarda Road: a clean cable path" },
      { file: "terrace-shade.jpg", caption: "A cooler, shaded terrace in summer" },
      { file: "family-handover.jpg", caption: "Handover day with the family" },
      { file: "wide-elevated-array.jpg", caption: "A larger raised array, same engineering" },
      { file: "metal-roof-array.jpg", caption: "Solar on a metal-sheet roof" },
    ] as { file: string; caption: string }[],
  },
  pages: PAGE_ORDER.map((id) => ({ id, on: CORE_PAGES.includes(id) })) as { id: PageId; on: boolean; design?: "bold" | "clean" | "royal" }[],
};

export type QuoteData = typeof DEFAULT_QUOTE;

/** Deep-merge: objects merge key by key; arrays and scalars from `over` win. */
export function mergeQuote<T>(base: T, over: unknown): T {
  if (Array.isArray(base)) return (Array.isArray(over) ? over : structuredClone(base)) as T;
  if (base && typeof base === "object") {
    const src = over && typeof over === "object" && !Array.isArray(over) ? (over as Record<string, unknown>) : {};
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(base as Record<string, unknown>)) {
      out[k] = k in src ? mergeQuote((base as Record<string, unknown>)[k], src[k]) : structuredClone((base as Record<string, unknown>)[k]);
    }
    for (const k of Object.keys(src)) if (!(k in out)) out[k] = src[k];
    return out as T;
  }
  return (over === undefined || over === null ? base : over) as T;
}

/** Template overrides first, then the quote's own values. */
export function resolveQuote(templateData: unknown, quoteData: unknown): QuoteData {
  const withTemplate = mergeQuote(DEFAULT_QUOTE, templateData ?? {});
  const q = mergeQuote(withTemplate, quoteData ?? {});
  // Quotes saved before the EMI options were reworked (Dec 2026) carry the old
  // finance block (20% down, reducing rate, 3/5/7 years). Keep only their
  // on/off choice; every number comes from the new defaults.
  const savedFin = (quoteData as { finance?: Record<string, unknown> } | null)?.finance;
  if (savedFin && typeof savedFin === "object" && !("plans" in savedFin)) {
    q.finance = { ...structuredClone(withTemplate.finance), enabled: savedFin.enabled === undefined ? withTemplate.finance.enabled : Boolean(savedFin.enabled) };
  }
  // Pages: keep the saved order. A page added to the app later goes in after
  // the page it follows in PAGE_ORDER, switched on only if it is a core page.
  q.pages = q.pages.filter((p) => p.id in PAGE_LABELS);
  for (const id of PAGE_ORDER) {
    if (q.pages.some((p) => p.id === id)) continue;
    const before = PAGE_ORDER.slice(0, PAGE_ORDER.indexOf(id)).reverse();
    // The closing page always goes last; others go after the page they follow.
    const anchor = id === "thanks" ? q.pages.length - 1 : (before.map((b) => q.pages.findIndex((p) => p.id === b)).find((i) => i >= 0) ?? -1);
    q.pages.splice(anchor + 1, 0, { id, on: CORE_PAGES.includes(id) });
  }
  return q;
}

/** PM Surya Ghar residential subsidy: ₹30,000/kW for 2 kW, ₹18,000 for the 3rd kW, max ₹78,000. */
export function residentialSubsidy(kwp: number, rules?: { slabs: { uptoKw: number; perKw: number }[]; cap: number }) {
  const r = rules ?? { slabs: [{ uptoKw: 2, perKw: 30000 }, { uptoKw: 3, perKw: 18000 }], cap: 78000 };
  let left = kwp;
  let prev = 0;
  let total = 0;
  for (const s of r.slabs) {
    const band = Math.max(0, Math.min(left, s.uptoKw - prev));
    total += band * s.perKw;
    left -= band;
    prev = s.uptoKw;
    if (left <= 0) break;
  }
  return Math.min(r.cap, Math.round(total));
}
