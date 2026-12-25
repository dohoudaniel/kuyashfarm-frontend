/**
 * The Fish farming page (`/services/fish-farming`):
 * every word and figure on it that no back-office record fills.
 *
 * Ejiro's text, word for word, figures and claims included (owner's decision,
 * 25 December 2026; see `./index.ts`). Correct a figure here and the page
 * follows; nothing in the markup repeats one.
 */

import { countWord } from "./words";
import { Activity, BarChart3, Cpu, Droplets, Fish, Leaf, Package, PackageCheck, Sprout, Thermometer, Waves, Zap } from "lucide-react";

export const WATER_PARAMS = [
  { label: "Dissolved O₂", value: "7.2 mg/L", status: "optimal", bar: 88 },
  { label: "pH Level", value: "7.1", status: "optimal", bar: 92 },
  { label: "Temperature", value: "27°C", status: "optimal", bar: 78 },
  { label: "Ammonia", value: "0.02 mg/L", status: "safe", bar: 20 },
];

export const SPECIES = [
  {
    name: "African Catfish",
    scientific: "Clarias gariepinus",
    place: "services.fish-farming.species.catfish.card",
    backdropPlace: "services.fish-farming.species.catfish.backdrop",
    description:
      "Nigeria's most commercially important freshwater fish. Our catfish are pond-raised in earthen and concrete tanks, reaching 800g–1.5kg in 5–6 months. Firm, full-flavoured flesh preferred across Nigerian households, processors and food service.",
    specs: [
      { label: "Market Weight", value: "800g – 1.5kg" },
      { label: "Growth Cycle", value: "5–6 months" },
      { label: "System", value: "Earthen & concrete ponds" },
      { label: "Availability", value: "Year-round" },
    ],
    accent: "from-dark2/90",
  },
  {
    name: "Nile Tilapia",
    scientific: "Oreochromis niloticus",
    place: "services.fish-farming.species.tilapia.card",
    backdropPlace: "services.fish-farming.species.tilapia.backdrop",
    description:
      "The world's second most farmed fish. Our tilapia are raised in RAS tanks and earthen ponds — fast-growing, disease-resistant and mild-flavoured. Preferred by restaurants, processors and health-conscious consumers for its lean, white flesh.",
    specs: [
      { label: "Market Weight", value: "400g – 900g" },
      { label: "Growth Cycle", value: "4–5 months" },
      { label: "System", value: "RAS + earthen ponds" },
      { label: "Availability", value: "Year-round" },
    ],
    accent: "from-dark/90",
  },
];

export const PHASE_WEEKS = ["Week 1–2", "Week 3", "Week 4–20", "Week 20–24", "Week 24"];

export const FARMING_PROCESS = [
  { phase: "01", title: "Pond & Tank Preparation", description: "Ponds are cleaned, limed, and filled with well-aerated water before each cycle. Our RAS tanks are sterilised and fitted with biological filters to maintain pristine water quality from day one.", icon: Droplets, duration: "1–2 weeks" },
  { phase: "02", title: "Fingerling Stocking", description: "Healthy fingerlings sourced from certified hatcheries are acclimatised and stocked at optimal densities. Each batch is inspected for disease and parasite-free status before introduction.", icon: Sprout, duration: "1 week" },
  { phase: "03", title: "Feeding & Nutrition", description: "Scientifically formulated feeds are administered multiple times daily using automated feeders. Feed conversion ratios are monitored closely to minimise waste and maximise growth rates.", icon: Leaf, duration: "Daily" },
  { phase: "04", title: "Water Quality Monitoring", description: "IoT sensors continuously track dissolved oxygen, pH, ammonia, and temperature. Automated alerts and real-time dashboards allow instant corrective action to prevent fish stress or mortality.", icon: BarChart3, duration: "Continuous" },
  { phase: "05", title: "Harvest & Processing", description: "Fish are harvested at peak market weight, immediately chilled, and processed under hygienic conditions. Our cold-chain logistics ensure freshness is preserved from pond to delivery.", icon: Package, duration: "Per cycle" },
];

export const TECHNOLOGY = [
  { title: "Recirculating Aquaculture Systems", description: "Closed-loop RAS technology recycles up to 95% of water, dramatically reducing consumption while maintaining ideal water parameters for rapid, healthy fish growth.", icon: Droplets, metrics: "95% water recycled" },
  { title: "IoT Water Quality Sensors", description: "A network of real-time sensors monitors dissolved oxygen, pH, temperature, and ammonia levels 24/7, triggering automated alerts before conditions become critical.", icon: Cpu, metrics: "99% uptime monitoring" },
  { title: "Automated Feeding Systems", description: "Demand-driven automatic feeders dispense precise portions based on fish activity, reducing feed waste by up to 30% and improving feed conversion efficiency.", icon: Zap, metrics: "30% feed waste reduction" },
  { title: "Data Analytics & Yield Forecasting", description: "AI-powered growth models analyse historical and real-time data to forecast harvest dates, predict yield, and optimise stocking density for each production cycle.", icon: BarChart3, metrics: "20% yield improvement" },
];

export const BENEFITS = [
  "Fresh, antibiotic-free fish available year-round",
  "Sustainably farmed with minimal environmental impact",
  "Traceable from hatchery to harvest to your table",
  "Superior taste and texture from stress-free rearing",
  "Consistent supply secured through RAS production cycles",
  "Multiple species available — tilapia, catfish, and more",
  "Cold-chain delivery preserving maximum freshness",
  "Support for sustainable aquaculture and food security",
];

export const GALLERY = [
  "services.fish-farming.gallery.1",
  "services.fish-farming.gallery.2",
  "services.fish-farming.gallery.3",
  "services.fish-farming.gallery.4",
  "services.fish-farming.gallery.5",
  "services.fish-farming.gallery.6",
];

/** The page's words, section by section. */
export const copy = {
  hero: {
    eyebrow: "Fisheries & Aquaculture · Nasarawa State, Nigeria",
    title: [
      "Raised in Clean Water.",
      "Delivered Fresh.",
    ],
    lead: "Kuyash operates commercial catfish and tilapia production using recirculating aquaculture systems and earthen pond farming — producing 10,000+ fish per cycle, antibiotic-free, year-round.",
    shop: "Order Fish",
    enquire: "Bulk Supply Enquiry",
    /** Ejiro: "Current Production Status", beside a pulsing dot. These are fixed figures, not a live status. */
    panelTitle: "Our Production",
    panel: [
                      { icon: Fish, value: "10,000+", label: "Fish / Cycle" },
                      { icon: Droplets, value: "95%", label: "Water Recycled" },
                      { icon: Thermometer, value: "100%", label: "Antibiotic-Free" },
                      { icon: Waves, value: "30%", label: "Less Feed Waste" },
                    ],
    scroll: "Scroll",
  },
  water: {
    /** Ejiro: "Monitored Parameters · RAS Production System", beside a pulsing dot. The values are fixed, not live readings. */
    title: "Parameters We Manage · RAS Production System",
  },
  operation: {
    place: "Nasarawa State",
    counters: [
                      { label: "Fish / Cycle", num: 10000, suffix: "+" },
                      { label: "Species", num: 2, suffix: "" },
                      { label: "Water Recycled", num: 95, suffix: "%" },
                    ],
    eyebrow: "Our Operation",
    heading: [
      "Commercial Aquaculture",
      "Built for Nigerian Markets",
    ],
    text: [
      "Most fish sold in Nigerian markets travel hours in open air before reaching a buyer. At Kuyash, the journey is different — from pond to cold-chain within two hours, dispatched the same day. That gap in freshness is not marketing; it is what recirculating aquaculture systems and controlled indoor production actually make possible.",
      "Our operation in Nasarawa State runs catfish and tilapia concurrently across earthen ponds and RAS tanks — 10,000+ fish per cycle, year-round, without antibiotics or growth hormones. Every parameter that affects fish health is tracked continuously: dissolved oxygen, pH, temperature, ammonia. The fish do not wait for a manual check.",
    ],
    pillars: [
                    {
                      icon: Waves,
                      title: "Recirculating Aquaculture Systems",
                      sub: "Closed-loop RAS technology recycles 95% of water — producing fish year-round regardless of season or rainfall.",
                    },
                    {
                      icon: Activity,
                      title: "IoT Water Quality Monitoring",
                      sub: "Dissolved oxygen, pH, temperature and ammonia tracked continuously. Automated alerts prevent fish stress before it starts.",
                    },
                    {
                      icon: PackageCheck,
                      title: "Same-Day Cold-Chain Delivery",
                      sub: "Fish are chilled within 2 hours of harvest and dispatched the same day — maximising freshness at your location.",
                    },
                  ],
    enquire: "Enquire about bulk supply",
  },
  species: {
    eyebrow: "What We Raise",
    heading: [
      (count: number) => `${countWord(count)} Species.`,
      "One Standard of Quality.",
    ] as const,
    order: "Order",
  },
  process: {
    eyebrow: "How We Farm",
    heading: [
      (count: number) => `${countWord(count)} ${count === 1 ? "Stage" : "Stages"}.`,
      "Zero Shortcuts.",
    ] as const,
    text: "Every cycle follows a disciplined, repeatable process — from pond preparation to cold-chain dispatch.",
    cycle: "24-week cycle",
    timeline: "Timeline",
  },
  technology: {
    eyebrow: "Technology",
    heading: [
      "Systems That Keep",
      "Every Fish Thriving",
    ],
    text: "From sensor-driven water management to AI-powered yield forecasting — Kuyash uses precision aquaculture technology to deliver consistent, traceable fish at scale.",
  },
  why: {
    eyebrow: "Why Kuyash",
    heading: [
      "Quality You Can",
      "Trace Back to the Pond",
    ],
    cards: [
                    {
                      icon: Droplets,
                      title: "95% Water Recycled — Not Discharged",
                      description: "Our RAS closed loop recirculates nearly all water through biological filters. We are not drawing and dumping. That is what makes year-round production possible in a water-stressed region.",
                    },
                    {
                      icon: Thermometer,
                      title: "Zero Antibiotics. No Exceptions.",
                      description: "We control disease through water quality and stocking density — not medication. Every batch leaves the farm antibiotic-free and verifiable. No compromise for yield.",
                    },
                    {
                      icon: Activity,
                      title: "IoT Monitoring, Not Manual Spot Checks",
                      description: "Dissolved oxygen, pH, ammonia and temperature are tracked 24/7 by sensors. Automated alerts escalate before fish experience stress — not after.",
                    },
                    {
                      icon: PackageCheck,
                      title: "Chilled Within 2 Hours of Harvest",
                      description: "Fish enter cold chain before the temperature of handling can degrade flesh quality. Same-day dispatch. This is what farm-fresh actually means.",
                    },
                  ],
    receive: "What You Receive",
  },
  gallery: {
    eyebrow: "Inside Our Farm",
    heading: "Life at the Fish Farm",
  },
  closing: {
    eyebrow: "Ready to Order",
    heading: [
      "Fresh Fish.",
      "Direct From Our Farm.",
    ],
    text: "Whether you are a household buyer, a restaurant sourcing weekly supply, or a food processor looking for consistent bulk volumes — our team is ready to discuss your needs. Farm-to-table delivery across our service areas.",
    shop: "Shop Fishery Products",
    enquire: "Enquire About Bulk Supply",
    contact: {
      title: "Contact",
      phone: "Phone",
      email: "Email",
      location: "Location",
      place: "Nasarawa State, Nigeria",
      response: "Response",
      responseTime: "Within 24 hours",
    },
  },
};
