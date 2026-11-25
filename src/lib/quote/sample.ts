import { DEFAULT_QUOTE, mergeQuote, type QuoteData } from "./defaults";
import type { BankInfo, CompanyInfo } from "./compute";

/** A fictional quote for design previews and tests. No real customer data. */
export const SAMPLE_QUOTE: QuoteData = mergeQuote(DEFAULT_QUOTE, {
  meta: { number: "GSS/26/SAMPLE", date: "2026-11-25", status: "draft" },
  client: {
    salutation: "Mr.",
    name: "Ramesh Verma",
    shortName: "Mr. Verma",
    address: "Scheme No. 54, Vijay Nagar, Indore",
    city: "Indore",
    connection: "Three phase, LT domestic",
    category: "Residential",
  },
  site: { building: "G+2 residence", floors: 2, roofWidth: 11, roofDepth: 14 },
  system: {
    module: { count: 10, watt: 600 },
    inverter: { brand: "Havells", model: "Enviro 6 kW three-phase on-grid", kw: 6, phase: "Three phase", mppt: 2 },
  },
  pricing: {
    items: [
      { label: "{kwp} kWp rooftop solar power plant, turnkey", detail: "Panels, inverter, elevated structure, cabling, protection, installation and commissioning", amount: 385000 },
      { label: "Net metering and DISCOM work", detail: "Application, inspection and paperwork", amount: 0 },
      { label: "PM Surya Ghar subsidy filing", detail: "Portal registration and follow-up till credit", amount: 0 },
      { label: "5 years free service", detail: "Visits, generation check, breakdown support", amount: 0 },
    ],
  },
});

export const SAMPLE_COMPANY: CompanyInfo = {
  name: "Genius Solar Services",
  shortName: "Genius Solar",
  proprietor: "Dhirendra Bandil",
  proprietorRole: "Proprietor",
  gstin: "23AIOPB0405A1ZA",
  email: "geniussolarservices@gmail.com",
  web: "geniussolarservices.com",
  phones: ["+91 98267 12299", "+91 78288 12299", "0731 400 4499"],
  address: ["G-1, Swarna Palace, Plot No. 1108", "Scheme No. 114, Part 1, Vijay Nagar", "Near MP Gramin Bank, Indore 452010"],
  hours: "Mon to Sat, 10 am to 7 pm",
  whatsapp: "919826712299",
  maps: "https://maps.google.com/?cid=7477678490696461002",
  serviceArea: ["Indore", "Mhow", "Rau", "Pithampur", "Sanwer", "Dewas", "Ujjain", "Dhar"],
  yearsInBusiness: 20,
  credentials: [
    { title: "MP Annual Solar Awards 2025", body: "Awarded at the Global Solar Expo, Indore, December 2025." },
    { title: "Most Valuable Solar Ambassador", body: "Award from the Adani Solar network for our work in Madhya Pradesh." },
    { title: "Registered and empanelled", body: "PM Surya Ghar vendor (MNRE), MSME registered, MP West Discom empanelled." },
    { title: "20+ years in Indore", body: "Serving Indore households for more than 20 years." },
  ],
  brands: ["Adani Solar", "Havells", "Polycab", "RR Kabel"],
  stats: {},
};

export const SAMPLE_BANK: BankInfo = {
  holder: "Genius Solar Services",
  account: "885320110000489",
  bank: "Bank of India",
  branch: "Dewas Naka Branch, Indore",
  ifsc: "BKID0008853",
  upiId: "boim-885322990489@boi",
};
