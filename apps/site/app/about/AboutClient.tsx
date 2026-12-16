/**
 * The about page's body, after DESIGN's page (owner, 16 December 2026,
 * replacing AB-7's trimmed version), in the design system's tokens and
 * sentence case. Blocks, in order:
 *
 * 1. hero: the cream split with the `h1`, a lead, two actions and the stat
 *    row. The header stays solid over it (`/about` is not in
 *    `opensOnDarkHero`): DESIGN's transparent header is unreadable on cream;
 * 2. our story, naming the farm through the farm facts;
 * 3. what we do: four photograph cards beside a tall photograph;
 * 4. our purpose: vision and mission;
 * 5. our approach: grow, process, deliver;
 * 6. our commitments: four cards;
 * 7. our impact: a dark band over a photograph, linking to the projects;
 * 8. the partner call to action.
 *
 * Figures come only from the farm facts and the published division count
 * (DESIGN's "7+ enterprises" is not shown). No motion: DESIGN's fade-ins
 * added nothing a reader needs. The name stays because the guards and tests
 * address this file.
 */

import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Factory,
  GraduationCap,
  Handshake,
  Leaf,
  ShoppingBag,
  Sprout,
  Target,
  Truck,
  Users,
  Wheat,
  type LucideIcon,
} from "lucide-react";

import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { BrandLeaf, Button, SectionHeader } from "@kuyash/ui";
import type { StoreConfig } from "@kuyash/api/types";
import { farmFacts, sizedFarm } from "@/lib/facts";

interface Item {
  icon: LucideIcon;
  title: string;
  text: string;
}

const WHAT_WE_DO: (Item & { place: string })[] = [
  {
    icon: Wheat,
    title: "Farm production",
    text: "Crops, livestock, poultry and aquaculture.",
    place: "about.what-we-do.farm-production",
  },
  {
    icon: Factory,
    title: "Processing and value addition",
    text: "Palm oil and other value-added products.",
    place: "about.what-we-do.processing",
  },
  {
    icon: ShoppingBag,
    title: "Products and distribution",
    text: "Connecting farm products with customers and markets.",
    place: "about.what-we-do.distribution",
  },
  {
    icon: GraduationCap,
    title: "Agricultural education",
    text: "Building practical skills and developing future farmers.",
    place: "about.what-we-do.education",
  },
];

const APPROACH: Item[] = [
  { icon: Sprout, title: "Grow", text: "Healthy crops, livestock and fisheries." },
  { icon: Factory, title: "Process", text: "Add value through modern processing." },
  { icon: Truck, title: "Deliver", text: "Fresh products to our customers." },
];

const COMMITMENTS: Item[] = [
  { icon: CheckCircle2, title: "Quality", text: "Care in production, handling and processing." },
  { icon: Leaf, title: "Responsibility", text: "Thoughtful use of resources and responsible operations." },
  { icon: Handshake, title: "Partnership", text: "Building dependable relationships with customers and suppliers." },
  { icon: Users, title: "Community", text: "Creating opportunities through agriculture and training." },
];

const IMPACT: Item[] = [
  { icon: Wheat, title: "Farms and production", text: "Crops, livestock, fisheries and more." },
  { icon: Factory, title: "Processing", text: "Palm oil and other value-added products." },
  { icon: GraduationCap, title: "Training and education", text: "Practical skills for future farmers." },
  { icon: Users, title: "Communities", text: "Jobs, partnerships and local impact." },
];

function IconTile({ icon: Icon, size = "md" }: { icon: LucideIcon; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden
      className={
        size === "sm"
          ? "flex h-9 w-9 items-center justify-center rounded-lg bg-brand-bg"
          : "flex h-10 w-10 items-center justify-center rounded-xl bg-brand-bg"
      }
    >
      <Icon className="h-4 w-4 text-primary" />
    </span>
  );
}

export function AboutClient({ config, divisions }: { config: StoreConfig | null; divisions: number }) {
  const facts = farmFacts(config);
  // "56-hectare working farm", or "working farm" without the fact (HN-5).
  const farm = sizedFarm(facts, "working farm");
  const stats = [
    facts.farmSize && { value: `${facts.farmSize.value} ha`, label: "Farm land" },
    divisions > 0 && { value: String(divisions), label: divisions === 1 ? "Division" : "Divisions" },
    { value: "Nasarawa", label: "State, Nigeria" },
  ].filter((stat): stat is { value: string; label: string } => Boolean(stat));

  return (
    <main className="min-h-screen bg-cream">
      {/* 1. Hero: cream text panel and a photograph. */}
      <section className="bg-cream">
        <div className="grid grid-cols-1 lg:min-h-[580px] lg:grid-cols-[1fr_1.1fr]">
          <div className="flex flex-col justify-center px-6 pb-16 pt-28 sm:px-10 lg:px-16 lg:py-28">
            <span aria-hidden className="mb-6 block h-0.5 w-10 bg-brand" />
            <p className="eyebrow mb-4 text-label">About Kuyash</p>
            <h1 className="font-serif text-h2 font-bold text-ink md:text-h1">
              Built on Nigerian soil.{" "}
              <span className="block text-primary">Grown with purpose.</span>
            </h1>
            <p className="mt-6 max-w-md text-lead text-body">
              A Nigerian agricultural enterprise growing food, creating value and building
              opportunities for a stronger, more food-secure future, from Nasarawa State to the
              nation.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Button href="/#services">
                Explore our work <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
              <Button href="#story" variant="secondary">
                Our story
              </Button>
            </div>
            <ul
              aria-label="The farm in brief"
              className="mt-12 flex flex-wrap gap-x-10 gap-y-4 border-t border-brand-border pt-8"
            >
              {stats.map((stat) => (
                <li key={stat.label}>
                  <span className="block font-serif text-h4 font-bold text-ink">{stat.value}</span>
                  <span className="eyebrow block text-label">{stat.label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative min-h-[360px] overflow-hidden lg:min-h-0">
            <SitePhoto
              place="about.hero"
              fill
              priority
              className="object-cover object-center"
              sizes="(max-width:1024px) 100vw, 55vw"
            />
          </div>
        </div>
      </section>

      {/* 2. Our story. */}
      <section id="story" aria-labelledby="story-heading" className="scroll-mt-20 bg-white py-section">
        <div className="content-container grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHeader
              id="story-heading"
              eyebrow="Our story"
              title={
                <>
                  Built on the land.{" "}
                  <span className="block">Driven by possibility.</span>
                </>
              }
            />
            <div className="mt-6 space-y-4 text-base text-body">
              <p>
                Kuyash was founded on a simple belief: that agriculture can transform lives. What
                started as a vision to farm sustainably has grown into an integrated business
                spanning crops, livestock, fisheries, palm oil and food processing, with a strong
                focus on quality and long-term impact in Nigeria.
              </p>
              <p>
                We are based on our {farm} in Uke Karu, Nasarawa State, and we work closely with
                our communities, customers and partners to build a resilient food system and create
                opportunities for the next generation of farmers.
              </p>
            </div>
            <blockquote className="mt-8 border-l-2 border-brand pl-5 font-serif text-base italic text-label">
              From our land to your table, with care, purpose and integrity.
            </blockquote>
          </div>
          <div className="relative aspect-4/3 overflow-hidden rounded-card">
            <SitePhoto place="about.story" fill className="object-cover" sizes="(max-width:1024px) 100vw, 50vw" />
          </div>
        </div>
      </section>

      {/* 3. What we do. */}
      <section aria-labelledby="what-heading" className="bg-cream py-section">
        <div className="content-container grid grid-cols-1 items-start gap-12 lg:grid-cols-[1fr_1.4fr]">
          <div className="flex flex-col gap-8">
            <SectionHeader
              id="what-heading"
              eyebrow="What we do"
              title={
                <>
                  One connected{" "}
                  <span className="block">farm business.</span>
                </>
              }
              lead="From farm to table, from training to market: we bring together every part of the value chain."
            />
            <div className="relative h-[320px] overflow-hidden rounded-card lg:h-[400px]">
              <SitePhoto place="about.what-we-do" fill className="object-cover" sizes="(max-width:1024px) 100vw, 40vw" />
            </div>
          </div>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {WHAT_WE_DO.map((item) => (
              <li key={item.title} className="overflow-hidden rounded-card border border-border bg-white">
                <div className="relative h-36 overflow-hidden">
                  <SitePhoto place={item.place} fill className="object-cover" sizes="(max-width:640px) 100vw, 300px" />
                </div>
                <div className="p-5">
                  <IconTile icon={item.icon} size="sm" />
                  <h3 className="mt-3 font-serif text-base font-semibold text-ink">{item.title}</h3>
                  <p className="mt-1 text-small text-body">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. Our purpose. */}
      <section aria-labelledby="purpose-heading" className="border-t border-border bg-white py-section">
        <div className="content-container grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="relative order-last aspect-4/3 overflow-hidden rounded-card lg:order-first">
            <SitePhoto place="about.purpose" fill className="object-cover" sizes="(max-width:1024px) 100vw, 50vw" />
          </div>
          <div>
            <SectionHeader
              id="purpose-heading"
              eyebrow="Our purpose"
              title="Why we do what we do."
              lead="We believe that a stronger agricultural sector means better food availability, more local value creation, greater opportunities for farmers and stronger connections between production and markets."
            />
            <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2">
              <div>
                <IconTile icon={Eye} size="sm" />
                <h3 className="mt-3 font-serif text-base font-semibold text-ink">Our vision</h3>
                <p className="mt-1 text-small text-body">
                  To be a leading integrated agricultural company in Nigeria, known for quality,
                  innovation and impact.
                </p>
              </div>
              <div>
                <IconTile icon={Target} size="sm" />
                <h3 className="mt-3 font-serif text-base font-semibold text-ink">Our mission</h3>
                <p className="mt-1 text-small text-body">
                  To produce, process and distribute quality agricultural products while building
                  skills, creating jobs and supporting sustainable growth.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Our approach. */}
      <section aria-labelledby="approach-heading" className="bg-cream py-section">
        <div className="content-container grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHeader
              id="approach-heading"
              eyebrow="Our approach"
              title={
                <>
                  From production{" "}
                  <span className="block">to possibility.</span>
                </>
              }
              lead="We manage the entire value chain, ensuring quality, efficiency and long-term value at every stage."
            />
            <ol className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {APPROACH.map((step, index) => (
                <li key={step.title} className="flex items-start gap-3">
                  <span aria-hidden className="flex shrink-0 items-center gap-1">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-bg">
                      <step.icon className="h-4 w-4 text-primary" />
                    </span>
                    {index < APPROACH.length - 1 && <ArrowRight className="hidden h-4 w-4 text-label sm:block" />}
                  </span>
                  <span>
                    <h3 className="font-serif text-base font-semibold text-ink">{step.title}</h3>
                    <p className="mt-1 text-small text-body">{step.text}</p>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative aspect-4/3 overflow-hidden rounded-card">
            <SitePhoto place="about.approach" fill className="object-cover" sizes="(max-width:1024px) 100vw, 50vw" />
          </div>
        </div>
      </section>

      {/* 6. Our commitments. */}
      <section aria-labelledby="commitments-heading" className="border-t border-border bg-white py-section">
        <div className="content-container">
          <SectionHeader
            id="commitments-heading"
            eyebrow="Our commitments"
            title="The standards we work toward."
            lead="We are committed to doing things the right way, for our customers, our people, our communities and the environment."
          />
          <ul className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {COMMITMENTS.map((item) => (
              <li key={item.title} className="rounded-card border border-border bg-cream p-6">
                <IconTile icon={item.icon} />
                <h3 className="mt-4 font-serif text-base font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-small text-body">{item.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 7. Our impact: a dark band over a photograph. */}
      <section aria-labelledby="impact-heading" className="relative overflow-hidden py-section">
        <SitePhoto place="about.impact" decorative fill className="object-cover object-center" sizes="100vw" />
        <div aria-hidden className="absolute inset-0 bg-ink/80" />
        <div className="content-container relative grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHeader
              id="impact-heading"
              onDark
              eyebrow="Our impact"
              title={
                <>
                  Real work.{" "}
                  <span className="block">Real progress.</span>
                </>
              }
              lead="We are building a more productive and sustainable agricultural future through farming, processing, distribution and education. Our work supports local communities, creates jobs and contributes to food security in Nigeria."
            />
            <Button href="/projects" className="mt-8">
              See what we are building <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
          <ul className="space-y-4">
            {IMPACT.map((item) => (
              <li
                key={item.title}
                className="flex items-start gap-4 rounded-card border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
              >
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20"
                >
                  <item.icon className="h-4 w-4 text-white" />
                </span>
                <span>
                  <h3 className="font-serif text-base font-semibold text-white">{item.title}</h3>
                  <p className="mt-0.5 text-small text-on-dark-body">{item.text}</p>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 8. The partner call to action. */}
      <section aria-labelledby="partner-heading" className="bg-ink py-section">
        <div className="content-container grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div>
            <SectionHeader
              id="partner-heading"
              onDark
              eyebrow="Let's grow together"
              title={
                <>
                  Partner with us for a{" "}
                  <span className="block text-wheat">stronger food future.</span>
                </>
              }
              lead="Explore our products, discuss partnership opportunities or learn more about our agricultural training programmes."
            />
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href="/market" onDark>
                Explore products <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
              <Button href="/contact" variant="secondary" onDark>
                Contact our team
              </Button>
            </div>
          </div>
          <div aria-hidden className="hidden flex-col items-end gap-3 lg:flex">
            <span className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand">
                <BrandLeaf className="h-6 w-6 text-white" />
              </span>
              <span>
                <span className="block font-serif text-lg font-bold text-white">Kuyash</span>
                <span className="eyebrow block text-on-dark-label">Integrated Farm Ltd</span>
              </span>
            </span>
            <span className="font-serif text-small italic text-on-dark-label">Good food. Greater impact.</span>
          </div>
        </div>
      </section>
    </main>
  );
}
