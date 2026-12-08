"use client";

/**
 * The academy's figures (HN-5): the farm facts staff fill in, the number of
 * programmes the API returned, and how the teaching works.
 *
 * It said "40 acres" beside "56 ha" (audit D-02), and typed the programme,
 * staff and screen-house counts. A stat whose number is not known is left
 * out, not shown as a guess. The figures are shown as they are, without the
 * count-up animation (audit §6.7: no counters).
 */

import { motion } from "framer-motion";

import { Container } from "@/components/ui";
import { ACADEMY_TEACHING_STAT } from "@/lib/data/academy";
import type { FarmFactPhrases } from "@/lib/facts";

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function AcademyStats({ facts, programmeCount }: { facts: FarmFactPhrases; programmeCount: number }) {
  const stats = [
    facts.farmSize && { value: facts.farmSize.value, label: `${capitalise(facts.farmSize.unit)} of farmland` },
    facts.areaInUse && { value: facts.areaInUse.value, label: `${capitalise(facts.areaInUse.unit)} in use` },
    facts.screenHouses && { value: facts.screenHouses.value, label: capitalise(facts.screenHouses.unit) },
    programmeCount > 0 && { value: String(programmeCount), label: programmeCount === 1 ? "Programme" : "Programmes" },
    facts.teamSize && { value: facts.teamSize.value, label: `${capitalise(facts.teamSize.unit)} on the farm team` },
    ACADEMY_TEACHING_STAT,
  ].filter((stat): stat is { value: string; label: string } => Boolean(stat));

  return (
    <section className="bg-dark border-t border-b border-white/5 py-20">
      <Container>
        <ul className="flex flex-wrap justify-center gap-x-12 gap-y-8">
          {stats.map((stat, i) => (
            <motion.li
              key={stat.label}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.22, delay: i * 0.04 }}
              className="min-w-32 text-center"
            >
              <p className="font-serif text-h3 font-bold text-white md:text-h2">{stat.value}</p>
              <p className="mt-2 text-small text-on-dark-body">{stat.label}</p>
            </motion.li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
