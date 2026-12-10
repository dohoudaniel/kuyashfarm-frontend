"use client";

/**
 * The business pages' landing (AB-6, D-09, D-20): what a wholesale or
 * distributor account is, from what the system really does, above the
 * application form.
 *
 * Blocks, in order:
 *
 * 1. the `h1` and who the page is for;
 * 2. what you get: bulk prices once verified, and for distributors the tier
 *    for the states covered. Nothing more. The tier's discount multiplier is
 *    stored but not applied, so no discount is promised, and there is no
 *    territory to allocate;
 * 3. the distributor tiers from `GET /tiers/` (distributor page only; absent
 *    when there are none or the API is down);
 * 4. how it works, with the farm's promise to review within two business days;
 * 5. a phone and email line from the store settings, when set;
 * 6. the form, or for a signed-out visitor the way to sign in or register and
 *    come back (`ApplicationForm`).
 */

import { useEffect, useState } from "react";

import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { useStoreConfig } from "@kuyash/site-kit/contact/StoreConfigContext";
import { EmailLink, PhoneLink } from "@kuyash/site-kit/contact/ContactLink";
import { Card, SectionHeader } from "@kuyash/ui";
import { listTiers, type ApplicationType, type Tier } from "@kuyash/api/applications";

const LINK = "font-semibold text-label underline underline-offset-4";

interface Props {
  applicationType: ApplicationType;
  title: string;
  /** Who the page is for, in one sentence. */
  audience: string;
}

/** "1 state", "2 to 5 states", "6 states or more". */
export function statesCovered(tier: Pick<Tier, "min_states" | "max_states">): string {
  const { min_states: min, max_states: max } = tier;
  if (max === null) return `${min} ${min === 1 ? "state" : "states"} or more`;
  if (max === min) return `${min} ${min === 1 ? "state" : "states"}`;
  return `${min} to ${max} states`;
}

export function BusinessLanding({ applicationType, title, audience }: Props) {
  const isDistributor = applicationType === "DISTRIBUTOR";
  const config = useStoreConfig();
  const phone = config?.support_phone?.trim() ?? "";
  const email = config?.support_email?.trim() ?? "";
  const [tiers, setTiers] = useState<Tier[]>([]);

  // Public reference data. A failure leaves the block out, as an empty list does.
  useEffect(() => {
    if (!isDistributor) return;
    let live = true;
    listTiers().then(
      (list) => live && setTiers(list),
      () => live && setTiers([]),
    );
    return () => {
      live = false;
    };
  }, [isDistributor]);

  const offer = [
    "Once your account is verified, you see bulk prices on products that have them, as you shop.",
    ...(isDistributor
      ? ["Your distributor tier: the tier that matches the states you cover, set when we review your application."]
      : []),
  ];

  const steps = [
    "Create an account or sign in.",
    isDistributor
      ? "Apply with your business details and the states you cover."
      : "Apply with your business details.",
    "We review it within two business days.",
    "Approval upgrades your account's prices. We email you the decision either way.",
  ];

  return (
    <>
      <section className="bg-cream pb-12 pt-28">
        <div className="content-container">
          <SectionHeader as="h1" eyebrow="For businesses" title={title} lead={audience} />
        </div>
      </section>

      <div className="bg-white py-section">
        <div className="content-container grid grid-cols-1 gap-12 lg:grid-cols-2">
          <section aria-labelledby="offer-heading">
            <SectionHeader id="offer-heading" title="What you get" />
            <ul className="mt-6 space-y-4">
              {offer.map((line) => (
                <li key={line} className="flex gap-3 text-base text-body">
                  <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                  {line}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="how-heading">
            <SectionHeader id="how-heading" title="How it works" />
            <ol className="mt-6 space-y-4">
              {steps.map((step, i) => (
                <li key={step} className="flex gap-4 text-base text-body">
                  <span
                    aria-hidden
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-bg text-small font-semibold text-label"
                  >
                    {i + 1}
                  </span>
                  <span className="pt-1">{step}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {isDistributor && tiers.length > 0 && (
        <section aria-labelledby="tiers-heading" className="bg-cream py-section">
          <div className="content-container">
            <SectionHeader
              id="tiers-heading"
              title="Distributor tiers"
              lead="Your tier follows the number of states you cover. We confirm it when we review your application."
            />
            <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {tiers.map((tier) => (
                <Card as="li" key={tier.code} className="p-6">
                  <h3 className="font-serif text-h4 font-bold text-ink">{tier.name}</h3>
                  <p className="mt-1 text-small font-semibold text-label">{statesCovered(tier)}</p>
                  {tier.description && <p className="mt-3 text-base text-body">{tier.description}</p>}
                </Card>
              ))}
            </ul>
          </div>
        </section>
      )}

      {(phone || email) && (
        <section aria-labelledby="questions-heading" className="bg-white pb-4 pt-section">
          <div className="content-container">
            <h2 id="questions-heading" className="font-serif text-h4 font-bold text-ink">
              Questions?
            </h2>
            <p className="mt-2 text-base text-body">
              {phone && (
                <>
                  Call <PhoneLink value={phone} className={LINK} />
                </>
              )}
              {phone && email && " or "}
              {email && (
                <>
                  {phone ? "email" : "Email"} <EmailLink value={email} className={LINK} />
                </>
              )}
              .
            </p>
          </div>
        </section>
      )}

      <section aria-labelledby="apply-heading" className="bg-white py-section">
        <div className="content-container">
          <SectionHeader id="apply-heading" title="Apply" className="mb-8" />
          <ApplicationForm applicationType={applicationType} />
        </div>
      </section>
    </>
  );
}
