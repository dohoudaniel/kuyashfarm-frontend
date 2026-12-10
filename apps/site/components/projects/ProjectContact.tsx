"use client";

/**
 * "Talk to us about this project": the contact form, and the farm's phone
 * and email from the store settings when they are set (D-07). Once a project
 * is open, the shop too.
 */

import { Button } from "@/components/ui";
import { EmailLink, PhoneLink } from "@/components/contact/ContactLink";
import { useStoreConfig } from "@/components/contact/StoreConfigContext";

const LINK = "inline-flex min-h-11 items-center text-white underline-offset-4 hover:underline";

export function ProjectContact({ open }: { open: boolean }) {
  const config = useStoreConfig();
  return (
    <section aria-labelledby="project-contact" className="bg-dark2 py-section">
      <div className="content-container">
        <h2 id="project-contact" className="font-serif text-h3 font-bold text-white md:text-h2">
          Talk to us about this project
        </h2>
        <p className="mt-4 max-w-2xl text-lead text-on-dark-body">
          {open
            ? "Questions, bulk orders or partnerships: send us a message and we will reply."
            : "Investors, suppliers, future buyers and neighbours: send us a message and we will reply."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="/contact" onDark>
            Send us a message
          </Button>
          {open && (
            <Button href="/categories" variant="secondary" onDark>
              Visit the shop
            </Button>
          )}
        </div>
        {(config?.support_phone || config?.support_email) && (
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-base text-on-dark-body">
            <PhoneLink value={config?.support_phone} className={LINK} />
            <EmailLink value={config?.support_email} className={LINK} />
          </p>
        )}
      </div>
    </section>
  );
}
