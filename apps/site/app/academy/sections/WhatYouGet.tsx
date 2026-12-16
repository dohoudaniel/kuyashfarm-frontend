/**
 * Why Kuyash Academy (AB-2): the six claims the owner confirmed on 8 December
 * 2026, read from `ACADEMY_CLAIMS` and never written here, so a claim that
 * stops being true is changed in one place.
 */

import { CheckCircle2 } from "lucide-react";

import { SectionHeader } from "@kuyash/ui";
import { ACADEMY_CLAIMS } from "@/lib/data/academy";

export function WhatYouGet() {
  return (
    <section aria-labelledby="claims-heading" className="bg-white py-section">
      <div className="content-container">
        {/* DESIGN's heading (owner, 16 December 2026); the claims below stay ours. */}
        <SectionHeader
          id="claims-heading"
          eyebrow="Why Kuyash Academy"
          title={
            <>
              More than a class —{" "}
              <span className="block text-primary">a career transformation.</span>
            </>
          }
        />
        <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {ACADEMY_CLAIMS.map((claim) => (
            <li key={claim.title} className="rounded-card border border-border bg-cream p-6">
              <CheckCircle2 className="h-6 w-6 text-label" aria-hidden />
              <h3 className="mt-3 text-h4 font-semibold text-ink">{claim.title}</h3>
              <p className="mt-2 text-base text-body">{claim.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
