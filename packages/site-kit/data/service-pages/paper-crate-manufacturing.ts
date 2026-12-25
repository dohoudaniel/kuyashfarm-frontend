/**
 * The Paper crate manufacturing page (`/services/paper-crate-manufacturing`):
 * every word and figure on it that no back-office record fills.
 *
 * Ejiro's text, word for word, figures and claims included (owner's decision,
 * 25 December 2026; see `./index.ts`). Correct a figure here and the page
 * follows; nothing in the markup repeats one.
 */

import { Handshake, Leaf, Package, Recycle, ShieldCheck } from "lucide-react";

export const PRODUCTS: { label: string; sub: string; place: string; image?: string | null }[] = [
  {
    label: "Standard Egg Trays",
    sub: "30 Eggs",
    place: "services.paper-crate.products.standard",
  },
  {
    label: "Large Egg Trays",
    sub: "Tray / Flat",
    place: "services.paper-crate.products.large",
  },
  {
    label: "Stackable Trays",
    sub: "60 Eggs",
    place: "services.paper-crate.products.stackable",
  },
  {
    label: "Custom Designs",
    sub: "Available on Request",
    place: "services.paper-crate.products.custom",
  },
];

export const PROCESS_STEPS: { num: string; label: string; place: string; text?: string }[] = [
  {
    num: "1",
    label: "Recycled Paper",
    place: "services.paper-crate.process.recycled-paper",
  },
  {
    num: "2",
    label: "Pulping",
    place: "services.paper-crate.process.pulping",
  },
  {
    num: "3",
    label: "Moulding",
    place: "services.paper-crate.process.moulding",
  },
  {
    num: "4",
    label: "Drying",
    place: "services.paper-crate.process.drying",
  },
  {
    num: "5",
    label: "Finished Crates",
    place: "services.paper-crate.process.finished",
  },
];

export const SERVE_SEGMENTS = [
  {
    label: "Poultry Farms",
    place: "services.paper-crate.serve.poultry-farms",
  },
  {
    label: "Egg Distributors",
    place: "services.paper-crate.serve.distributors",
  },
  {
    label: "Wholesale Buyers",
    place: "services.paper-crate.serve.wholesale",
  },
  {
    label: "Retailers",
    place: "services.paper-crate.serve.retailers",
  },
];

export const WHY_VALUES = [
  { icon: ShieldCheck, label: "Premium Quality" },
  { icon: Package,     label: "Reliable Supply" },
  { icon: Recycle,     label: "Eco-Conscious Solutions" },
  { icon: Handshake,   label: "Long-Term Partnership" },
];

/** The page's words, section by section. */
export const copy = {
  hero: {
    badge: {
      value: "30-egg",
      label: "Standard Tray",
    },
    chip: "100% Recycled Paper",
    eyebrow: "Paper Crate Manufacturing · Kuyash Integrated Farm Ltd",
    title: [
      "Protecting Every Egg.",
      "Packaging a Better Future.",
    ],
    lead: "We manufacture quality molded-paper egg crates designed to support poultry farms, egg distributors, and businesses across the egg supply chain.",
    explore: "Explore Our Products",
    quote: "Request a Bulk Quote",
    trust: [
                    { icon: Leaf,        label: "Made from 100% Recycled Paper" },
                    { icon: ShieldCheck, label: "30-egg standard tray fit" },
                    { icon: Package,     label: "Bulk supply, Nasarawa + nationwide" },
                  ],
  },
  about: {
    eyebrow: "About Kuyash",
    heading: "A Modern Manufacturing Solution for the Egg Industry",
    text: "Kuyash Paper Crate Manufacturing is a dedicated department of Kuyash Integrated Farm Ltd, producing high-quality paper crates that keep eggs safe, fresh and well-presented. Turning waste paper into reliable packaging at scale.",
    more: "Learn More About Us",
    card: {
      title: "Sustainable Packaging",
      text: "Turning recycled paper into reliable packaging for a greener tomorrow.",
    },
  },
  process: {
    eyebrow: "Our Process",
    heading: "From Paper to Premium Egg Crates",
    text: "A streamlined, efficient process that guarantees strength, quality and consistency in every crate — from raw material intake to finished product.",
    more: "Discover Our Process",
    region: "Production process steps",
  },
  products: {
    eyebrow: "Our Products",
    heading: "High-Quality Paper Egg Crates",
    text: "Durable, reliable and cost-effective egg crates for farms, distributors and retailers — in standard and custom configurations.",
    all: "View All Products",
  },
  why: {
    eyebrow: "Why Choose Kuyash",
    heading: "Your Trusted Partner in Paper Packaging",
    text: "We combine innovation, quality and sustainability to deliver packaging solutions you can rely on.",
    partner: "Partner With Us",
  },
  serve: {
    eyebrow: "Who We Serve",
    heading: "Supporting Growth Across the Egg Industry",
    text: "We supply poultry farms, egg distributors, wholesalers and retailers with crates built to protect product and present it well at every point of the supply chain.",
  },
  closing: {
    heading: "Ready to Place a Bulk Order?",
    text: "Contact our team today for a competitive quote and reliable supply.",
    contact: "Contact Us",
  },
};
