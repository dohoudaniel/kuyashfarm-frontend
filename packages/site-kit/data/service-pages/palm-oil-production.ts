/**
 * The Palm oil production page (`/services/palm-oil-production`):
 * every word and figure on it that no back-office record fills.
 *
 * Ejiro's text, word for word, figures and claims included (owner's decision,
 * 25 December 2026; see `./index.ts`). Correct a figure here and the page
 * follows; nothing in the markup repeats one.
 */

import { countWord } from "./words";
import { Droplets, Factory, Leaf, Package, ShieldCheck, Sprout, Sun, TrendingUp } from "lucide-react";

export const PRODUCTS: { name: string; tag: string; description: string; specs: string[]; place: string; override?: string | null }[] = [
  {
    name: "Crude Palm Oil (CPO)",
    tag: "Primary Product",
    description:
      "Extracted directly from the mesocarp of fresh palm fruit. Low free fatty acid content. Used in food processing, industrial manufacturing and as a feedstock for refined palm oil production.",
    specs: ["Low FFA content", "Food & industrial grade", "Bulk supply available"],
    place: "services.palm-oil.products.cpo",
  },
  {
    name: "Palm Kernel",
    tag: "Co-product",
    description:
      "The inner seed of the palm fruit, recovered during milling. Sold whole to kernel crushers or processed on-site into palm kernel oil and cake. High commercial value.",
    specs: ["Moisture-controlled storage", "Sold whole or processed", "Year-round availability"],
    place: "services.palm-oil.products.palm-kernel",
  },
  {
    name: "Palm Kernel Oil (PKO)",
    tag: "Co-product",
    description:
      "Extracted from cracked palm kernels. Lighter in colour than CPO with a distinctive flavour profile. Used in personal care, food manufacturing and specialty applications.",
    specs: ["Light colour profile", "Specialty grade", "Commercial quantities"],
    place: "services.palm-oil.products.pko",
  },
];

export const DIFFERENTIATORS = [
  {
    icon: ShieldCheck,
    title: "Integrated Supply — Own Farm Plus Outgrowers",
    body: "We are not dependent on a single source. Kuyash runs its own plantation and maintains relationships with verified outgrower farmers, giving the operation supply depth and harvest consistency.",
  },
  {
    icon: Leaf,
    title: "Responsible Land and Plantation Management",
    body: "Oil palm cultivation follows responsible land-use principles — no clearing of high conservation value land, soil health management and cover crops between rows to prevent erosion.",
  },
  {
    icon: TrendingUp,
    title: "24-Hour FFB-to-Mill Turnaround",
    body: "Fresh fruit bunches move from plantation or collection point to our milling facility within 24 hours of harvest. This tight window directly determines CPO quality and FFA level.",
  },
  {
    icon: Package,
    title: "Full Fruit Utilisation — Zero Fibre Waste",
    body: "Every part of the palm fruit is captured: mesocarp for CPO, kernel for PKO and cake, pressed fibre for composting back into plantation soil. The cycle closes on itself.",
  },
];

export const PROCESS = [
  {
    phase: "01",
    title: "Land Preparation & Nursery",
    duration: "12–18 months",
    icon: Sprout,
    description:
      "Soil analysis guides the fertilisation plan before planting. Tenera hybrid seedlings are germinated in our nursery and nurtured for 12–18 months before field transplanting at the optimal spacing for canopy development and mechanised harvest access.",
  },
  {
    phase: "02",
    title: "Plantation Management",
    duration: "Ongoing",
    icon: Droplets,
    description:
      "Regular pruning opens the canopy for light penetration and harvest access. Controlled fertilisation is informed by leaf tissue analysis. Soil moisture sensors guide irrigation during dry season. Integrated pest management runs year-round.",
  },
  {
    phase: "03",
    title: "Harvest & FFB Collection",
    duration: "Year-round",
    icon: Sun,
    description:
      "Trained harvesters cut fresh fruit bunches at peak ripeness — judged by colour change and loose fruit fall. Bunches are collected from the field, transported to the mill and sterilised within 24 hours to arrest enzyme activity that elevates free fatty acids.",
  },
  {
    phase: "04",
    title: "Milling & Oil Extraction",
    duration: "48–72 hrs per batch",
    icon: Factory,
    description:
      "FFBs are sterilised in steam digesters, then threshed to separate the fruit from the bunch stalk. Fruit is pressed to extract CPO. The oil is clarified, dried to below 0.1% moisture and pumped into storage tanks at controlled temperature.",
  },
  {
    phase: "05",
    title: "Kernel Recovery & PKO Processing",
    duration: "Concurrent with milling",
    icon: Package,
    description:
      "The pressed cake containing kernels is separated, cracked and the shells winnowed away. Kernels are dried and either stored for sale whole or processed further for palm kernel oil extraction. Palm kernel cake — the residue — is sold as animal feed.",
  },
];

export const STATS = [
  { value: "92%", label: "Oil Extraction Rate", note: "Mill efficiency" },
  { value: "24 hrs", label: "FFB Turnaround", note: "Harvest to mill" },
  { value: "25+ yrs", label: "Palm Lifespan", note: "Tenera hybrid varieties" },
  { value: "3", label: "Products Per Fruit", note: "CPO, PKO & kernel cake" },
];

/** The page's words, section by section. */
export const copy = {
  hero: {
    eyebrow: "Palm Oil Production · Nasarawa State, Nigeria",
    title: [
      "Plantation to Mill.",
      "Zero Waste. Full Value.",
    ],
    lead: "Kuyash cultivates oil palm, sources from outgrower farmers, mills on-site and delivers CPO, palm kernel and PKO to commercial buyers across Nigeria.",
    chain: "Our Value Chain",
    enquire: "Commercial Enquiry",
    chainTitle: "Chain",
    chainSteps: ["Plantation", "FFB Sourcing", "On-Site Mill", "CPO / PKO", "Dispatch"],
    badge: {
      value: "92%",
      label: "Extraction Rate",
    },
  },
  operation: {
    eyebrow: "Our Operation",
    heading: "An Integrated Palm Oil Business",
    text: [
      "Palm oil is not a side activity at Kuyash — it is a full agricultural and processing operation. We grow oil palm on our own plantation, source additional fresh fruit bunches from outgrower farmers and run our own milling facility to extract crude palm oil and palm kernel products.",
      "The result is an integrated value chain: from soil preparation and seedling nursery through to CPO and PKO dispatched to industrial and commercial buyers. Every stage is managed in-house, which means every stage is controlled.",
    ],
    points: [
                    "Own oil palm plantation in Nasarawa State",
                    "Fresh fruit bunch sourcing from verified outgrowers",
                    "On-site palm oil milling and extraction",
                    "CPO, palm kernel and PKO produced and sold",
                  ],
    place: "Nasarawa State, Nigeria",
    caption: "Kuyash Oil Palm Plantation",
    float: {
      label: "Products",
      value: "CPO · PKO · Kernel",
    },
  },
  chain: {
    eyebrow: "End to End",
    heading: "The Integrated Value Chain",
    text: "Two sources of fresh fruit bunches feed one milling operation. Three products leave it. Every stage managed by Kuyash.",
    stages: [
                  {
                    num: "01",
                    accent: "bg-brand",
                    label: "UPSTREAM",
                    title: "Plantation & Sourcing",
                    body: "Kuyash cultivates oil palm on its own plantation in Nasarawa State and sources additional fresh fruit bunches from verified outgrower smallholders. Two supply streams, one controlled operation.",
                  },
                  {
                    num: "02",
                    accent: "bg-dark2",
                    label: "PROCESSING",
                    title: "Milling & Extraction",
                    body: "FFBs from both sources are sterilised, pressed and clarified in Kuyash's on-site mill within 24 hours of harvest. Crude palm oil is separated from palm kernel for independent product streams.",
                  },
                  {
                    num: "03",
                    accent: "bg-muted",
                    label: "DOWNSTREAM",
                    title: "Products & Distribution",
                    body: "Three finished products — crude palm oil, palm kernel and palm kernel oil — are batched, quality-tested and dispatched to food processors and industrial buyers across Nigeria.",
                  },
                ],
    wheel: {
      label: "Kuyash Palm Oil Integrated Value Chain",
      upstream: "UPSTREAM",
      processing: "PROCESSING",
      downstream: "DOWNSTREAM",
      hub: [
        "KUYASH",
        "Palm Oil",
        "INTEGRATED",
      ],
    },
  },
  process: {
    eyebrow: "Seed to Oil",
    heading: "How We Produce",
    text: (count: number) => `${countWord(count)} ${count === 1 ? "stage" : "stages"} from nursery to finished product — each managed in-house from the same land that grew the palms.`,
  },
  products: {
    eyebrow: "What We Produce",
    heading: "Palm Oil Products",
    text: (count: number) => `${countWord(count)} ${count === 1 ? "product" : "products"} from one fruit — each with its own market, specification and application. Available in commercial quantities for industrial and food-sector buyers.`,
    enquire: "Enquire",
  },
  why: {
    eyebrow: "Why Kuyash",
    heading: "What Makes This Operation Different",
    text: "Most palm oil traders in Nigeria operate at one stage of the chain — buying CPO or selling it on. Kuyash operates across the full chain, which changes what it can offer commercial buyers.",
  },
  closing: {
    eyebrow: "Commercial Supply",
    heading: [
      "Enquire About",
      "Palm Oil Supply",
    ],
    text: "We supply crude palm oil, palm kernel and palm kernel oil in commercial quantities to food processors, industrial manufacturers and commodity buyers across Nigeria. Contact us to discuss product specifications, volumes and pricing.",
    enquire: "Start a Commercial Enquiry",
    shop: "Browse Products",
  },
};
