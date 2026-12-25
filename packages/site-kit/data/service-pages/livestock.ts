/**
 * The Livestock page (`/services/livestock`):
 * every word and figure on it that no back-office record fills.
 *
 * Ejiro's text, word for word, figures and claims included (owner's decision,
 * 25 December 2026; see `./index.ts`). Correct a figure here and the page
 * follows; nothing in the markup repeats one.
 */

import { countWord } from "./words";
import { Beef, Heart, Leaf, ShieldCheck, Stethoscope, Truck, Users, Wheat } from "lucide-react";

export const HERD = [
  { label: "Cattle", value: "500+", detail: "Beef & dairy breeds" },
  { label: "Sheep", value: "500+", detail: "Mutton production" },
  { label: "Goats", value: "300+", detail: "Meat & browser stock" },
  { label: "Mortality Rate", value: "−40%", detail: "Below regional average" },
];

export const BREEDS = [
  {
    name: "Cattle",
    breed: "Bunaji × Sokoto Gudali",
    description:
      "Kuyash runs a dual-purpose herd suited to the Nigerian savannah climate. The Bunaji provides heat tolerance and disease resistance; the Sokoto Gudali contributes frame size and beef yield. Both breeds are established across northern Nigeria — no exotic imports, no climate mismatch.",
    specs: [
      { label: "Purpose", value: "Beef & dairy" },
      { label: "Market Weight", value: "180 – 280 kg" },
      { label: "Rearing Period", value: "12 – 18 months" },
      { label: "System", value: "Pasture + paddock" },
    ],
    place: "services.livestock.breeds.cattle",
    wide: true,
  },
  {
    name: "Sheep",
    breed: "Yankasa",
    description:
      "The Yankasa is Nigeria's most widely kept sheep breed — hardy, prolific and well-adapted to our environment. Kuyash maintains a Yankasa flock managed for consistent mutton production and reproductive performance.",
    specs: [
      { label: "Purpose", value: "Mutton" },
      { label: "Market Weight", value: "30 – 50 kg" },
      { label: "Rearing Period", value: "8 – 12 months" },
      { label: "Litter Size", value: "1 – 2 lambs" },
    ],
    place: "services.livestock.breeds.sheep",
    wide: false,
  },
  {
    name: "Goats",
    breed: "Red Sokoto",
    description:
      "The Red Sokoto is prized across West Africa for its quality skin and lean, distinctively flavoured meat. Well-suited to semi-arid browse environments, our goats are managed as a complementary enterprise alongside cattle and sheep.",
    specs: [
      { label: "Purpose", value: "Meat & skin" },
      { label: "Market Weight", value: "20 – 35 kg" },
      { label: "Rearing Period", value: "8 – 10 months" },
      { label: "System", value: "Semi-free browse" },
    ],
    place: "services.livestock.breeds.goats",
    wide: false,
  },
];

export const HUSBANDRY = [
  {
    phase: "01",
    title: "Breed Selection & Sourcing",
    week: "Foundation",
    description:
      "Every animal entering the Kuyash herd is sourced from verified, traceable stock. We select breeds established in Nigerian conditions — Bunaji and Sokoto Gudali cattle, Yankasa sheep, Red Sokoto goats — not exotic high-input breeds that perform poorly under local temperature, feed and disease pressure. Foundation quality determines everything that follows.",
    icon: Users,
  },
  {
    phase: "02",
    title: "Housing & Grazing Management",
    week: "Permanent",
    description:
      "Animals graze on managed pasture and return to ventilated paddocks at night. Housing provides shade, air movement and protection from predators without confining animals unnecessarily. Stocking density is kept below carrying capacity — overgrazing destroys pasture and raises disease pressure. We rotate paddocks to allow recovery.",
    icon: Leaf,
  },
  {
    phase: "03",
    title: "Nutrition & Feed Management",
    week: "Daily",
    description:
      "Grazing provides the nutritional base. During dry season or high-production periods, we supplement with locally sourced concentrates — grains, groundnut cake, crop residues. Mineral licks address deficiencies common in Nasarawa State soils. No imported compound feeds with unknown composition. What goes in is known and deliberate.",
    icon: Wheat,
  },
  {
    phase: "04",
    title: "Veterinary Care & Health Management",
    week: "Weekly",
    description:
      "Licensed veterinarians conduct scheduled health assessments and maintain vaccination records per animal. Core vaccines — CBPP, PPR, Brucellosis and anthrax — are administered on a fixed calendar. Parasite management follows a rotation protocol to prevent resistance. Sick animals are isolated immediately and treated under direct veterinary instruction.",
    icon: Stethoscope,
  },
  {
    phase: "05",
    title: "Harvest & Dispatch",
    week: "Per cycle",
    description:
      "Animals reach target weight before slaughter decisions are made — not calendar-driven, weight-driven. Handling at harvest is calm and low-stress: stressed animals produce inferior meat through the cortisol-glycogen mechanism. Processing is done under hygienic conditions and meat is chilled promptly. Delivery runs on a cold chain.",
    icon: Truck,
  },
];

export const DIFFERENTIATORS = [
  {
    icon: ShieldCheck,
    title: "Climate-Matched Breeds, Not Exotic Imports",
    body: "Bunaji, Yankasa and Red Sokoto breeds are established in Nigerian conditions. They tolerate heat, resist local disease pressure and perform without climate-controlled housing. That is not a compromise — it is correct agronomy.",
  },
  {
    icon: Heart,
    title: "Pasture-First Nutrition",
    body: "Managed grazing provides the nutritional base. We supplement only where soil mineral deficiencies or seasonal gaps require it. Animals are not grain-finished as a default practice — that is a cost-driver without quality benefit in this context.",
  },
  {
    icon: Stethoscope,
    title: "Veterinary Oversight, Not Reactive Treatment",
    body: "Licensed vets on a scheduled visit protocol — not called only when animals are sick. Vaccination calendars, parasite rotation and health records are maintained per animal. Intervention before clinical signs, not after visible losses.",
  },
  {
    icon: Beef,
    title: "Weight-Driven Harvest Decisions",
    body: "Animals are harvested when they reach target market weight — not on a fixed date. This produces consistent carcass quality and means buyers receive a predictable product every time, regardless of the season.",
  },
];

export const BENEFITS = [
  "Beef, mutton and goat meat from climate-matched, traceable Nigerian breeds",
  "Pasture-raised on managed grazing land in Nasarawa State",
  "Licensed veterinary supervision from intake through dispatch",
  "Vaccination and health records maintained per animal",
  "Weight-driven harvest — consistent carcass quality, batch after batch",
  "Cold-chain delivery — meat chilled and dispatched same day",
  "Dairy available from our Bunaji herd during lactation season",
  "Wholesale supply available for processors, butcheries and food service",
];

/** A product card. `override` is a published record's own picture, which wins over the place. */
export interface ProductCardContent {
  label: string;
  sub: string;
  description: string;
  specs: { label: string; value: string }[];
  place: string;
  override?: string | null;
}

export const PRODUCTS: ProductCardContent[] = [
  {
    label: "Beef",
    sub: "Live & dressed weight",
    description: "From our Bunaji × Sokoto Gudali herd. Full-flavoured, well-finished beef from animals raised on managed pasture and harvested at target weight — not date-driven.",
    specs: [
      { label: "Liveweight", value: "180 – 280 kg" },
      { label: "Breed", value: "Bunaji × Gudali" },
      { label: "System", value: "Pasture-raised" },
      { label: "Supply", value: "Wholesale & retail" },
    ],
    place: "services.livestock.products.beef",
  },
  {
    label: "Mutton",
    sub: "Yankasa sheep",
    description: "Fresh mutton from our Yankasa flock. Lean, well-flavoured and in consistent supply — the most commercially significant sheep breed in northern Nigeria.",
    specs: [
      { label: "Market Weight", value: "30 – 50 kg" },
      { label: "Breed", value: "Yankasa" },
      { label: "System", value: "Pasture + paddock" },
      { label: "Supply", value: "Year-round" },
    ],
    place: "services.livestock.products.mutton",
  },
  {
    label: "Goat Meat",
    sub: "Red Sokoto",
    description: "Lean, distinctively flavoured goat meat from our Red Sokoto herd. A staple of Nigerian cuisine, raised on browse and pasture, managed for consistent carcass weight.",
    specs: [
      { label: "Market Weight", value: "20 – 35 kg" },
      { label: "Breed", value: "Red Sokoto" },
      { label: "System", value: "Semi-free browse" },
      { label: "Supply", value: "Year-round" },
    ],
    place: "services.livestock.products.goat-meat",
  },
  {
    label: "Dairy",
    sub: "Bunaji cow milk",
    description: "Fresh milk from our Bunaji dairy cows during lactation. Collected daily, unprocessed and available for local distribution. Contact us for seasonal availability.",
    specs: [
      { label: "Source", value: "Bunaji cows" },
      { label: "Collection", value: "Daily" },
      { label: "Format", value: "Raw, unprocessed" },
      { label: "Supply", value: "Seasonal" },
    ],
    place: "services.livestock.products.dairy",
  },
];

/** The gallery's photograph places: the tall one first, then four landscapes. */
export const GALLERY = [
  "services.livestock.gallery.1",
  "services.livestock.gallery.2",
  "services.livestock.gallery.3",
  "services.livestock.gallery.4",
  "services.livestock.gallery.5",
];

/** The page's words, section by section. */
export const copy = {
  hero: {
    eyebrow: "Livestock & Animal Husbandry · Nasarawa State, Nigeria",
    title: [
      "Pasture-Raised.",
      "Traceable from Herd to Table.",
    ],
    lead: "Kuyash operates a mixed livestock unit — cattle, sheep and goats — on managed pasture in Nasarawa State. Climate-matched breeds, scheduled veterinary oversight, weight-driven harvest.",
    shop: "Order Livestock Products",
    enquire: "Wholesale Enquiry",
  },
  herd: {
    /** Ejiro shows a pulsing dot beside this; the numbers are fixed, so ours is still. */
    title: "Active Herd · Nasarawa State",
  },
  operation: {
    eyebrow: "The Operation",
    heading: [
      "Livestock Farming",
      "in the Nigerian Savannah",
    ],
    text: [
      "Most livestock in Nigerian markets is sourced from long-distance trading networks — animals travel days under stress before slaughter, and provenance is unknown. At Kuyash, the animals are raised on our land in Nasarawa State, managed under a documented protocol, and processed at known weights for a predictable, traceable product.",
      "Our unit runs cattle, sheep and goats concurrently on managed pasture. Each species serves a distinct market: cattle for beef and dairy, Yankasa sheep for mutton, Red Sokoto goats for meat and skin. Breeds are selected for performance under Nigerian climate conditions — not for imported-species prestige.",
    ],
    cards: [
                    {
                      icon: Users,
                      title: "Three Species, One Integrated Operation",
                      sub: "Cattle, sheep and goats managed concurrently — different markets, shared infrastructure, single-source supply for buyers with multiple needs.",
                    },
                    {
                      icon: Leaf,
                      title: "Pasture on Managed Rotation",
                      sub: "Animals graze on rotated paddocks — not continuous open range. Pasture rest periods maintain grass quality and reduce internal parasite load.",
                    },
                    {
                      icon: ShieldCheck,
                      title: "Traceable from Birth to Dispatch",
                      sub: "Every animal has a health record from intake through dispatch. Vaccination dates, weight records and veterinary assessments are logged per head.",
                    },
                  ],
    chip: "Nasarawa State · 56 ha",
    float: [
                      { v: "1,300+", l: "Head of Stock" },
                      { v: "3", l: "Species" },
                    ],
  },
  breeds: {
    eyebrow: "What We Raise",
    heading: [
      "Three Species.",
      "Nigerian Breeds, Every One.",
    ],
  },
  husbandry: {
    eyebrow: "Animal Husbandry",
    heading: [
      (count: number) => `${countWord(count)} ${count === 1 ? "Practice" : "Practices"}.`,
      "Applied Daily.",
    ] as const,
    text: "Livestock quality is determined by the daily decisions made long before slaughter. These are the practices Kuyash follows — from breed intake to cold-chain dispatch.",
    system: "Pasture-based system",
    cadence: "Cadence",
  },
  products: {
    eyebrow: "What We Produce",
    heading: [
      (count: number) => `${countWord(count)} ${count === 1 ? "Product" : "Products"}.`,
      "One Traceable Source.",
    ] as const,
    all: "View All Products",
    enquire: "Enquire",
  },
  why: {
    eyebrow: "Why Kuyash",
    heading: [
      "Traceable Animals.",
      "Consistent Product.",
    ],
    receive: "What You Receive",
  },
  gallery: {
    eyebrow: "Inside the Farm",
    heading: "Life at the Livestock Unit",
  },
  closing: {
    eyebrow: "Ready to Order",
    heading: [
      "Premium Livestock.",
      "Direct From Nasarawa.",
    ],
    text: "Whether you are a household buyer, a butchery sourcing weekly supply, or a food processor looking for consistent bulk volumes — our team is ready to discuss your needs. Farm-to-table delivery across our service areas.",
    shop: "Shop Livestock Products",
    enquire: "Wholesale Enquiry",
  },
};
