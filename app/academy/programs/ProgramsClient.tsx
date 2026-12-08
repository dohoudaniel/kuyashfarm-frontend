"use client";

/**
 * Interactive programme browser: search and filters.
 *
 * **The programmes come from the API** (`fetchProgramsPublic()`, read by
 * `page.tsx`). This page used to render its own hardcoded catalogue from
 * `lib/data/catalog.ts`, with ratings, enrolment counts, employment rates,
 * "Most Popular" and "Very High demand" badges, instructors and prices that
 * staff could not change, while the API held a different set (audit F3). A
 * programme created in the back office never appeared here.
 *
 * So the page shows only fields the API sends. The featured row, learning
 * pathways and career explorer are gone: each was keyed to the hardcoded
 * entries and has nothing behind it in the API. Filter options are built from
 * the data, so a programme in a new category or level is reachable.
 */
import { useState, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  Search, X, ChevronRight, Clock, Award,
  Filter, TrendingUp, ArrowRight,
  Bird, Beef, Fish, Wheat, Building2, Cpu, Settings,
  Package, Smartphone, Leaf, Rocket, FlaskConical,
  Mountain, Droplets, LayoutDashboard, BarChart2,
  Wind, Banknote, ChevronDown,
  type LucideIcon,
} from "lucide-react";
import type { Program } from "@/lib/api/academy";
import { formatPrice, levelLabel } from "@/lib/utils";
import { useStoreConfig } from "@/components/contact/StoreConfigContext";
import { enquiryHref } from "@/lib/contact";

/* ─── icon map ─── */
const ICON_MAP: Record<string, LucideIcon> = {
  Bird, Beef, Fish, Wheat, Building2, Cpu, Settings, Package,
  Smartphone, Leaf, Rocket, FlaskConical, Mountain, Droplets,
  LayoutDashboard, BarChart2, Wind, Banknote, TrendingUp,
};

const ANY_LEVEL = "All Levels";
const ANY_DURATION = "Any Duration";

/** The distinct, non-empty values of one field, in a stable order. */
function distinct(programs: Program[], pick: (p: Program) => string): string[] {
  return Array.from(new Set(programs.map(pick).filter(Boolean))).sort();
}

/* ─── program card ─── */
function ProgramCard({ program, index }: { program: Program; index: number }) {
  const Icon = ICON_MAP[program.icon] ?? Leaf;
  const href = "/academy#classes";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.35, delay: index * 0.04 }}
      className="group bg-white rounded-2xl border border-gray-100 hover:border-edge hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col"
    >
      {/* Header panel. The API has no programme photograph, so the icon
          stands where the image was. */}
      <div className="relative h-44 overflow-hidden shrink-0 bg-mist/60 flex items-center justify-center">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-mist border border-edge transition-transform duration-500 group-hover:scale-105">
          <Icon className="w-8 h-8 text-primary" />
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex flex-col flex-1">

        {/* Category + level pill in one row */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-[10px] font-mono uppercase tracking-wider text-gray-500 truncate">
            {program.category}
          </span>
          {program.level && (
            <span className="shrink-0 text-[10px] font-semibold px-2.5 py-1 rounded-full border bg-mist text-primary border-edge">
              {program.level}
            </span>
          )}
        </div>

        <h3 className="font-serif text-base font-bold text-ink leading-tight mb-1.5">
          {program.title}
        </h3>
        <p className="text-gray-500 text-xs leading-relaxed font-sans mb-4 line-clamp-2">
          {program.description}
        </p>

        {/* Duration + cert */}
        <div className="flex items-center gap-3 text-xs text-gray-500 mb-4">
          {program.duration && (
            <span className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-accent" />
              {program.duration}
            </span>
          )}
          {program.duration && program.certification && <span className="text-gray-200">·</span>}
          {program.certification && (
            <span className="flex items-center gap-1.5">
              <Award className="w-3 h-3 text-accent" />
              {program.certification}
            </span>
          )}
        </div>

        {program.outcomes.length > 0 && (
          <ul className="space-y-1.5 mb-5">
            {program.outcomes.map((o) => (
              <li key={o} className="flex items-start gap-2 text-xs text-gray-600 font-sans">
                <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-primary" />
                {o}
              </li>
            ))}
          </ul>
        )}

        {/* Price + CTA */}
        <div className="mt-auto flex items-center justify-between pt-4 border-t border-gray-50">
          <div>
            <p className="font-serif text-lg font-bold text-ink">
              {Number(program.price) === 0 ? "Free" : formatPrice(program.price)}
            </p>
            <p className="text-[10px] text-gray-500">per person</p>
          </div>
          <Link
            href={href}
            className="text-xs font-semibold text-white bg-primary px-3 py-2 rounded-lg hover:bg-secondary transition-colors duration-200"
          >
            See upcoming dates
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

/* ─── filter pill ─── */
function FilterPill({ label, active, onClick }: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`text-xs font-semibold px-3.5 py-2 rounded-full border whitespace-nowrap transition-all duration-200 ${
        active
          ? "bg-primary text-white border-primary"
          : "border-gray-200 text-gray-600 hover:border-primary hover:text-primary bg-white"
      }`}
    >
      {label}
    </button>
  );
}

/* ─── select filter ─── */
function SelectFilter({ label, options, value, onChange }: {
  label: string; options: string[]; value: string; onChange: (v: string) => void;
}) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none text-xs font-medium border border-gray-200 text-gray-700 bg-white pl-3 pr-8 py-2 rounded-lg focus:outline-none focus:border-primary hover:border-gray-300 transition-colors cursor-pointer"
      >
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-500 pointer-events-none" />
    </div>
  );
}

/* ─── main component ─── */
export function ProgramsClient({ programs: apiPrograms }: { programs: Program[] }) {
  // Levels as DESIGN prints them ("All Levels"), for the pills and the filter alike.
  const programs = useMemo(
    () => apiPrograms.map((program) => ({ ...program, level: levelLabel(program.level) })),
    [apiPrograms],
  );
  // "Contact Admissions" writes to the store's address, never one typed here (D-07).
  const config = useStoreConfig();
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [level, setLevel] = useState(ANY_LEVEL);
  const [duration, setDuration] = useState(ANY_DURATION);
  const [showFilters, setShowFilters] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => ["All", ...distinct(programs, (p) => p.category)], [programs]);
  const levels = useMemo(() => [ANY_LEVEL, ...distinct(programs, (p) => p.level)], [programs]);
  const durations = useMemo(() => [ANY_DURATION, ...distinct(programs, (p) => p.duration)], [programs]);

  /* ── filtering ── */
  const filtered = useMemo(() => {
    let list = programs;

    if (activeCategory !== "All") list = list.filter((p) => p.category === activeCategory);
    if (level !== ANY_LEVEL) list = list.filter((p) => p.level === level);
    if (duration !== ANY_DURATION) list = list.filter((p) => p.duration === duration);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.outcomes.some((o) => o.toLowerCase().includes(q))
      );
    }
    return list;
  }, [programs, query, activeCategory, level, duration]);

  const hasActiveFilters = activeCategory !== "All" || level !== ANY_LEVEL || duration !== ANY_DURATION
    || query.trim() !== "";

  const clearAll = () => {
    setQuery(""); setActiveCategory("All"); setLevel(ANY_LEVEL); setDuration(ANY_DURATION);
  };

  const categoryCount = categories.length - 1;

  return (
    <main className="bg-cream min-h-screen">

      {/* ── Page header ── */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-6 md:px-12 lg:px-16 py-8">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs text-gray-500 mb-5 font-sans">
            <Link href="/" className="hover:text-primary transition-colors">Home</Link>
            <ChevronRight className="w-3 h-3" />
            <Link href="/academy" className="hover:text-primary transition-colors">Academy</Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-primary font-medium">Course Catalog</span>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <h1 className="font-serif text-3xl md:text-4xl font-bold text-ink leading-tight">
                Course Catalog
              </h1>
              {programs.length > 0 && (
                <p className="mt-1.5 text-gray-500 text-sm font-sans">
                  {programs.length} {programs.length === 1 ? "programme" : "programmes"}
                  {categoryCount > 0 && ` across ${categoryCount} ${categoryCount === 1 ? "category" : "categories"}`}
                </p>
              )}
            </div>
          </div>

          {programs.length > 0 && (
            <>
              {/* ── Search ── */}
              <div className="mt-6 relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search programmes, e.g. poultry, fish, soil"
                  aria-label="Search programmes"
                  className="w-full bg-cream border border-gray-200 rounded-xl pl-11 pr-12 py-3.5 text-sm font-sans text-ink placeholder:text-gray-500 focus:outline-none focus:border-primary focus:bg-white transition-all duration-200"
                />
                {query && (
                  <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-600">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* ── Category chips ── */}
              <div className="mt-5 flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {categories.map((cat) => (
                  <FilterPill key={cat} label={cat} active={activeCategory === cat} onClick={() => setActiveCategory(cat)} />
                ))}
              </div>

              {/* ── Advanced filters row ── */}
              <div className="mt-4 flex items-center gap-3 flex-wrap">
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className={`inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-lg border transition-all duration-200 ${showFilters ? "bg-primary text-white border-primary" : "border-gray-200 text-gray-600 bg-white hover:border-gray-300"}`}
                >
                  <Filter className="w-3.5 h-3.5" />
                  Filters
                </button>

                <AnimatePresence>
                  {showFilters && (
                    <motion.div
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: "auto" }}
                      exit={{ opacity: 0, width: 0 }}
                      className="flex items-center gap-2 overflow-hidden"
                    >
                      <SelectFilter label="Level" options={levels} value={level} onChange={setLevel} />
                      <SelectFilter label="Duration" options={durations} value={duration} onChange={setDuration} />
                    </motion.div>
                  )}
                </AnimatePresence>

                {hasActiveFilters && (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onClick={clearAll}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-500 hover:text-red-700 transition-colors ml-1"
                  >
                    <X className="w-3 h-3" /> Clear all
                  </motion.button>
                )}

                <span className="ml-auto text-xs text-gray-500 font-sans">
                  {filtered.length} program{filtered.length !== 1 ? "s" : ""} found
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-6 md:px-12 lg:px-16 py-12 space-y-20">

        {/* ── All Programs grid ── */}
        <section>
          {programs.length === 0 ? (
            // No programme from the API, whether none is published or the API
            // could not be reached. Nothing is invented to fill the space.
            <div className="text-center py-24 bg-white rounded-3xl border border-gray-100">
              <h2 className="font-serif text-lg font-bold text-gray-700 mb-2">No programmes are listed right now.</h2>
              <Link href="/academy" className="text-sm font-semibold text-primary hover:underline">Back to the academy</Link>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <h2 className="font-serif text-xl font-bold text-ink">
                    {hasActiveFilters ? "Matching Programs" : "All Programs"}
                  </h2>
                  <span className="bg-mist text-primary text-xs font-bold px-2.5 py-1 rounded-full">
                    {filtered.length}
                  </span>
                </div>
              </div>

              {filtered.length === 0 ? (
                <div className="text-center py-24 bg-white rounded-3xl border border-gray-100">
                  <div className="w-16 h-16 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto mb-4">
                    <Search className="w-8 h-8 text-gray-500" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-gray-700 mb-2">No programs found</h3>
                  <p className="text-gray-500 text-sm font-sans mb-6">Try adjusting your filters or search query.</p>
                  <button onClick={clearAll} className="text-sm font-semibold text-primary hover:underline">Clear all filters</button>
                </div>
              ) : (
                <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5">
                  <AnimatePresence mode="popLayout">
                    {filtered.map((p, i) => <ProgramCard key={p.id} program={p} index={i} />)}
                  </AnimatePresence>
                </motion.div>
              )}
            </>
          )}
        </section>

        {/* ── CTA ── */}
        <section className="relative rounded-3xl overflow-hidden border border-white/10"
          style={{ background: "linear-gradient(135deg, var(--primary-dark) 0%, var(--primary-dark) 60%, var(--primary-dark) 100%)" }}>
          <div className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage: `linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)`,
              backgroundSize: "48px 48px",
            }} />
          <div className="relative z-10 px-8 md:px-14 py-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-primary mb-3">Ready to enrol?</p>
              <h2 className="font-serif text-2xl md:text-3xl font-bold text-white leading-tight mb-3">
                Begin your agricultural
                <br />
                <span className="text-wheat">career today.</span>
              </h2>
              <p className="text-white/70 text-sm font-sans max-w-md leading-relaxed">
                Applications are reviewed within 48 hours. Our admissions team is ready to help you find the right program for your goals.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Link
                href="/academy#classes"
                className="inline-flex items-center gap-2 bg-wheat text-primary-dark font-semibold px-7 py-3.5 rounded-full hover:bg-wheat transition-colors text-sm"
              >
                Apply Now <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={enquiryHref(config?.support_email)}
                className="inline-flex items-center gap-2 border border-white/20 text-white/80 font-semibold px-7 py-3.5 rounded-full hover:border-white/40 hover:text-white transition-all text-sm"
              >
                Contact Admissions
              </a>
            </div>
          </div>
        </section>

      </div>
    </main>
  );
}
