/**
 * Visit and contact (HN-7): the farm's address, opening hours, phone,
 * WhatsApp, email and directions, from the store settings.
 *
 * Each line shows only when its setting is filled (D-07): a missing line is
 * better than a stale one. The link to the contact page is always there.
 */

import type { ReactNode } from "react";
import { Clock, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";

import { EmailLink, PhoneLink } from "@kuyash/site-kit/contact/ContactLink";
import { Button, SectionHeader } from "@kuyash/ui";
import type { StoreConfig } from "@kuyash/api/types";
import { mapHref, whatsappHref } from "@kuyash/site-kit/lib/contact";

const LINK = "font-semibold text-label underline underline-offset-4";

function Line({ icon: Icon, label, children }: { icon: typeof Phone; label: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <Icon className="mt-1 h-5 w-5 shrink-0 text-label" aria-hidden />
      <div>
        <p className="text-small font-semibold text-ink">{label}</p>
        <div className="text-base text-body">{children}</div>
      </div>
    </li>
  );
}

export function VisitAndContact({ config }: { config: StoreConfig | null }) {
  const address = config?.address.trim() ?? "";
  const hours = config?.opening_hours.trim() ?? "";
  const phone = config?.support_phone.trim() ?? "";
  const email = config?.support_email.trim() ?? "";
  const whatsapp = whatsappHref(config?.whatsapp_number);
  const map = mapHref(config?.map_url);
  const any = address || hours || phone || email || whatsapp || map;

  return (
    <section aria-labelledby="visit-heading" className="bg-white py-section">
      <div className="content-container">
        <SectionHeader id="visit-heading" title="Visit and contact" />

        {any && (
          <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {address && (
              <Line icon={MapPin} label="Address">
                <p className="whitespace-pre-line">{address}</p>
              </Line>
            )}
            {hours && (
              <Line icon={Clock} label="Opening hours">
                <p className="whitespace-pre-line">{hours}</p>
              </Line>
            )}
            {phone && (
              <Line icon={Phone} label="Phone">
                <PhoneLink value={phone} className={LINK} />
              </Line>
            )}
            {whatsapp && (
              <Line icon={MessageCircle} label="WhatsApp">
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={LINK}>
                  Message us on WhatsApp
                </a>
              </Line>
            )}
            {email && (
              <Line icon={Mail} label="Email">
                <EmailLink value={email} className={LINK} />
              </Line>
            )}
            {map && (
              <Line icon={Navigation} label="Directions">
                <a href={map} target="_blank" rel="noopener noreferrer" className={LINK}>
                  Get directions
                </a>
              </Line>
            )}
          </ul>
        )}

        <div className="mt-10">
          <Button href="/contact" variant="secondary">
            Contact us
          </Button>
        </div>
      </div>
    </section>
  );
}
