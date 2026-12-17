"use client";

/**
 * The academy's questions as DESIGN's accordion cards (owner, 17 December
 * 2026): one answer open at a time, the first open to start with, and a
 * round toggle whose plus turns into a minus when its answer is open.
 *
 * Each question is a button with `aria-expanded` that controls its answer, a
 * region labelled by the question and hidden while closed. Only opacity and
 * transform move (the answer rises in, the plus's upright bar turns flat), so
 * the global reduced-motion rule stills both; height never animates.
 */

import { useId, useState } from "react";

import { cx } from "@kuyash/ui";
import type { FAQItem } from "@/lib/data/academy";

export function AcademyFaqList({ faqs }: { faqs: FAQItem[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();

  return (
    <ul className="flex flex-col gap-3">
      {faqs.map((faq, i) => {
        const isOpen = open === i;
        const buttonId = `${base}-q${i}`;
        const panelId = `${base}-a${i}`;
        return (
          <li
            key={faq.question}
            className={cx(
              "rounded-card border transition-colors duration-200",
              isOpen ? "border-wash-edge bg-wash" : "border-border bg-white hover:border-wash-edge",
            )}
          >
            <h3 className="text-base">
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex min-h-11 w-full items-center justify-between gap-4 rounded-card px-6 py-5 text-left font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              >
                {/* Its own flex item: as a bare text node inside the heading, the
                    global balanced wrapping squeezed it to half the row. */}
                <span className="min-w-0 flex-1 text-pretty leading-snug">{faq.question}</span>
                <span
                  aria-hidden
                  className={cx(
                    "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200",
                    isOpen ? "bg-action text-white" : "bg-wash text-label",
                  )}
                >
                  <span className="absolute h-0.5 w-3.5 rounded-full bg-current" />
                  <span
                    className={cx(
                      "absolute h-3.5 w-0.5 rounded-full bg-current transition-transform duration-200",
                      isOpen && "rotate-90",
                    )}
                  />
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!isOpen}
              className="animate-rise-in px-6 pb-6"
            >
              <p className="text-base text-body">{faq.answer}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
