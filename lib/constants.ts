/**
 * Application-wide constants and configuration
 */

export const SITE_CONFIG = {
  name: "Kuyash Integrated Farm",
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
    description: "Growing premium-quality crops and fresh vegetables using sustainable farming methods.",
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


/**
 * Primary navigation — DESIGN's set (ejirocastro/kuyashfarm).
 *
 * "Our Work" renders as the services/projects mega-menu on desktop and an
 * accordion on mobile, so its href is only a fallback. DESIGN pointed it at
 * `#our-work`, which no section carries; `#services` is the homepage section
 * with the same content, and `tests/navigation.test.tsx` requires every anchor
 * to have a target. There is no Shop entry: the hero's primary call to action
 * leads to the catalogue, which the same test guards.
 */
export const NAV_LINKS = [
  { label: "Our Work", href: "#services" },
  { label: "About Us", href: "/about" },
  { label: "Blog", href: "/blog" },
  { label: "Academy", href: "/academy" },
] as const;

// FARM_CATEGORIES and PRODUCTS lived here. Both are gone: the catalogue is now
// served from the database via /api/v1/categories/ and /api/v1/products/.
//
// Keeping a copy in the bundle meant the shop advertised whatever was hardcoded
// at build time — deactivate a product in the back office and the storefront
// kept selling it, at whatever price the constant said. The bulk tiers here
// were also the source of the pricing bug in audit §3.7.

