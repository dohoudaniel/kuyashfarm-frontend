"use client";

/**
 * A service page's questions (SP-4), as an accordion: the poultry page's
 * pattern, which the audit names as the model, made accessible. Each
 * question is a button with `aria-expanded` that controls its answer, a
 * region labelled by the question and hidden while closed.
 */

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

import { cx } from "@/components/ui";

export function ServiceFaq({ faqs }: { faqs: { question: string; answer: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const base = useId();

  return (
    <ul className="flex flex-col gap-3">
      {faqs.map((faq, i) => {
        const isOpen = open === i;
        const buttonId = `${base}-q${i}`;
        const panelId = `${base}-a${i}`;
        return (
          <li key={`${faq.question}-${i}`} className="overflow-hidden rounded-card border border-border bg-white">
            <h3 className="text-base">
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex min-h-11 w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-ink"
              >
                {faq.question}
                <ChevronDown
                  aria-hidden
                  className={cx("h-5 w-5 shrink-0 text-body transition-transform duration-200", isOpen && "rotate-180")}
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!isOpen}
              className="border-t border-border px-5 py-4"
            >
              <p className="text-base text-body">{faq.answer}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
