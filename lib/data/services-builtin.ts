/**
 * The seven divisions' built-in pages (Phase 7 step 4, SP-5;
 * `product-docs/12_SERVICES_PROJECTS_SPEC.md`).
 *
 * One service template draws every `/services/<slug>` page. A published
 * back-office record fills it field by field; whatever the record leaves
 * empty comes from here. The copy is today's pages, shortened to the
 * template's blocks in the audit's voice (§6.8): no figures, no "premium",
 * "world-class", "ecosystem", "thriving", "cutting-edge", "IoT" or
 * "AI-powered", and no stats at all (the stats row shows only what staff
 * enter in a record).
 *
 * `category` is the shop category the division sells from by default. The
 * owner checks these; a record's own category wins. Divisions with nothing in
 * the shop have none and show an enquiry button instead.
 *
 * Photo places are keys in `lib/site-photos/places/`; staff can swap the
 * photograph for each place in the back office.
 */

export interface BuiltInStep {
  title: string;
  text: string;
}

export interface BuiltInItem {
  name: string;
  text: string;
  /** The item's photograph place. */
  place: string;
}

export interface BuiltInFaq {
  question: string;
  answer: string;
}

/** The page's metadata, as each page's layout set it before the template. */
export interface BuiltInMeta {
  title: string;
  description: string;
  ogDescription: string;
  twitterDescription: string;
  /** A share card from the site photographs, with its size. */
  shareCard?: { place: string; width: number; height: number };
}

export interface BuiltInService {
  slug: string;
  /** The h1 and the breadcrumb's last step. */
  title: string;
  /** One sentence under the h1. */
  summary: string;
  /** Default shop category slug, or null to offer an enquiry. */
  category: string | null;
  /** 3 to 5 plain sentences, no metrics. */
  steps: BuiltInStep[];
  /** What the division makes, shown when there is no shop category to list. */
  items: BuiltInItem[];
  faqs: BuiltInFaq[];
  photos: { hero: string };
  meta: BuiltInMeta;
}

/** Answers every division shares: how to buy, and how to buy in bulk. */
const BUY_IN_THE_SHOP: BuiltInFaq = {
  question: "How do I buy?",
  answer:
    "Add what you want to your cart in the shop and check out. The shop lists only what is in stock today.",
};

const BUY_IN_BULK: BuiltInFaq = {
  question: "Do you sell in bulk?",
  answer:
    "Yes. Businesses can apply for a wholesale account, or send us an enquiry saying what they need and how often.",
};

const ENQUIRE_TO_BUY: BuiltInFaq = {
  question: "How do I order?",
  answer:
    "Send us an enquiry with what you need, how much and where it should go, and we will reply with availability and a price.",
};

export const BUILT_IN_SERVICE_PAGES: BuiltInService[] = [
  {
    slug: "crop-vegetable-production",
    title: "Crop and vegetable production",
    summary: "We grow grains, vegetables and fruit on our land in Nasarawa State and sell them fresh from the farm.",
    category: "vegetables",
    steps: [
      {
        title: "Prepare the soil",
        text: "We test each block's soil before a season and improve it with lime, composted manure from our livestock and cover crops.",
      },
      {
        title: "Choose the seed",
        text: "We plant improved varieties chosen for disease resistance and for Nasarawa's climate, from certified seed and accredited nurseries.",
      },
      {
        title: "Plant and water",
        text: "Vegetables start in nursery trays and go out to mulched beds; drip lines water the vegetable and fruit blocks and carry their fertiliser.",
      },
      {
        title: "Look after the crop",
        text: "Field staff walk every block each week and deal with pests using beneficial insects first, then bio-pesticides, and synthetic sprays only as a last resort.",
      },
      {
        title: "Harvest and pack",
        text: "Each crop is picked when it is ready, then sorted, graded and packed in our packhouse on the farm.",
      },
    ],
    items: [
      { name: "Tomatoes", text: "Grown on drip-irrigated beds and picked ripe.", place: "services.crop-vegetable.crops.tomato" },
      { name: "Cucumbers", text: "A quick crop, picked young and crisp.", place: "services.crop-vegetable.crops.cucumber" },
      { name: "Bell peppers", text: "Red, yellow and green, for kitchens and food processors.", place: "services.crop-vegetable.crops.bell-pepper" },
      { name: "Maize", text: "Grown for grain, and as feed for our livestock.", place: "services.crop-vegetable.crops.maize" },
    ],
    faqs: [
      BUY_IN_THE_SHOP,
      {
        question: "Why is something I want not in the shop?",
        answer: "Each crop has its season. When a harvest comes in, it is added to the shop.",
      },
      BUY_IN_BULK,
    ],
    photos: { hero: "services.crop-vegetable.hero" },
    meta: {
      title: "Crop Production",
      description:
        "Kuyash grows a wide range of crops and vegetables using modern, sustainable farming practices in Nasarawa State, Nigeria.",
      ogDescription: "Fresh, sustainably grown crops and vegetables from Kuyash Integrated Farm.",
      twitterDescription: "Sustainably grown crops and vegetables from Kuyash Farm.",
    },
  },
  {
    slug: "fish-farming",
    title: "Fish farming",
    summary: "We raise catfish and tilapia in ponds and tanks on the farm, and sell them fresh.",
    category: "fishery",
    steps: [
      {
        title: "Prepare the ponds",
        text: "Before each cycle, ponds are cleaned, limed and filled, and tanks are cleaned and their filters set up.",
      },
      {
        title: "Stock the fingerlings",
        text: "Fingerlings come from certified hatcheries; each batch is checked for disease before it goes in.",
      },
      {
        title: "Feed and check the water",
        text: "The fish are fed several times a day, and the water is checked so that problems are caught early.",
      },
      {
        title: "Harvest and chill",
        text: "Fish are harvested at market size, chilled at once and handled hygienically on the way to you.",
      },
    ],
    items: [
      {
        name: "African catfish",
        text: "Raised in earthen and concrete ponds; firm, full-flavoured flesh.",
        place: "services.fish-farming.species.catfish.card",
      },
      {
        name: "Nile tilapia",
        text: "Raised in tanks and ponds; mild, lean white flesh.",
        place: "services.fish-farming.species.tilapia.card",
      },
    ],
    faqs: [
      BUY_IN_THE_SHOP,
      {
        question: "Do you sell live or processed fish?",
        answer: "Ask us. Send an enquiry saying what you need and we will tell you what we can supply.",
      },
      BUY_IN_BULK,
    ],
    photos: { hero: "services.fish-farming.hero" },
    meta: {
      title: "Fish Farming",
      description: "Sustainable aquaculture producing fresh tilapia, catfish and more year-round.",
      ogDescription: "Sustainable aquaculture producing fresh tilapia, catfish and more year-round.",
      twitterDescription: "Sustainable aquaculture producing fresh tilapia, catfish and more year-round.",
    },
  },
  {
    slug: "livestock",
    title: "Livestock",
    summary: "We raise cattle, sheep and goats on managed pasture in Nasarawa State, for meat and milk.",
    category: "dairy",
    steps: [
      {
        title: "Choose the breeds",
        text: "We keep breeds that do well in Nigerian conditions, such as Bunaji and Sokoto Gudali cattle, Yankasa sheep and Red Sokoto goats.",
      },
      {
        title: "Graze and house",
        text: "The animals graze managed pasture by day and return to ventilated paddocks at night; we rotate paddocks so the pasture recovers.",
      },
      {
        title: "Feed",
        text: "Grazing is the base; in the dry season we add locally sourced grain, groundnut cake, crop residues and mineral licks.",
      },
      {
        title: "Keep them healthy",
        text: "Vets check the animals on a schedule, vaccinations follow a fixed calendar, and a sick animal is isolated and treated at once.",
      },
      {
        title: "Harvest",
        text: "Animals are sold when they reach their target weight, handled calmly, and processed hygienically.",
      },
    ],
    items: [
      { name: "Beef", text: "From cattle raised on managed pasture.", place: "services.livestock.products.beef" },
      { name: "Mutton", text: "From our Yankasa sheep.", place: "services.livestock.products.mutton" },
      { name: "Goat meat", text: "From our Red Sokoto goats, raised on browse and pasture.", place: "services.livestock.products.goat-meat" },
      { name: "Milk", text: "Fresh milk from our cows when they are in milk; ask us about the season.", place: "services.livestock.products.dairy" },
    ],
    faqs: [
      BUY_IN_THE_SHOP,
      {
        question: "Can I buy a live animal?",
        answer: "Send us an enquiry saying which animal and how many, and we will tell you what is available.",
      },
      BUY_IN_BULK,
    ],
    photos: { hero: "services.livestock.hero" },
    meta: {
      title: "Livestock",
      description: "Raising healthy cattle, sheep and goats with modern animal husbandry practices.",
      ogDescription: "Raising healthy cattle, sheep and goats with modern animal husbandry practices.",
      twitterDescription: "Raising healthy cattle, sheep and goats with modern animal husbandry practices.",
      shareCard: { place: "services.livestock.share-card", width: 1920, height: 1280 },
    },
  },
  {
    slug: "poultry",
    title: "Poultry",
    summary: "We raise broilers, laying hens and guinea fowl, and sell the birds and their eggs fresh.",
    category: "poultry",
    steps: [
      {
        title: "Start with healthy chicks",
        text: "Every flock begins with day-old chicks from licensed hatcheries, chosen for health and growth in Nigerian conditions.",
      },
      {
        title: "House and feed",
        text: "Birds live in ventilated deep-litter pens and eat feed we mix on the farm from local grain.",
      },
      {
        title: "Keep the flock healthy",
        text: "Vets check the flocks regularly, vaccinations run to schedule, and any sign of illness is dealt with straight away.",
      },
      {
        title: "Harvest and pack",
        text: "Birds are processed hygienically and chilled; eggs are collected every day, checked, graded and packed.",
      },
    ],
    items: [
      { name: "Broiler chicken", text: "Live or dressed, raised in our own houses.", place: "services.poultry.products.broiler" },
      { name: "Table eggs", text: "Collected every day, checked and graded before they leave.", place: "services.poultry.products.eggs" },
      { name: "Guinea fowl", text: "A lean bird, raised semi-free range.", place: "services.poultry.products.guinea-fowl" },
    ],
    faqs: [
      {
        question: "Do you sell live birds or dressed birds only?",
        answer:
          "Both: live birds for buyers who process their own, and dressed birds, chilled and ready for retail or food service. Tell us which you want when you order.",
      },
      {
        question: "Are your birds given antibiotics?",
        answer:
          "We do not use antibiotics to make birds grow. A vet prescribes them only to treat illness, and the withdrawal period is kept before birds are sold.",
      },
      {
        question: "How do you deliver?",
        answer:
          "Processed birds and eggs travel chilled. Delivery areas and fees are shown at checkout; send us an enquiry if your area is not listed.",
      },
      BUY_IN_BULK,
    ],
    photos: { hero: "services.poultry.hero.feature" },
    meta: {
      title: "Poultry Farming",
      description:
        "Kuyash raises healthy chickens and poultry using modern, hygienic farming practices to supply fresh, quality poultry products across Nigeria.",
      ogDescription: "Fresh, quality poultry products from Kuyash Integrated Farm, Nasarawa State, Nigeria.",
      twitterDescription: "Quality poultry products from Kuyash Farm.",
    },
  },
  {
    slug: "palm-oil-production",
    title: "Palm oil production",
    summary: "We grow oil palm, buy fruit from local outgrowers, and mill it into palm oil and palm kernel products.",
    category: null,
    steps: [
      {
        title: "Nursery and planting",
        text: "Soil tests guide the fertiliser plan, and seedlings grow in our nursery before they are planted out.",
      },
      {
        title: "Look after the plantation",
        text: "Pruning, fertiliser and pest control keep the palms healthy all year.",
      },
      {
        title: "Harvest the bunches",
        text: "Bunches are cut when ripe and taken to the mill quickly, which keeps the oil's quality.",
      },
      {
        title: "Mill the oil",
        text: "The fruit is sterilised, stripped and pressed, and the oil is clarified, dried and stored.",
      },
      {
        title: "Recover the kernels",
        text: "Kernels are cracked out of the pressed fruit and sold whole or pressed for kernel oil; the cake is sold as feed.",
      },
    ],
    items: [
      {
        name: "Crude palm oil",
        text: "Pressed from fresh palm fruit, for food processing and industry.",
        place: "services.palm-oil.products.cpo",
      },
      {
        name: "Palm kernel",
        text: "The seed of the fruit, sold whole to crushers or pressed on the farm.",
        place: "services.palm-oil.products.palm-kernel",
      },
      {
        name: "Palm kernel oil",
        text: "Lighter than palm oil, for food manufacturing and personal care.",
        place: "services.palm-oil.products.pko",
      },
    ],
    faqs: [
      ENQUIRE_TO_BUY,
      {
        question: "Do you sell in bulk to businesses?",
        answer: "Yes. Palm oil and kernel products are sold in bulk to commercial buyers; send us an enquiry.",
      },
    ],
    photos: { hero: "services.palm-oil.hero" },
    meta: {
      title: "Palm Oil Production",
      description: "Processing fresh palm fruit into high-quality crude palm oil for food and industry.",
      ogDescription: "Processing fresh palm fruit into high-quality crude palm oil for food and industry.",
      twitterDescription: "Processing fresh palm fruit into high-quality crude palm oil for food and industry.",
    },
  },
  {
    slug: "groundnut-oil-production",
    title: "Groundnut oil production",
    summary: "We cold-press groundnuts from our farm into oil, with no solvents, no heat treatment and no additives.",
    category: null,
    steps: [
      {
        title: "Sort and clean",
        text: "Only mature, even groundnuts go on the line; foreign matter and damaged or mouldy kernels are taken out first.",
      },
      {
        title: "Cold-press",
        text: "The oil is pressed out mechanically, without heat or solvents, which keeps its natural flavour.",
      },
      {
        title: "Filter",
        text: "The oil is filtered clear, with no bleaching or chemical clarifiers.",
      },
      {
        title: "Test and pack",
        text: "Each batch is tested before it is sealed in food-grade containers marked with a batch number.",
      },
    ],
    items: [
      {
        name: "Cold-pressed groundnut oil",
        text: "Unrefined oil for cooking, for homes and businesses.",
        place: "services.groundnut-oil.product",
      },
    ],
    faqs: [
      ENQUIRE_TO_BUY,
      {
        question: "Can businesses buy in bulk?",
        answer: "Yes. Send us an enquiry with the quantity and how often you need it.",
      },
    ],
    photos: { hero: "services.groundnut-oil.hero" },
    meta: {
      title: "Groundnut Oil Production",
      description: "From farm to bottle, Kuyash Integrated Farm presses its own groundnuts into pure, natural oil for families and businesses.",
      ogDescription: "Pure, natural, nutritious groundnut oil. Cold-pressed and carefully processed from trusted local farms.",
      twitterDescription: "Pure, natural, nutritious groundnut oil, cold-pressed at Kuyash Integrated Farm.",
      shareCard: { place: "services.groundnut-oil.share-card", width: 1200, height: 630 },
    },
  },
  {
    slug: "paper-crate-manufacturing",
    title: "Paper crate manufacturing",
    summary: "We turn waste paper into moulded egg crates for poultry farms, egg distributors and retailers.",
    category: null,
    steps: [
      { title: "Collect paper", text: "Waste paper is collected and sorted." },
      { title: "Pulp", text: "The paper is soaked and beaten into pulp." },
      { title: "Mould", text: "The pulp is pressed into crate moulds." },
      { title: "Dry", text: "The wet crates are dried until they are firm." },
      { title: "Pack", text: "Finished crates are checked, stacked and packed for delivery." },
    ],
    items: [
      { name: "Standard egg trays", text: "Our everyday tray for farms and distributors.", place: "services.paper-crate.products.standard" },
      { name: "Large egg trays", text: "For larger eggs.", place: "services.paper-crate.products.large" },
      { name: "Stackable trays", text: "Trays that stack firmly for transport.", place: "services.paper-crate.products.stackable" },
      { name: "Custom designs", text: "Made to order; tell us what you need.", place: "services.paper-crate.products.custom" },
    ],
    faqs: [
      ENQUIRE_TO_BUY,
      {
        question: "Who buys your crates?",
        answer: "Poultry farms, egg distributors, wholesale buyers and retailers. We supply one-off and regular orders.",
      },
    ],
    photos: { hero: "services.paper-crate.hero" },
    meta: {
      title: "Paper Crate Manufacturing",
      description:
        "Kuyash Paper Crate Manufacturing turns waste paper into paper crates that keep eggs safe, fresh and well-presented.",
      ogDescription: "Egg crates made from waste paper by Kuyash Integrated Farm, Nasarawa State, Nigeria.",
      twitterDescription: "Egg crates made from waste paper by Kuyash Farm.",
    },
  },
];

const BY_SLUG = new Map(BUILT_IN_SERVICE_PAGES.map((page) => [page.slug, page]));

/** The built-in page for a slug, or undefined for one that is not built in. */
export function builtInService(slug: string): BuiltInService | undefined {
  return BY_SLUG.get(slug);
}
