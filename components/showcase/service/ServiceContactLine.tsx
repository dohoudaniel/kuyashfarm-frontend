"use client";

/**
 * The farm's phone and email under a service page's closing band, from the
 * store settings (D-07). A setting the owner has not filled in leaves no line.
 */

import { EmailLink, PhoneLink } from "@/components/contact/ContactLink";
import { useStoreConfig } from "@/components/contact/StoreConfigContext";
import { mailtoHref, telHref } from "@/lib/contact";

const LINK = "font-semibold text-label underline-offset-4 hover:underline";

export function ServiceContactLine() {
  const config = useStoreConfig();
  const phone = telHref(config?.support_phone) ? config?.support_phone : null;
  const email = mailtoHref(config?.support_email) ? config?.support_email : null;
  if (!phone && !email) return null;

  return (
    <p className="mt-6 text-base text-body">
      {phone && (
        <>
          Call <PhoneLink value={phone} className={LINK} />
        </>
      )}
      {phone && email && " or email "}
      {!phone && email && "Email "}
      {email && <EmailLink value={email} className={LINK} />}.
    </p>
  );
}
