"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { Container } from "@/components/ui";
import { useAuth } from "@/lib/context/AuthContext";

const NAV_LINKS = [
  { label: "Programs", href: "#programs" },
  { label: "Why Kuyash", href: "#why" },
  { label: "Classes", href: "#classes" },
  { label: "How It Works", href: "#methodology" },
  { label: "FAQ", href: "#faq" },
];

export function AcademyNav() {
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={`sticky top-0 z-40 border-b transition-all duration-300 ${
        scrolled
          ? "bg-white/95 backdrop-blur-md border-gray-200 shadow-sm"
          : "bg-white border-gray-100"
      }`}
    >
      <Container>
        <div className="flex items-center justify-between gap-4 h-14 overflow-x-auto scrollbar-hide">
          {/* Anchor links */}
          <nav className="flex items-center gap-1 shrink-0">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-xs font-semibold text-gray-500 hover:text-brand px-3 py-2 rounded-lg hover:bg-brand-bg transition-all duration-200 whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* CTA — adapts to auth state */}
          {user ? (
            <Link
              href="/academy/dashboard"
              className="shrink-0 inline-flex items-center gap-2 bg-brand text-white text-xs font-semibold px-5 py-2.5 rounded-full hover:bg-brand-hover transition-colors duration-200"
            >
              <LayoutDashboard className="w-3 h-3" />
              My Dashboard
            </Link>
          ) : (
            <Link
              href="/academy/classes/1"
              className="shrink-0 inline-flex items-center gap-2 bg-brand text-white text-xs font-semibold px-5 py-2.5 rounded-full hover:bg-brand-hover transition-colors duration-200"
            >
              Apply Now
              <ArrowRight className="w-3 h-3" />
            </Link>
          )}
        </div>
      </Container>
    </div>
  );
}
