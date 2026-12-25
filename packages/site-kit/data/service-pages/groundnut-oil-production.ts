/**
 * The Groundnut oil production page (`/services/groundnut-oil-production`):
 * every word and figure on it that no back-office record fills.
 *
 * Ejiro's text, word for word, figures and claims included (owner's decision,
 * 25 December 2026; see `./index.ts`). Correct a figure here and the page
 * follows; nothing in the markup repeats one.
 */

import { countWord } from "./words";
import { FlaskConical, Layers, PackageCheck, Thermometer } from "lucide-react";

export const PROCESS_STEPS = [
  {
    num: "01",
    label: "Sorting & Cleaning",
    icon: Layers,
    desc: "Only mature, uniform groundnuts sourced from our farm enter the line. Foreign matter, shrivelled kernels and aflatoxin-risk batches are removed before processing begins.",
  },
  {
    num: "02",
    label: "Cold-Press Extraction",
    icon: Thermometer,
    desc: "Mechanical cold-pressing extracts oil without heat or solvents — preserving natural flavour compounds, vitamin E and polyunsaturated fatty acids that high-heat refining destroys.",
  },
  {
    num: "03",
    label: "Natural Filtration",
    icon: FlaskConical,
    desc: "Oil is passed through gravity and pressure filters to achieve clarity and remove fine particulates. No bleaching earth, deodorising chemicals or artificial clarifiers are used.",
  },
  {
    num: "04",
    label: "Lab-Tested Packaging",
    icon: PackageCheck,
    desc: "Each batch is tested for free fatty acid content, peroxide value, moisture and colour before sealing in food-grade containers. Batch numbers are printed on every unit.",
  },
];

export const SPECS = [
  { label: "Extraction method", value: "Cold-press mechanical" },
  { label: "FFA content", value: "< 0.5%" },
  { label: "Peroxide value", value: "< 2 meq O₂/kg" },
  { label: "Moisture", value: "< 0.1%" },
  { label: "Smoke point", value: "~232 °C" },
  { label: "Shelf life", value: "18 months sealed" },
];

/** The page's words, section by section. */
export const copy = {
  hero: {
    side: "Kuyash · Nasarawa State",
    eyebrow: "Cold-Press Production",
    title: [
      "Groundnut Oil.",
      "Nothing Else.",
    ],
    lead: "Cold-pressed from farm-grown groundnuts. No solvents, no heat treatment, no additives. Every bottle carries a batch number traceable to the nuts it was pressed from.",
    enquire: "Request Wholesale Pricing",
    process: "See How It's Made",
  },
  process: {
    eyebrow: "How It's Made",
    heading: [
      (count: number) => `${countWord(count)} ${count === 1 ? "step" : "steps"} from`,
      "groundnut to bottle.",
    ] as const,
  },
  product: {
    badge: "Cold-Pressed · Additive-Free · Batch-Traced",
    eyebrow: "The Product",
    heading: [
      "Pure Goodness.",
      "Real Value.",
    ],
    text: [
      "Most groundnut oil on the Nigerian market is solvent-extracted and refined with high heat — a process that strips flavour and degrades nutrients to extend shelf life. Ours isn't.",
      "Cold-pressing keeps the natural nutty aroma, vitamin E content and healthy fat profile intact. It costs more to make and it shows in the taste.",
    ],
    checklist: [
                    "No solvent extraction — purely mechanical",
                    "No bleaching, deodorising or hydrogenation",
                    "No preservatives or artificial additives",
                    "SON-compliant facility, batch-tested output",
                    "Available in 1L, 5L, 25L and drum quantities",
                  ],
  },
  quality: {
    eyebrow: "Quality Standards",
    heading: "How We Guarantee Purity",
    cards: [
                    {
                      badge: "SON Certified",
                      title: "Standards Organisation of Nigeria",
                      desc: "Our production process and product specifications comply with SON quality standards for edible vegetable oils.",
                    },
                    {
                      badge: "Cold-Press Only",
                      title: "No Heat. No Solvents.",
                      desc: "Mechanical pressing without chemicals or high heat. Natural nutrients and flavour compounds are preserved.",
                    },
                    {
                      badge: "Lab Tested",
                      title: "Every Batch Tested",
                      desc: "FFA content, peroxide value, moisture and colour checked before packaging. Certificates available on request.",
                    },
                    {
                      badge: "Zero Additives",
                      title: "Additive-Free",
                      desc: "No preservatives, colourants or flavour enhancers. Pure groundnut oil from our farm to your facility.",
                    },
                    {
                      badge: "GMP Compliant",
                      title: "Hygienic Facility",
                      desc: "Good Manufacturing Practice guidelines for food safety, hygiene and traceability throughout production.",
                    },
                    {
                      badge: "Known Origins",
                      title: "Traceable Sourcing",
                      desc: "Every batch traced to our farm or verified partner farms, with batch numbers printed on every unit.",
                    },
                  ],
  },
  certificate: {
    eyebrow: "For Buyers",
    heading: "Need a Certificate of Analysis?",
    text: "We provide batch test reports for all commercial orders on request. Contact us with your order reference.",
    request: "Request a CoA",
  },
  packaging: {
    title: "Packaging Options",
    sizes: [
                        { size: "1 L", use: "Retail / household" },
                        { size: "5 L",   use: "Small commercial kitchen" },
                        { size: "25 L",  use: "Food service & bakeries" },
                        { size: "Drum",  use: "Industrial / bulk orders" },
                      ],
  },
  closing: {
    eyebrow: "Wholesale & Partnership",
    heading: [
      "Looking for a reliable",
      "cooking oil supplier?",
    ],
    text: "We supply cold-pressed groundnut oil to restaurants, food manufacturers, bakeries and distributors across Nigeria. Volume pricing and regular supply contracts available.",
    enquire: "Talk to Our Sales Team",
    shop: "Browse the Shop",
  },
};
