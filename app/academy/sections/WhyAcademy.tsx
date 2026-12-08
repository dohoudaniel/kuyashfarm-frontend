"use client";

import { motion } from "framer-motion";
import {
  Sprout, Users, Award, Lightbulb, TrendingUp,
  Cpu, Globe, Briefcase, type LucideIcon,
} from "lucide-react";
import { Container } from "@/components/ui";
import { useStoreConfig } from "@/components/contact/StoreConfigContext";
import { farmFacts, sizedFarm } from "@/lib/facts";
import { ACADEMY_CLAIMS } from "@/lib/data/academy";

const claim = (title: string) => ACADEMY_CLAIMS.find((c) => c.title === title)?.text ?? "";

/** `farm` is "56-hectare working farm", or "working farm" when the size is not set (HN-5). */
const benefits = (farm: string): { icon: LucideIcon; title: string; description: string; accent: string }[] => [
  { icon: Sprout, title: "Hands-On Training", description: claim("60% fieldwork"), accent: "#22c55e" },
  { icon: Cpu, title: "Smart Farming Tech", description: "Work with drones, IoT sensors, precision irrigation, and AI farm management tools.", accent: "#06b6d4" },
  { icon: Award, title: "NABTEB Certified", description: "Nationally recognised certificates valid for employment, business, and further study.", accent: "#f59e0b" },
  { icon: Users, title: "Expert Instructors", description: "Learn from PhD agronomists, certified veterinarians, and industry specialists.", accent: "#8b5cf6" },
  { icon: Briefcase, title: "Business Incubation", description: "Graduate alumni get access to our agribusiness incubator and investor network.", accent: "#f97316" },
  { icon: Globe, title: "Industry Network", description: "Connections with government agencies, NGOs, and private agri-companies from day one.", accent: "#ec4899" },
  { icon: Lightbulb, title: "Real-World Projects", description: "Every student completes a farm business plan reviewed by industry professionals.", accent: "#e8d5a3" },
  { icon: TrendingUp, title: "Entrepreneurship", description: "We don't just teach farming — we teach profitable farming and business scaling.", accent: "#2d5f3f" },
];

export function WhyAcademy() {
  const BENEFITS = benefits(sizedFarm(farmFacts(useStoreConfig()), "working farm"));
  return (
    <section id="why" className="bg-white py-28 md:py-36">
      <Container>
        {/* Header */}
        <div className="max-w-2xl mb-20">
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="eyebrow text-label mb-4"
          >
            Why Kuyash Academy
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold text-dark leading-[1.05]"
          >
            More than a class —
            <br />
            <span className="text-brand">a career transformation.</span>
          </motion.h2>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {BENEFITS.map((item, i) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.06 }}
                className="group relative p-6 rounded-2xl border border-gray-100 hover:border-gray-200 hover:shadow-xl transition-all duration-400 cursor-default bg-white"
              >
                {/* Accent top line */}
                <div className="absolute top-0 left-6 right-6 h-px rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-400 bg-brand" />
                <div className="inline-flex w-11 h-11 rounded-xl items-center justify-center mb-5 transition-all duration-400 group-hover:scale-110 bg-brand-bg border border-brand-border">
                  <Icon className="w-5 h-5 text-brand" />
                </div>
                <h3 className="font-serif text-base font-bold text-dark mb-2">{item.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed font-sans">{item.description}</p>
              </motion.div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
