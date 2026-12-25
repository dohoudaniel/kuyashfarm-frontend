/**
 * The Poultry page (`/services/poultry`):
 * every word and figure on it that no back-office record fills.
 *
 * Ejiro's text, word for word, figures and claims included (owner's decision,
 * 25 December 2026; see `./index.ts`). Correct a figure here and the page
 * follows; nothing in the markup repeats one.
 */

import { countWord } from "./words";
import { Bird, FlameKindling, Heart, Layers, ShieldCheck, Syringe, Thermometer, Truck, Wheat, Wind } from "lucide-react";

export const PRODUCTS: { label: string; scientific: string; description: string; specs: { label: string; value: string }[]; place: string; image?: string | null }[] = [
  {
    label: "Broiler Chicken",
    scientific: "Live & Dressed",
    description:
      "Tender, full-flavoured broilers raised to market weight in controlled housing. Preferred by households, processors and restaurants for consistent size and quality.",
    specs: [
      { label: "Market Weight", value: "1.5 – 2.5kg" },
      { label: "Rearing Period", value: "6 – 8 weeks" },
      { label: "System", value: "Deep litter, ventilated" },
      { label: "Availability", value: "Year-round" },
    ],
    place: "services.poultry.products.broiler",
  },
  {
    label: "Table Eggs",
    scientific: "Fresh Layer Eggs",
    description:
      "Fresh eggs from healthy, well-nourished layers. Collected daily, candled and graded before dispatch — consistent shell quality and yolk colour, batch after batch.",
    specs: [
      { label: "Sizes", value: "Medium, Large, Jumbo" },
      { label: "Collection", value: "Daily" },
      { label: "Grading", value: "Candled & sorted" },
      { label: "Supply", value: "Wholesale & retail" },
    ],
    place: "services.poultry.products.eggs",
  },
  {
    label: "Guinea Fowl",
    scientific: "Numida meleagris",
    description:
      "Lean, distinctively flavoured birds popular in Nigerian cuisine. Hardier than broilers, requiring less medication and producing a leaner carcass valued by health-conscious buyers.",
    specs: [
      { label: "Market Weight", value: "1.2 – 1.8kg" },
      { label: "Rearing Period", value: "12 – 16 weeks" },
      { label: "System", value: "Semi-free range" },
      { label: "Availability", value: "Seasonal" },
    ],
    place: "services.poultry.products.guinea-fowl",
  },
];

export const JOURNEY = [
  {
    stage: "Stage 01",
    title: "Day-Old Chick Sourcing",
    body: "Every flock begins with certified day-old chicks sourced from licensed, high-performance hatcheries. Breeds are selected for growth rate, feed conversion and disease resistance under Nigerian conditions. No compromises at the foundation.",
    place: "services.poultry.journey.chicks",
  },
  {
    stage: "Stage 02",
    title: "Biosecure Housing & Nutrition",
    body: "Birds are housed in ventilated, deep-litter pens designed to minimise stress and disease pressure. Feed is formulated on-site at our integrated feed mill — non-GMO grains, balanced protein, no growth promoters. The same standard from day one to dispatch.",
    place: "services.poultry.journey.housing",
  },
  {
    stage: "Stage 03",
    title: "Veterinary Supervision",
    body: "Licensed veterinarians conduct regular flock health assessments. Vaccination schedules are strictly maintained. Any sign of respiratory, intestinal or metabolic stress triggers immediate intervention — before it becomes an outbreak.",
    place: "services.poultry.journey.vet",
  },
  {
    stage: "Stage 04",
    title: "Harvest & Cold-Chain Dispatch",
    body: "Birds are harvested humanely, processed under hygienic conditions and chilled within hours of slaughter. Eggs are collected daily, candled, graded and packed. Delivery runs on a cold chain — freshness is not a marketing claim, it is an operational standard.",
    place: "services.poultry.journey.dispatch",
  },
];

export const DIFFERENTIATORS = [
  {
    icon: Wheat,
    title: "On-Site Feed Mill — Non-GMO",
    body: "We formulate and produce our own poultry feed. No dependency on third-party suppliers, no unknown ingredients. Balanced protein, local grains, no artificial growth promoters.",
  },
  {
    icon: ShieldCheck,
    title: "Biosecurity, Not Just Hygiene",
    body: "Controlled entry, footbaths, dedicated staff per housing block, regular disinfection cycles. Biosecurity is a protocol, not a checkbox. Our disease incidence rate reflects that.",
  },
  {
    icon: Thermometer,
    title: "Vet-Supervised from Day One",
    body: "Licensed veterinarians are on the farm, not on call. Vaccination schedules run to the day. Mortality is tracked per flock. Intervention happens before clinical signs, not after.",
  },
  {
    icon: Truck,
    title: "Cold-Chain Delivery — Same Day",
    body: "Processed birds are chilled and dispatched the same day. Eggs are graded and packed daily. We do not hold perishables overnight. Your order arrives at peak freshness.",
  },
];

export const BENEFITS = [
  "50,000-bird layer and broiler unit — one of the largest in Nasarawa State",
  "Day-old chicks sourced only from certified, high-performance hatcheries",
  "Non-GMO feed formulated on-site at our integrated feed mill",
  "Veterinary-supervised health management, zero tolerance for disease",
  "Biosecure housing with controlled ventilation and automated feeders",
  "Cold-chain logistics — products arrive fresh within 24 hours",
  "Broilers, layers and guinea fowl available for wholesale and retail",
  "Full traceability from hatchery intake to customer delivery",
];

export const STATS = [
  { value: "50,000+", label: "Bird Capacity", sub: "Layers & broilers" },
  { value: "100%", label: "On-Site Feed", sub: "Non-GMO, formulated in-house" },
  { value: "Zero", label: "Antibiotic Growth Promoters", sub: "Natural rearing" },
  { value: "24hr", label: "Cold-Chain Delivery", sub: "Same-day dispatch" },
];

export const FAQS = [
  {
    q: "Do you sell live birds or dressed birds only?",
    a: "We supply both — live birds for buyers with their own processing, and dressed birds chilled and ready for retail or food service. Contact us to specify your preferred format when ordering.",
  },
  {
    q: "What is the minimum order quantity for wholesale?",
    a: "Wholesale pricing applies from 50 birds (broilers) or 10 crates of eggs. For guinea fowl, minimums are 20 birds. Reach out via the enquiry form or call us directly to discuss your volume requirements.",
  },
  {
    q: "Are your birds antibiotic-free?",
    a: "We do not use antibiotic growth promoters at any stage. Therapeutic antibiotics are administered only under veterinary prescription when medically necessary, and withdrawal periods are strictly observed before dispatch.",
  },
  {
    q: "How do you handle delivery?",
    a: "Same-day cold-chain delivery for processed birds and eggs. We cover our primary service areas in Nasarawa State and surrounding regions. Contact us to confirm delivery coverage for your location.",
  },
];

/** The page's words, section by section. */
export const copy = {
  hero: {
    eyebrow: "Poultry Farming · Nasarawa State, Nigeria",
    title: [
      "Raised Right.",
      "Delivered Fresh.",
    ],
    lead: "Kuyash operates a 50,000-bird poultry unit producing broilers, table eggs and guinea fowl — raised in biosecure housing, fed from our own on-site mill and delivered cold-chain the same day.",
    shop: "Shop Poultry",
    enquire: "Wholesale Enquiry",
    stats: [
                    { v: "50,000+", l: "Bird Capacity" },
                    { v: "3", l: "Product Types" },
                    { v: "100%", l: "In-House Feed" },
                  ],
  },
  operation: {
    eyebrow: "The Operation",
    heading: [
      "Poultry Production",
      "at Commercial Scale",
    ],
    text: [
      "Most poultry sold in Nigerian markets comes from fragmented, unmonitored backyard operations. The birds are stressed, the feed is inconsistent, and by the time the product reaches a buyer, its provenance is unknown. At Kuyash, we do it differently — not because it is fashionable, but because product consistency and biosecurity are non-negotiable at our scale.",
      "Our 50,000-bird unit in Nasarawa State runs layer, broiler and guinea fowl production concurrently — in controlled, biosecure housing, fed from our own on-site feed mill using non-GMO grains and balanced nutrition. Every flock is under licensed veterinary supervision from intake to dispatch. What you buy from Kuyash is traceable, consistent and genuinely fresh.",
    ],
    rows: [
                    {
                      icon: Bird,
                      title: "Three Product Lines, One Operation",
                      sub: "Broilers, table eggs and guinea fowl managed concurrently — giving buyers a single-source supply for multiple product needs.",
                    },
                    {
                      icon: Wheat,
                      title: "On-Site Feed Mill",
                      sub: "We manufacture our own feed. Non-GMO grain base, balanced protein ratios, zero growth promoters. The same batch every cycle.",
                    },
                    {
                      icon: Heart,
                      title: "Animal Welfare as Operational Policy",
                      sub: "Stocking density, ventilation, light cycles and litter management are all managed to minimise stress. Healthier birds produce better product.",
                    },
                  ],
    glanceTitle: "Operations at a Glance",
    glance: [
                      { label: "Bird Capacity", value: "50,000+" },
                      { label: "Feed Source", value: "On-site mill" },
                      { label: "Products", value: "Broilers · Eggs · Guinea Fowl" },
                      { label: "Vet Oversight", value: "Licensed, resident" },
                      { label: "Cold-Chain", value: "Same-day dispatch" },
                      { label: "GMO Feed", value: "None" },
                    ],
  },
  products: {
    eyebrow: "What We Produce",
    heading: [
      (count: number) => `${countWord(count)} ${count === 1 ? "Product" : "Products"}.`,
      "One Farm Standard.",
    ] as const,
    all: "View All Products",
    order: "Order",
  },
  strip: {
    title: "Kuyash Poultry Unit · Nasarawa State",
  },
  journey: {
    eyebrow: "Production Journey",
    heading: [
      "How Every Bird Gets",
      "to Your Table",
    ],
  },
  health: {
    eyebrow: "Flock Health Protocol",
    heading: [
      "Biosecurity",
      "Is a System,",
      "Not a Checklist.",
    ],
    text: "Every housing block runs under a documented biosecurity protocol. These are the parameters we maintain and monitor — not aspirational targets, operational minimums.",
    parameters: [
                  {
                    icon: Wind,
                    label: "Ventilation",
                    value: "Controlled",
                    detail: "Automated fans maintain optimal air exchange rates per housing block. Ammonia levels monitored daily.",
                  },
                  {
                    icon: Layers,
                    label: "Stocking Density",
                    value: "Below Max",
                    detail: "We stock below Nigerian NAFDAC maximums. Less stress, lower mortality, better feed conversion.",
                  },
                  {
                    icon: Syringe,
                    label: "Vaccination Schedule",
                    value: "Day-precise",
                    detail: "Newcastle, Gumboro, Marek's and IB vaccines administered on a fixed, vet-verified schedule per breed.",
                  },
                  {
                    icon: FlameKindling,
                    label: "Brooding Temperature",
                    value: "32–34°C",
                    detail: "Chick brooders maintained at exact temperature gradients from day one. Mortality in the first week is the truest quality indicator.",
                  },
                  {
                    icon: ShieldCheck,
                    label: "Disinfection Cycle",
                    value: "Per flock",
                    detail: "Full house washdown and disinfection between every flock. No bird enters a house that has not completed a full biosecure cleanout.",
                  },
                  {
                    icon: Thermometer,
                    label: "Mortality Tracking",
                    value: "Daily, per flock",
                    detail: "Every death is recorded and reviewed. Patterns trigger immediate veterinary investigation before the problem spreads.",
                  },
                ],
  },
  why: {
    eyebrow: "Why Kuyash",
    heading: [
      "Not the Cheapest.",
      "The Most Reliable.",
    ],
    receive: "What You Get",
  },
  gallery: {
    eyebrow: "Inside the Farm",
    heading: "Life at the Poultry Unit",
  },
  /** The section's heading is shared with the other pages (`./shared.ts`). */
  faq: {
    text: "Answers to what buyers and distributors most commonly ask about our poultry operation.",
  },
  closing: {
    eyebrow: "Ready to Order",
    heading: [
      "Fresh Poultry.",
      "Direct From Our Farm.",
    ],
    text: "Whether you are a household buyer, a restaurant sourcing weekly supply, or a distributor looking for a reliable bulk supplier — we are ready to discuss your requirements. Farm-to-table delivery across our service areas.",
    shop: "Shop Poultry Products",
    enquire: "Wholesale Enquiry",
  },
};
