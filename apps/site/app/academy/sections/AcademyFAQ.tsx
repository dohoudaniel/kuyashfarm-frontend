"use client";

/**
 * Questions (AB-2): `ACADEMY_FAQS` in the accessible accordion the service
 * pages use (step 4). "Contact admissions" writes to the store's address,
 * never one typed here (D-07), or opens the contact form without one.
 */

import { Button, SectionHeader } from "@kuyash/ui";
import { ServiceFaq } from "@kuyash/site-kit/showcase/service/ServiceFaq";
import { useStoreConfig } from "@kuyash/site-kit/contact/StoreConfigContext";
import { ACADEMY_FAQS } from "@/lib/data/academy";
import { enquiryHref } from "@kuyash/site-kit/lib/contact";

export function AcademyFAQ() {
  const config = useStoreConfig();

  return (
    <section aria-labelledby="questions-heading" className="bg-white py-section">
      <div className="content-container grid grid-cols-1 gap-10 lg:grid-cols-3">
        <div>
          <SectionHeader
            id="questions-heading"
            title="Questions"
            lead="Can't find your answer? Our admissions team will help."
          />
          <Button href={enquiryHref(config?.support_email)} variant="secondary" className="mt-6">
            Contact admissions
          </Button>
        </div>
        <div className="lg:col-span-2">
          <ServiceFaq faqs={ACADEMY_FAQS} />
        </div>
      </div>
    </section>
  );
}
