/**
 * Application-wide constants and configuration
 */

export const SITE_CONFIG = {
  name: "Kuyash Farms",
  /** For legal pages, and wherever the registration number is shown. */
  legalName: "Kuyash Integrated Farm",
  tagline: "Farming for a future",
  description:
    "Cultivating a sustainable future through innovative agriculture and empowering rural communities.",
} as const;

/**
 * Social accounts, and only the ones that exist.
 *
 * The footer rendered four icons — Instagram, Facebook, YouTube, WhatsApp —
 * every one of them `href="#"`. A link that goes nowhere is worse than an
 * absent one: it is a promise the site does not keep, and the visitor who
 * clicks it has learnt something about how carefully the rest was built.
 *
 * Fill an entry in and its icon appears. Leave it empty and it does not.
 */
export const SOCIAL_LINKS: { instagram?: string; facebook?: string; youtube?: string; whatsapp?: string } =
  {
    // instagram: "https://instagram.com/kuyashfarm",
    // facebook: "https://facebook.com/kuyashfarm",
    // youtube: "https://youtube.com/@kuyashfarm",
    // whatsapp: "https://wa.me/234XXXXXXXXXX",
  };


export const SERVICES = [
  {
    id: 1,
    title: "Crop Production",
    description: "Growing crops and fresh vegetables using sustainable farming methods.",
    slug: "crop-vegetable-production",
  },
  {
    id: 2,
    title: "Fisheries & Aquaculture",
    description: "Sustainable catfish and tilapia production from well-managed ponds and systems.",
    slug: "fish-farming",
  },
  {
    id: 3,
    title: "Livestock",
    description: "Raising healthy cattle, sheep and goats with modern animal husbandry practices.",
    slug: "livestock",
  },
  {
    id: 4,
    title: "Poultry",
    description: "Commercial poultry production with high management standards for eggs and broilers.",
    slug: "poultry",
  },
  {
    id: 5,
    title: "Palm Oil Production",
    description: "Processing fresh palm fruit into high-quality crude palm oil for food and industry.",
    slug: "palm-oil-production",
  },
  {
    id: 6,
    title: "Groundnut Oil Production",
    description: "Cold-pressed groundnut oil — pure, natural and nutritious — for homes and businesses.",
    slug: "groundnut-oil-production",
  },
  {
    id: 7,
    title: "Paper Crate Manufacturing",
    description: "Quality molded-paper egg crates for poultry farms, distributors and retailers across the egg supply chain.",
    slug: "paper-crate-manufacturing",
  },
] as const;


/** One destination in the header or footer. */
export interface NavLink {
  label: string;
  href: string;
  /**
   * A path whose sub-pages also belong to this link's section, e.g. every
   * `/shop/...` page belongs to Shop. Only marks the section, never "page".
   */
  section?: string;
}

/**
 * A top-level header entry: a link, or a menu of links.
 *
 * Two menu items are filled in from the showcase records at render time:
 * `"divisions"`, the services under `NAV_SERVICES_HEADING`, and `"projects"`,
 * the projects under `NAV_PROJECTS_HEADING`. Both fall back to the built-in
 * lists when nothing is published (`navLinks` in `lib/showcase.ts`).
 */
export type NavEntry =
  | NavLink
  | {
      label: string;
      /** One line under the menu's name at the top of its panel. */
      description?: string;
      items: readonly (NavLink | "divisions" | "projects")[];
    };

/**
 * Primary navigation (Phase 7 step 3, HN-3; spec 22, LK-1):
 * Shop · Our work · Academy · For businesses · About. The cart and the
 * account sit on the right, outside this list.
 *
 * Spec 22 brought back DESIGN's "Our work" menu, with the divisions under
 * "Our services" and the projects under "Coming soon", in place of "What we
 * grow" and the projects under About. Shop opens the one shop page (A4 UX-14).
 */
export const NAV_LINKS: readonly NavEntry[] = [
  { label: "Shop", href: "/shop", section: "/shop" },
  { label: "Our work", description: "What Kuyash grows, raises and builds.", items: ["divisions", "projects"] },
  { label: "Academy", href: "/academy", section: "/academy" },
  {
    label: "For businesses",
    description: "Buy in bulk, or sell our produce in your area.",
    items: [
      { label: "Buy wholesale", href: "/become-wholesaler" },
      { label: "Become a distributor", href: "/become-distributor" },
    ],
  },
  {
    label: "About",
    description: "Our story, our blog and how to reach us.",
    items: [
      { label: "Our story", href: "/about" },
      { label: "Blog", href: "/blog", section: "/blog" },
      { label: "Contact", href: "/contact" },
    ],
  },
];

/** The headings inside the "Our work" menu, in the header and the footer. */
export const NAV_SERVICES_HEADING = "Our services";
export const NAV_PROJECTS_HEADING = "Coming soon";

// FARM_CATEGORIES and PRODUCTS lived here. Both are gone: the catalogue is now
// served from the database via /api/v1/categories/ and /api/v1/products/.
//
// Keeping a copy in the bundle meant the shop advertised whatever was hardcoded
// at build time — deactivate a product in the back office and the storefront
// kept selling it, at whatever price the constant said. The bulk tiers here
// were also the source of the pricing bug in audit §3.7.

