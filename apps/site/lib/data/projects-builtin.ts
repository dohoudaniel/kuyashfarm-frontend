/**
 * The four projects' built-in content (SP-5, spec 12).
 *
 * A project page with no published record shows this; a published record
 * wins field by field (title, summary, status, target, steps, FAQs). The text
 * is cut down from the old hand-built pages into the template's blocks, in
 * the audit's voice (§6.8): what is planned, in plain words. No figures, and
 * no customer claims, because none of these is open yet.
 *
 * Statuses are from the old pages' badges and are for the owner to confirm in
 * Admin › Website. No targets: "Est. 2026" was out of date.
 *
 * Photographs are places (`lib/site-photos/places/`), so staff can change
 * them; the hero is decorative behind the title, so its alt text is used only
 * by the share card.
 */

import type { ProjectStatus } from "@kuyash/api/showcase";

export interface BuiltInProject {
  slug: string;
  /** Sentence case; the page's h1 and the index card's name. */
  title: string;
  /** One sentence, under the h1. */
  summary: string;
  status: ProjectStatus;
  /** Free text such as "Late 2027"; empty until staff set one. */
  target: string;
  /** "What it is": short paragraphs. */
  whatItIs: string[];
  /** "The plan": three to five steps. */
  steps: { title: string; text: string }[];
  /** "Why it matters": one plain sentence each. */
  whyItMatters: string[];
  faqs: { question: string; answer: string }[];
  photos: { hero: string; shareCard: string; whatItIs?: string };
  /** The page's metadata, as the old layouts had it (claims taken out). */
  meta: { title: string; description: string; ogDescription: string; twitterDescription: string };
}

export const BUILT_IN_PROJECT_CONTENT: BuiltInProject[] = [
  {
    slug: "palm-oil-refinery",
    title: "Palm oil refinery",
    summary:
      "We plan to refine crude palm oil from our own plantation and from local growers into cooking oil and other products.",
    status: "PLANNING",
    target: "",
    whatItIs: [
      "The refinery will clean crude palm oil into refined cooking oil, with palm stearin and other by-products for soap and industrial use.",
      "It is part of the integrated farm: our plantation and nearby growers supply the fruit, and the refinery adds value close to where it grows.",
    ],
    steps: [
      { title: "Fresh fruit bunches", text: "Fruit comes from our plantation and from local growers, and is processed soon after harvest." },
      { title: "Crude palm oil", text: "The fruit is sterilised, stripped and pressed, and the crude oil is clarified and dried." },
      { title: "Degumming and bleaching", text: "Gums, colour and trace metals are taken out, so the oil is clean and pale." },
      { title: "Deodorising", text: "Steam under vacuum removes the free fatty acids and the smell, giving refined oil." },
      { title: "Splitting and packing", text: "The oil is split into liquid olein for cooking and solid stearin for margarine and soap, then tested and packed." },
    ],
    whyItMatters: [
      "More of the value of palm fruit stays in the area, instead of leaving as crude oil.",
      "Local growers get a steady buyer for their fruit.",
      "Refined cooking oil made nearby, for Nigerian kitchens and food businesses.",
      "Work for people who live around the farm.",
    ],
    faqs: [
      { question: "What stage is the refinery at?", answer: "We are planning it: the design, the equipment and the partners. We will update this page as each stage starts." },
      { question: "What will the refinery produce?", answer: "Refined palm oil for cooking and for food businesses, and palm stearin and other by-products for soap and industrial use." },
      { question: "Will you buy fruit from independent farmers?", answer: "That is the plan. Besides our own plantation, we intend to buy from local growers. Talk to us if you would like to supply fruit." },
      { question: "How can I invest or partner with the project?", answer: "We welcome investors, equipment suppliers and buyers. Send us a message through the contact page." },
    ],
    photos: {
      hero: "projects.palm-oil-refinery.hero",
      shareCard: "projects.palm-oil-refinery.share-card",
      whatItIs: "projects.palm-oil-refinery.sustainability",
    },
    meta: {
      title: "Palm Oil Refinery",
      description: "Kuyash is developing a palm oil refinery to process and add value to palm produce, strengthening local supply chains across Nigeria.",
      ogDescription: "Developing local palm oil processing capacity to turn palm produce into dependable, value-added products for Nigerian markets.",
      twitterDescription: "Developing local palm oil processing capacity in Nigeria.",
    },
  },
  {
    slug: "water-factory",
    title: "Water factory",
    summary: "We are building a plant to purify and bottle drinking water for homes, businesses and communities near the farm.",
    status: "BUILDING",
    target: "",
    whatItIs: [
      "A water treatment and bottling plant on the farm. It will filter and purify water, then bottle it for sale.",
      "It is part of the integrated farm, alongside our crops and livestock.",
    ],
    steps: [
      { title: "Water intake", text: "Raw water is drawn from the source and held for treatment." },
      { title: "Filtration", text: "Sand and carbon filters take out particles, smells and many chemicals." },
      { title: "Purification", text: "Reverse osmosis and ultraviolet light remove dissolved salts and kill germs." },
      { title: "Mineral balance", text: "Minerals are added back so the water tastes right." },
      { title: "Bottling and checks", text: "The water is bottled, sealed and checked batch by batch before it leaves." },
    ],
    whyItMatters: [
      "Safe drinking water made close to the homes and businesses that use it.",
      "Bulk supply for hotels, restaurants and offices nearby.",
      "Work for people who live around the farm.",
    ],
    faqs: [
      { question: "What stage is the water factory at?", answer: "We are building it, starting with the infrastructure. We will update this page as it moves on." },
      { question: "What will it sell?", answer: "Bottled drinking water in several sizes, and bulk supply for hotels, restaurants and offices." },
      { question: "Can I order in bulk?", answer: "Not yet. Send us a message through the contact page and we will tell you when orders open." },
    ],
    photos: {
      hero: "projects.water-factory.hero",
      shareCard: "projects.water-factory.share-card",
    },
    meta: {
      title: "Water Factory",
      description: "Kuyash is developing a water refinery to produce safe drinking water for homes, businesses and communities across Nigeria.",
      ogDescription: "Safe drinking water, to be produced locally for Nigerian homes, businesses and communities.",
      twitterDescription: "Safe drinking water, to be produced locally for Nigerian communities.",
    },
  },
  {
    slug: "soap-tissue-factory",
    title: "Soap and tissue factory",
    summary:
      "We plan to make soap and tissue products, such as toilet rolls, facial tissue and kitchen towels, for homes and businesses in Nigeria.",
    status: "PLANNING",
    target: "",
    whatItIs: [
      "A factory with two lines under one roof: one for soap and one for tissue.",
      "The soap line is planned to use palm kernel oil, which links it to the palm side of the farm.",
    ],
    steps: [
      { title: "Raw materials", text: "Oils, caustic soda and fragrance for the soap, and pulp for the tissue, are checked on arrival." },
      { title: "Making the soap", text: "The oils react with caustic soda until the soap is neutral, and the glycerin is recovered." },
      { title: "Forming the tissue", text: "Pulp is spread into a thin sheet, dried and creped for softness." },
      { title: "Finishing", text: "Soap is cut, stamped and cooled; tissue is embossed, perforated and rolled." },
      { title: "Checks and packing", text: "Each batch is checked, labelled with a batch code and packed for wholesalers and shops." },
    ],
    whyItMatters: [
      "Everyday soap and tissue made in Nigeria, closer to the people who buy them.",
      "Palm kernel oil from the area gets a local use.",
      "Work for people who live around the farm.",
    ],
    faqs: [
      { question: "When will the factory open?", answer: "We are still planning it. We will update this page as each stage starts." },
      { question: "What will it make?", answer: "Bar soap, toilet tissue, facial tissue and kitchen towels." },
      { question: "Can I stock your products?", answer: "Not yet. Send us a message through the contact page and we will let you know when they are available." },
    ],
    photos: {
      hero: "projects.soap-tissue.hero",
      shareCard: "projects.soap-tissue.share-card",
    },
    meta: {
      title: "Soap & Tissue Factory",
      description: "Kuyash is planning a factory to make soap and tissue products for homes and businesses across Nigeria.",
      ogDescription: "Soap and tissue products, to be made in Nigeria.",
      twitterDescription: "Soap and tissue products, planned to be made locally in Nigeria.",
    },
  },
  {
    slug: "slaughter-house",
    title: "Slaughter house",
    summary:
      "We are designing a slaughter house and meat processing unit, so meat from our farm and local suppliers is handled cleanly and kept cold from farm to market.",
    status: "DESIGN",
    target: "",
    whatItIs: [
      "A slaughter house and meat processing unit beside our livestock and poultry, with cold storage and refrigerated delivery.",
      "It links the animals we raise to the buyers who need meat: wholesalers, shops, hotels, restaurants and caterers.",
    ],
    steps: [
      { title: "Inspection on arrival", text: "A vet inspects every animal before slaughter. Sick or injured animals are set aside." },
      { title: "Halal slaughter", text: "Slaughter follows halal rites and is carried out by a trained operator." },
      { title: "Dressing", text: "Carcasses are skinned and dressed on an overhead rail, with the organs kept for inspection." },
      { title: "Inspection after slaughter", text: "A vet checks every carcass and its organs before it is passed. Anything condemned is disposed of under the veterinary rules." },
      { title: "Chilling, cutting and dispatch", text: "Passed carcasses go into cold storage, are cut and packed with batch codes, and leave in refrigerated vehicles." },
    ],
    whyItMatters: [
      "Meat that is inspected, handled cleanly and kept cold is safer for the people who eat it.",
      "Our animals, and those of local farmers, get a nearby place to be processed.",
      "Hotels, shops and caterers can buy from one source they can trace.",
      "Work for people who live around the farm.",
    ],
    faqs: [
      { question: "When will the slaughter house open?", answer: "It is at the design stage. We will update this page as building starts." },
      { question: "Will slaughter be halal?", answer: "Yes. We plan for every animal to be slaughtered under halal rites." },
      { question: "Which animals will it process?", answer: "Cattle, sheep, goats and poultry, from our farm and from local suppliers." },
      { question: "How can I order in bulk or partner with you?", answer: "Send us a message through the contact page and tell us what you need." },
    ],
    photos: {
      hero: "projects.slaughter-house.hero",
      shareCard: "projects.slaughter-house.share-card",
      whatItIs: "projects.slaughter-house.facility",
    },
    meta: {
      title: "Slaughterhouse & Meat Processing",
      description: "Kuyash Integrated Farm is developing a slaughterhouse and meat processing facility for safe, hygienic and reliable meat supply across Nigeria.",
      ogDescription: "A planned meat processing facility for safe, hygienic and reliable supply, from our farms to your table.",
      twitterDescription: "A planned meat processing facility, from farm to market.",
    },
  },
];

const BY_SLUG = new Map(BUILT_IN_PROJECT_CONTENT.map((project) => [project.slug, project]));

export function builtInProject(slug: string): BuiltInProject | undefined {
  return BY_SLUG.get(slug);
}
