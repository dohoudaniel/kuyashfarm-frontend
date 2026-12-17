"use client";

/**
 * Questions (AB-2): `ACADEMY_FAQS` in DESIGN's two-column layout (owner,
 * 17 December 2026): the label, heading, lead and a way to ask on the left,
 * the accordion on the right. Stacks to one column on phones.
 *
 * DESIGN's "Contact admissions" button and "admissions team" lead are not
 * copied: the button says what it does. It writes to the store's address,
 * never one typed here (D-07), or opens the contact form without one.
 */

import { Button, SectionHeader } from "@kuyash/ui";
import { useStoreConfig } from "@kuyash/site-kit/contact/StoreConfigContext";
import { enquiryHref } from "@kuyash/site-kit/lib/contact";
import { ACADEMY_FAQS } from "@/lib/data/academy";
import { AcademyFaqList } from "./AcademyFaqList";

export function AcademyFAQ() {
  const config = useStoreConfig();

  return (
    <section aria-labelledby="questions-heading" className="bg-white py-section">
      <div className="content-container grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-20">
        <div className="lg:sticky lg:top-32">
          <SectionHeader
            id="questions-heading"
            eyebrow="Frequently asked"
            title={
              <>
                Questions we <span className="block text-primary">get asked most.</span>
              </>
            }
            lead="Can't find your answer? Send us your question."
          />
          <Button href={enquiryHref(config?.support_email)} className="mt-8">
            Ask us a question
          </Button>
        </div>
        <AcademyFaqList faqs={ACADEMY_FAQS} />
      </div>
    </section>
  );
}
