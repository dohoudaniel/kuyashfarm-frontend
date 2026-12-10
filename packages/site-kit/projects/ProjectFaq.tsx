"use client";

/**
 * A project's questions as an accordion: each question is a button in a
 * heading, with `aria-expanded` and `aria-controls` naming its answer.
 */

import { useId, useState } from "react";
import { Minus, Plus } from "lucide-react";

export function ProjectFaq({ faqs }: { faqs: { question: string; answer: string }[] }) {
  return (
    <div className="divide-y divide-border rounded-card border border-border bg-white">
      {faqs.map((faq, index) => (
        <FaqItem key={`${faq.question}-${index}`} question={faq.question} answer={faq.answer} />
      ))}
    </div>
  );
}

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const Icon = open ? Minus : Plus;
  return (
    <div>
      <h3 className="text-base font-semibold text-ink">
        <button
          type="button"
          id={`${id}-q`}
          aria-expanded={open}
          aria-controls={`${id}-a`}
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-11 w-full items-center justify-between gap-4 px-5 py-4 text-left"
        >
          <span>{question}</span>
          <Icon className="h-4 w-4 shrink-0 text-label" aria-hidden />
        </button>
      </h3>
      <div id={`${id}-a`} role="region" aria-labelledby={`${id}-q`} hidden={!open} className="px-5 pb-5">
        <p className="text-base text-body">{answer}</p>
      </div>
    </div>
  );
}
