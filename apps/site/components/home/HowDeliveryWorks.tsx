/**
 * How delivery works (HN-7): three steps in plain words, then what the API
 * says about where, how much and how to pay.
 *
 * Areas and the free-delivery threshold come from `GET /delivery/` (the same
 * shipping rules the checkout quotes from). Cash on delivery is offered only
 * when the store has switched it on (`cod_enabled`); card and bank transfer
 * go through Paystack. With no delivery data, only the steps and a link to
 * contact are shown: nothing is invented.
 */

import { Button, SectionHeader } from "@kuyash/ui";
import type { DeliveryInfo } from "@kuyash/api/types";
import { formatPrice } from "@kuyash/ui/utils";

function positive(amount: string | null | undefined): boolean {
  return !!amount && Number(amount) > 0;
}

export function HowDeliveryWorks({
  delivery,
  deliveryDays,
  codEnabled,
  codMaxOrder,
}: {
  delivery: DeliveryInfo | null;
  deliveryDays: string;
  codEnabled: boolean;
  /** The largest order payable in cash (A4 BIZ-5). */
  codMaxOrder?: string;
}) {
  const days = (delivery?.delivery_days || deliveryDays).trim();
  const areas = delivery
    ? [
        ...delivery.areas.map((area) => area.name),
        ...(delivery.everywhere_else ? ["Everywhere else in Nigeria"] : []),
      ]
    : [];
  const threshold = delivery && positive(delivery.free_shipping_threshold) ? delivery.free_shipping_threshold : null;

  const steps = [
    "Choose what you want in the shop and place your order.",
    "We confirm your order by phone or email.",
    days ? `We deliver on ${days}.` : "We deliver to the address you gave us.",
  ];

  return (
    <section aria-labelledby="delivery-heading" className="bg-cream py-section">
      <div className="content-container">
        <SectionHeader id="delivery-heading" title="How delivery works" />

        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-2">
          <ol aria-label="Steps" className="list-decimal space-y-4 pl-6 text-lead text-ink marker:font-semibold marker:text-label">
            {steps.map((step) => (
              <li key={step} className="pl-2">
                {step}
              </li>
            ))}
          </ol>

          <div className="space-y-6 text-base text-body">
            {delivery && (
              <>
                {areas.length > 0 && (
                  <div>
                    <h3 className="text-base font-semibold text-ink">Where we deliver</h3>
                    <ul aria-label="Areas we deliver to" className="mt-2 flex flex-wrap gap-2">
                      {areas.map((name) => (
                        <li key={name} className="rounded-pill border border-border bg-white px-3 py-1 text-small text-ink">
                          {name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {threshold && <p>Free delivery on orders of {formatPrice(threshold)} or more.</p>}
                <p>
                  {codEnabled
                    ? "Pay by card or bank transfer through Paystack, or in cash on delivery."
                    : "Pay by card or bank transfer through Paystack."}
                  {codEnabled && positive(codMaxOrder) &&
                    ` Cash is for signed-in customers, on orders up to ${formatPrice(codMaxOrder!)}.`}
                </p>
              </>
            )}
            <Button href="/contact" variant="secondary">
              Ask us about delivery
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
