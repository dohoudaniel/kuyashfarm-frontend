"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, Plus, Minus,
  Building2, ShieldCheck, Leaf, Truck,
  Stethoscope, Thermometer, SprayCan, Users,
  ShoppingBag, Store, UtensilsCrossed, ChefHat, Beef,
  ClipboardCheck, Microscope, Package, PackageCheck,
} from "lucide-react";
import { ease as EASE, fadeUp as _fadeUp, springReveal } from "@/lib/tokens";
import { Button, Container } from "@/components/ui";
import { ProjectHero } from "@/components/sections";
import { useShowcaseRecord } from "@/components/showcase/ShowcaseContext";
import { SitePhoto } from "@/components/site-photos/SitePhoto";
import { useSitePhotos } from "@/components/site-photos/SitePhotosContext";
import { builtInAt, recordFaqs, recordItems, recordStats, recordSteps } from "@/lib/showcase";
import { EmailLink, PhoneLink } from "@/components/contact/ContactLink";
import { useStoreConfig } from "@/components/contact/StoreConfigContext";
import { enquiryHref, mailtoHref, telHref } from "@/lib/contact";

const fadeUp = (delay = 0) => _fadeUp(delay);

// ─── data ─────────────────────────────────────────────────────────────────────

const FACILITY_PILLARS = [
  { icon: Building2,  label: "Modern Infrastructure" },
  { icon: ShieldCheck,label: "Hygiene & Food Safety" },
  { icon: Leaf,       label: "Sustainable Practices" },
  { icon: Truck,      label: "Reliable Supply Chain" },
];

// `place` is the card's photograph place (CMS-8); a published record's own
// item picture, when it has one, goes in `image` and wins over it.
type MeatCategory = { label: string; sub: string; place: string; image?: string | null; href: string };

const MEAT_CATEGORIES: MeatCategory[] = [
  {
    label: "Cattle & Beef",
    sub: "Premium beef, processed to the highest standards.",
    place: "projects.slaughter-house.categories.cattle-beef",
    href: "/shop/all",
  },
  {
    label: "Goats & Sheep",
    sub: "Nutritious, high-quality meat cuts.",
    place: "projects.slaughter-house.categories.goats-sheep",
    href: "/shop/all",
  },
  {
    label: "Poultry",
    sub: "Fresh, safe and responsibly processed.",
    place: "projects.slaughter-house.categories.poultry",
    href: "/services/poultry",
  },
];

const SAFETY_PILLARS = [
  { icon: Stethoscope,  label: "Veterinary Inspection" },
  { icon: Thermometer,  label: "Temperature Control" },
  { icon: SprayCan,     label: "Sanitation Procedures" },
  { icon: Users,        label: "Trained Professionals" },
];

const PROCESS_STEPS = [
  {
    icon: Beef,
    label: "Ante-Mortem Inspection",
    detail: "All livestock undergo veterinary inspection on arrival. Animals showing signs of disease, stress or injury are quarantined and not passed for slaughter.",
  },
  {
    icon: ShieldCheck,
    label: "Halal Stunning & Slaughter",
    detail: "Cattle and sheep are stunned electrically (low-voltage, recoverable) immediately before slaughter. All slaughter is performed by a certified halal operator under Islamic rites.",
  },
  {
    icon: ClipboardCheck,
    label: "Dressing & Evisceration",
    detail: "Carcasses are skinned, eviscerated and split on a hygienic overhead rail system. Organs are retained separately for veterinary post-mortem examination.",
  },
  {
    icon: Microscope,
    label: "Post-Mortem Inspection",
    detail: "A resident veterinary officer inspects every carcass and organ set before passing. Condemned material is disposed of under NAFDAC and state veterinary authority guidelines.",
  },
  {
    icon: Thermometer,
    label: "Chilling & Cold Storage",
    detail: "Passed carcasses enter refrigerated holding at 0–4°C within 45 minutes of slaughter and are held for a minimum of 24 hours before dispatch.",
  },
  {
    icon: Package,
    label: "Cutting, Packaging & Dispatch",
    detail: "Carcasses are broken down to primal cuts on a temperature-controlled cutting floor, vacuum-packed with batch traceability codes, and loaded onto refrigerated vehicles.",
  },
];

const COLD_CHAIN_STATS = [
  { value: "0–4°C", label: "Storage Temp" },
  { value: "<45 min", label: "Time to Chill" },
  { value: "24 hr", label: "Max Delivery Window" },
];

const WHO_WE_SERVE = [
  { icon: ShoppingBag,     label: "Meat Wholesalers" },
  { icon: Store,           label: "Retailers & Supermarkets" },
  { icon: UtensilsCrossed, label: "Hotels & Restaurants" },
  { icon: ChefHat,         label: "Caterers" },
  { icon: PackageCheck,    label: "Livestock Suppliers" },
];

const FAQS = [
  {
    q: "When will the slaughterhouse be operational?",
    a: "The facility is currently in the development and planning phase. We are working with partners and stakeholders to bring it online in the coming months. Register your interest to be notified.",
  },
  {
    q: "What is the planned processing throughput?",
    a: "The facility is designed for a throughput of approximately 50 cattle or 200 small ruminants (sheep/goats) per shift. Poultry processing will be handled on a separate dedicated line. Capacity can be scaled with demand.",
  },
  {
    q: "Is the facility halal-certified?",
    a: "Yes. All slaughter will be performed by a certified halal operator under Islamic rites. The electrical stunning method used is low-voltage and recoverable, which is accepted under ESMA and JAKIM halal standards.",
  },
  {
    q: "What types of livestock will be processed?",
    a: "The facility will process cattle, sheep, goats and poultry — sourced from our integrated farm and verified local suppliers. All animals pass ante-mortem veterinary inspection before entering the slaughter floor.",
  },
  {
    q: "Do you supply to individual customers?",
    a: "We primarily serve businesses — wholesalers, retailers, hotels, restaurants and caterers. Individual retail orders can be placed through our online shop at kuyashfarm.com/shop.",
  },
  {
    q: "How can I partner or place a bulk order?",
    a: "Send us an enquiry from this page or through our contact page. Our team will get back to you within 1–2 business days to discuss your needs.",
  },
];

// ─── FAQ accordion item ───────────────────────────────────────────────────────
function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border last:border-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-4 py-5 text-left"
      >
        <span className="font-serif font-semibold text-sm text-dark">{q}</span>
        <span className="shrink-0 w-6 h-6 rounded-full border border-border flex items-center justify-center">
          {open
            ? <Minus className="w-3 h-3 text-brand" />
            : <Plus className="w-3 h-3 text-brand" />
          }
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={springReveal}
            className="overflow-hidden"
          >
            <p className="font-sans text-sm text-gray-600 leading-relaxed pb-5">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── page ─────────────────────────────────────────────────────────────────────
const HERO_BODY = "Kuyash Integrated Farm Ltd is developing a modern slaughterhouse and meat processing facility — hygienic, traceable, and built to deliver consistent supply from our farms to your table.";

export default function SlaughterHousePage() {
  // A published record replaces the hero's words and picture, the meat
  // categories, the process steps, the cold-chain figures and the FAQs; the
  // rest of the page stays as built (CMS-7).
  const record = useShowcaseRecord();
  // The hero's built-in photograph, or the one staff chose (CMS-8).
  const photo = useSitePhotos();
  const heroPhoto = photo("projects.slaughter-house.hero");
  // Contact details from the store settings, never typed here (D-07).
  const config = useStoreConfig();
  const meatCategories = recordItems(record, MEAT_CATEGORIES, (item, i) => ({
    label: item.name,
    sub: item.text,
    place: builtInAt(MEAT_CATEGORIES, i)!.place,
    image: item.image,
    href: builtInAt(MEAT_CATEGORIES, i)!.href,
  }));
  const processSteps = recordSteps(record, PROCESS_STEPS, (step, i) => ({
    icon: builtInAt(PROCESS_STEPS, i)!.icon,
    label: step.title,
    detail: step.text,
  }));
  const coldChainStats = recordStats(record, COLD_CHAIN_STATS, (stat) => ({ value: stat.value, label: stat.label }));
  const faqs = recordFaqs(record, FAQS, (faq) => ({ q: faq.question, a: faq.answer }));

  return (
    <>
      <main className="min-h-screen bg-cream">

        {/* ── 1. HERO ── */}
        <ProjectHero
          image={record?.hero_image ?? heroPhoto.src}
          imageAlt={heroPhoto.alt}
          eyebrow="Slaughterhouse & Meat Processing"
          headline={record ? record.title : <>Modern Processing.<br /><span className="text-gold">Full Traceability.</span></>}
          body={record?.summary || HERO_BODY}
          ctas={[
            { label: "Enquire About Our Facility", href: "#partnership" },
            { label: "Explore Our Processing Plans", href: "#process", variant: "outline" },
          ]}
          overlayColor="#1a0a0a"
          statusBadge="In Development · Design Phase"
        />

        {/* ── 2. THE FACILITY ── */}
        <section id="facility" className="bg-white py-24border-y border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

              <motion.div {...fadeUp()}>
                <p className="text-caption font-mono uppercase tracking-[0.25em] mb-3 text-muted">The Facility</p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-6"
                  style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                >
                  Building a Modern<br />Meat Processing Hub
                </h2>
                <div className="space-y-4 font-sans text-sm text-gray-600 leading-relaxed mb-10">
                  <p>
                    Our slaughterhouse is part of Kuyash&apos;s integrated farm vision — connecting livestock production with responsible processing, cold storage and dependable supply. The facility is designed to meet industry best practices, ensure food safety and deliver high-quality meat products to local and regional markets.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {FACILITY_PILLARS.map((p, i) => {
                    const Icon = p.icon;
                    return (
                      <motion.div key={p.label} {...fadeUp(i * 0.07)} className="flex flex-col items-center text-center gap-2">
                        <div className="w-10 h-10 rounded-xl bg-brand-bg flex items-center justify-center">
                          <Icon className="w-4 h-4 text-brand" />
                        </div>
                        <p className="font-sans text-xs font-semibold text-dark leading-snug">{p.label}</p>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>

              <motion.div {...fadeUp(0.15)}>
                <div className="relative aspect-4/3 rounded-2xl overflow-hidden border border-border">
                  <SitePhoto
                    place="projects.slaughter-house.facility"
                    fill className="object-cover"
                    sizes="(max-width:1024px) 100vw, 50vw"
                  />
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

        {/* ── 3. MEAT CATEGORIES ── */}
        <section className="py-20 bg-cream">
          <Container>
            <motion.div {...fadeUp()} className="text-center mb-12">
              <p className="text-caption font-mono uppercase tracking-[0.25em] mb-3 text-muted">
                Our Livestock &amp; Meat Categories
              </p>
              <h2
                className="font-serif font-bold text-dark leading-[1.06] mb-3"
                style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
              >
                Quality Meats from Healthy Livestock
              </h2>
              <p className="font-sans text-sm text-gray-600 leading-relaxed max-w-lg mx-auto">
                We source and process from trusted, healthy livestock, ensuring quality, safety and great taste.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {meatCategories.map((cat, i) => (
                <motion.div key={cat.label} {...fadeUp(i * 0.1)}>
                  <Link
                    href={cat.href}
                    className="group relative flex flex-col justify-end rounded-2xl overflow-hidden h-72 cursor-pointer"
                  >
                    <Image
                      src={cat.image ?? photo(cat.place).src}
                      alt={cat.image ? cat.label : photo(cat.place).alt} fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width:640px) 100vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-dark/80 via-dark/20 to-transparent" />
                    <div className="relative z-10 p-6 flex items-end justify-between">
                      <div>
                        <p className="font-serif font-bold text-white text-lg mb-1">{cat.label}</p>
                        <p className="font-sans text-white/65 text-xs">{cat.sub}</p>
                      </div>
                      <div className="w-9 h-9 rounded-full border border-white/30 flex items-center justify-center group-hover:bg-white group-hover:border-white transition-all duration-300 shrink-0">
                        <ArrowRight className="w-4 h-4 text-white group-hover:text-brand transition-colors duration-300" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </Container>
        </section>

        {/* ── 4. HYGIENE & SAFETY ── */}
        <section className="bg-white py-24border-t border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

              <motion.div {...fadeUp()} className="order-last lg:order-first">
                <div className="relative aspect-4/3 rounded-2xl overflow-hidden">
                  <SitePhoto
                    place="projects.slaughter-house.safety"
                    fill className="object-cover"
                    sizes="(max-width:1024px) 100vw, 50vw"
                  />
                </div>
              </motion.div>

              <motion.div {...fadeUp(0.15)}>
                <p className="text-caption font-mono uppercase tracking-[0.25em] mb-3 text-muted">Safety &amp; Quality</p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                >
                  Hygiene, Safety &amp;<br />Quality Assurance
                </h2>
                <p className="font-sans text-sm text-gray-600 leading-relaxed mb-10">
                  We follow strict hygiene and safety protocols to ensure the highest standards at every stage of processing. Our approach includes veterinary inspection, temperature control, sanitation procedures and a trained, professional team committed to food safety and quality.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {SAFETY_PILLARS.map((p, i) => {
                    const Icon = p.icon;
                    return (
                      <motion.div key={p.label} {...fadeUp(i * 0.07)} className="flex flex-col items-center text-center gap-2">
                        <div className="w-10 h-10 rounded-xl bg-brand-bg flex items-center justify-center">
                          <Icon className="w-4 h-4 text-brand" />
                        </div>
                        <p className="font-sans text-xs font-semibold text-dark leading-snug">{p.label}</p>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

        {/* ── 5. PROCESSING JOURNEY ── */}
        <section id="process" className="py-20 border-t border-border overflow-hidden bg-cream">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-16 items-center">

              <div>
                <motion.div {...fadeUp()} className="mb-12">
                  <p className="text-caption font-mono uppercase tracking-[0.25em] mb-3 text-muted">Our Processing Journey</p>
                  <h2
                    className="font-serif font-bold text-dark leading-[1.06] mb-3"
                    style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                  >
                    From Livestock to Your Table
                  </h2>
                  <p className="font-sans text-sm text-gray-600 leading-relaxed max-w-lg">
                    A carefully managed process that ensures safety, quality and traceability.
                  </p>
                </motion.div>

                <div className="flex flex-col divide-y divide-border">
                  {processSteps.map((step, i) => {
                    const Icon = step.icon;
                    return (
                      <motion.div
                        key={step.label}
                        {...fadeUp(i * 0.07)}
                        className="flex items-start gap-4 py-4 first:pt-0"
                      >
                        <div className="w-9 h-9 rounded-full bg-brand-bg flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4 text-brand" />
                        </div>
                        <div>
                          <p className="font-sans text-sm font-semibold text-dark mb-0.5">{step.label}</p>
                          <p className="font-sans text-xs text-gray-500 leading-relaxed">{step.detail}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              <motion.div {...fadeUp(0.2)}>
                <div className="relative aspect-4/3 rounded-2xl overflow-hidden">
                  <SitePhoto
                    place="projects.slaughter-house.journey"
                    fill className="object-cover"
                    sizes="(max-width:1024px) 100vw, 380px"
                  />
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

        {/* ── 6. COLD-CHAIN & LOGISTICS ── */}
        <section className="bg-white py-24border-t border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

              <motion.div {...fadeUp()}>
                <p className="text-caption font-mono uppercase tracking-[0.25em] mb-3 text-muted">Cold-Chain & Logistics</p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                >
                  Fresh to You.<br />Every Single Time.
                </h2>
                <p className="font-sans text-sm text-gray-600 leading-relaxed mb-8 max-w-md">
                  Maintaining the cold chain from slaughter to delivery is non-negotiable. Our logistics process is built around strict temperature control at every stage, so meat arrives at your door in peak condition.
                </p>

                <div className="space-y-4">
                  {[
                    { step: "01", title: "Immediate Chilling", detail: "Carcasses enter refrigerated holding rooms (0–4°C) within 45 minutes of processing." },
                    { step: "02", title: "Cold Storage", detail: "Temperature-controlled holding facilities maintain product quality during staging and inspection." },
                    { step: "03", title: "Refrigerated Transport", detail: "All deliveries are made in certified refrigerated vehicles, tracked in real time." },
                    { step: "04", title: "Last-Mile Delivery", detail: "Products arrive at wholesalers, retailers and hospitality operators within 24 hours of dispatch." },
                  ].map((item, i) => (
                    <motion.div
                      key={item.step}
                      {...fadeUp(i * 0.07)}
                      className="flex items-start gap-4 p-4 rounded-xl border border-border bg-cream"
                    >
                      <span className="font-mono text-xs font-bold text-brand shrink-0 mt-0.5">{item.step}</span>
                      <div>
                        <p className="font-serif font-semibold text-dark text-sm mb-1">{item.title}</p>
                        <p className="font-sans text-xs text-gray-500 leading-relaxed">{item.detail}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>

              <motion.div {...fadeUp(0.15)}>
                <div className="relative aspect-4/3 rounded-2xl overflow-hidden">
                  <SitePhoto
                    place="projects.slaughter-house.cold-chain"
                    fill className="object-cover"
                    sizes="(max-width:1024px) 100vw, 50vw"
                  />
                </div>
                <div className="mt-5 grid grid-cols-3 gap-3">
                  {coldChainStats.map((s) => (
                    <div key={s.label} className="rounded-xl border border-border bg-white p-4 text-center">
                      <p className="font-serif font-bold text-brand text-lg leading-none mb-1">{s.value}</p>
                      <p className="font-sans text-caption text-gray-500 leading-snug">{s.label}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

        {/* ── 8. WHO WE SERVE ── */}
        <section className="py-20 overflow-hidden bg-dark2">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr_240px] gap-12 items-center">

              <motion.div {...fadeUp()}>
                <div className="relative h-72 lg:h-80 rounded-2xl overflow-hidden">
                  <SitePhoto
                    place="projects.slaughter-house.who-we-serve"
                    fill className="object-cover" sizes="320px"
                  />
                </div>
              </motion.div>

              <motion.div {...fadeUp(0.1)}>
                <p className="text-caption font-mono uppercase tracking-[0.25em] mb-3 text-gold">Who We Serve</p>
                <h2
                  className="font-serif font-bold text-white leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                >
                  Trusted by Businesses,<br />Across the Food Chain
                </h2>
                <p className="font-sans text-white/60 text-sm leading-relaxed mb-8 max-w-md">
                  We supply quality meat products to a wide range of customers, including wholesalers, retailers, supermarkets, hotels, restaurants, caterers and livestock suppliers.
                </p>
                <Button
                  href="#partnership"
                  variant="gold"
                >
                  Partner With Us <ArrowRight className="h-4 w-4" />
                </Button>
              </motion.div>

              <motion.div {...fadeUp(0.2)} className="space-y-3">
                {WHO_WE_SERVE.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <motion.div
                      key={item.label}
                      {...fadeUp(i * 0.07)}
                      className="flex items-center gap-3 px-4 py-3 rounded-xl border border-white/10 bg-white/5"
                    >
                      <div className="w-7 h-7 rounded-full border border-white/20 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5 text-white" />
                      </div>
                      <p className="font-sans text-sm text-white/80">{item.label}</p>
                    </motion.div>
                  );
                })}
              </motion.div>
            </div>
          </Container>
        </section>

        {/* ── 9. THE KUYASH ADVANTAGE ── */}
        <section className="bg-white py-24border-t border-border">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

              <motion.div {...fadeUp()}>
                <p className="text-caption font-mono uppercase tracking-[0.25em] mb-3 text-muted">The Kuyash Advantage</p>
                <h2
                  className="font-serif font-bold leading-[1.06] mb-5"
                  style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)" }}
                >
                  <span className="text-dark">Integrated Farm.<br /></span>
                  <span className="text-brand">Greater Value.</span>
                </h2>
                <p className="font-sans text-sm text-gray-600 leading-relaxed mb-8 max-w-md">
                  Our slaughterhouse is part of a larger integrated farm, working hand-in-hand with our poultry, livestock, fisheries and crop projects. This integration ensures better control, higher quality and a more reliable supply chain — from farm to processing to market.
                </p>
                <Button
                  href="/#projects"
                  variant="gold"
                >
                  Explore Our Projects <ArrowRight className="h-4 w-4" />
                </Button>
              </motion.div>

              <motion.div {...fadeUp(0.15)}>
                <div className="relative aspect-4/3 rounded-2xl overflow-hidden">
                  <SitePhoto
                    place="projects.slaughter-house.advantage"
                    fill className="object-cover"
                    sizes="(max-width:1024px) 100vw, 50vw"
                  />
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

        {/* ── 10. FAQ + PARTNERSHIP ── */}
        <section id="partnership" className="py-20 border-t border-border bg-cream">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">

              <motion.div {...fadeUp()}>
                <p className="text-caption font-mono uppercase tracking-[0.25em] mb-3 text-muted">
                  Frequently Asked Questions
                </p>
                <h2
                  className="font-serif font-bold text-dark leading-[1.06] mb-8"
                  style={{ fontSize: "clamp(1.6rem, 2.8vw, 2.4rem)" }}
                >
                  Common Questions
                </h2>
                <div className="divide-y divide-border">
                  {faqs.map((faq) => (
                    <FAQItem key={faq.q} q={faq.q} a={faq.a} />
                  ))}
                </div>
              </motion.div>

              <motion.div {...fadeUp(0.15)}>
                <div className="rounded-2xl p-8 flex flex-col gap-6 sticky top-24 bg-dark2">
                  <div>
                    <p className="text-caption font-mono uppercase tracking-[0.25em] mb-3 text-gold">
                      Let&apos;s Work Together
                    </p>
                    <h3
                      className="font-serif font-bold text-white leading-[1.06] mb-3"
                      style={{ fontSize: "clamp(1.4rem, 2.2vw, 2rem)" }}
                    >
                      Discuss a Partnership
                    </h3>
                    <p className="font-sans text-white/70 text-sm leading-relaxed">
                      We welcome enquiries from buyers, partners and suppliers. Tell us about your needs and we&apos;ll get back to you.
                    </p>
                  </div>

                  <Button
                    href={enquiryHref(config?.support_email)}
                    variant="gold"
                    className="self-start"
                    external={Boolean(mailtoHref(config?.support_email))}
                  >
                    Send an Enquiry <ArrowRight className="h-4 w-4" />
                  </Button>

                  {/* From the store settings (D-07). This held a placeholder
                      number ending in 0000; an empty setting now leaves its
                      line out, and with none set the list is not drawn. */}
                  {(telHref(config?.support_phone) || config?.address?.trim() || mailtoHref(config?.support_email)) && (
                  <div className="space-y-3 pt-4 border-t border-white/10">
                    {telHref(config?.support_phone) && (
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 text-white/60" stroke="currentColor" strokeWidth="2">
                          <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.5 9.82 19.79 19.79 0 01.43 1.18 2 2 0 012.41 0h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 7.91a16 16 0 006.18 6.18l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
                        </svg>
                      </div>
                      <PhoneLink value={config?.support_phone} className="font-sans text-sm text-white/60 hover:text-white transition-colors" />
                    </div>
                    )}
                    {config?.address?.trim() && (
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center shrink-0 mt-0.5">
                        <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 text-white/60" stroke="currentColor" strokeWidth="2">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>
                        </svg>
                      </div>
                      <p className="font-sans text-sm text-white/60 leading-snug whitespace-pre-line">{config.address}</p>
                    </div>
                    )}
                    {mailtoHref(config?.support_email) && (
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 text-white/60" stroke="currentColor" strokeWidth="2">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
                        </svg>
                      </div>
                      <EmailLink value={config?.support_email} className="font-sans text-sm text-white/60 hover:text-white transition-colors break-all" />
                    </div>
                    )}
                  </div>
                  )}
                </div>
              </motion.div>
            </div>
          </Container>
        </section>

      </main>
    </>
  );
}
