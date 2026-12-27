"use client";

/**
 * The help button and its panel, on customer-facing pages only.
 *
 * It was a keyword script that answered typed questions, and answered the
 * wrong one: "Do you have chicken?" got a greeting, because "chicken" contains
 * "hi", and a complaint about a missing delivery got the free-delivery offer
 * (A4 UX-10). The owner replaced it on 25 December 2026 with this: the common
 * questions to open and read, and a person always in sight. Nothing to type,
 * so nothing to misread.
 *
 * Store facts come from `/config/`, never from here, and one the store has
 * not set is not mentioned. This once quoted a ₦200,000 threshold against a
 * configured ₦80,000, and offered PayPal.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, X } from "lucide-react";

import { inCustomerArea } from "@/components/layout/chrome";
import { useAddBar } from "@/lib/store/useAddBar";
import { useCartDrawer } from "@/lib/store/useCartDrawer";
import { getStoreConfig } from "@kuyash/api/cart";
import type { StoreConfig } from "@kuyash/api/types";
import { useAuth } from "@kuyash/auth/AuthContext";
import { mailtoHref, telHref } from "@kuyash/site-kit/lib/contact";
import { BrandLeaf, IconButton, cx } from "@kuyash/ui";
import { formatPrice } from "@kuyash/ui/utils";

import { useModalOpen } from "./useModalOpen";

/**
 * Where this must not appear.
 *
 * It is a fixed button mounted once in `ClientProviders`, so it sits over
 * every page. In the back office it covered the row actions of every table,
 * and on the driver's screen the "Couldn't deliver" button. Staff and drivers
 * are not who it is for.
 */
const HIDDEN_ON = ["/admin", "/driver"];

const LINK = "font-semibold text-primary underline underline-offset-2";

export function ChatWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { user } = useAuth();

  // Out of the way while the cart drawer or any modal is open: the launcher
  // sat on top of the drawer's Checkout button (D-17).
  const cartOpen = useCartDrawer((state) => state.isOpen);
  const modalOpen = useModalOpen();
  const addBarShown = useAddBar((state) => state.shown);

  const [config, setConfig] = useState<StoreConfig | null>(null);
  useEffect(() => {
    void getStoreConfig().then(setConfig, () => setConfig(null));
  }, []);

  // The panel replaces the button that opened it, so focus moves into it, and
  // back to the button when it closes.
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen) panel.current?.focus();
    else if (wasOpen.current) launcher.current?.focus();
    wasOpen.current = isOpen;
  }, [isOpen]);

  // After every hook, never before: a conditional return above them changes
  // the hook order between renders, which React refuses at runtime.
  if (HIDDEN_ON.some((prefix) => pathname.startsWith(prefix))) return null;
  if (cartOpen || modalOpen) return null;

  if (!isOpen) {
    return (
      <button
        ref={launcher}
        type="button"
        onClick={() => setIsOpen(true)}
        className={cx(
          "group fixed right-4 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-white shadow-xl transition-colors duration-300 hover:bg-primary sm:right-6 sm:h-auto sm:min-h-11 sm:w-auto sm:gap-2.5 sm:py-3 sm:pl-4 sm:pr-5",
          // The customer area's phone tab bar sits at the foot of the
          // screen below the large breakpoint; clear it there, and on the
          // market also the cart bar above it. A product page pins its
          // "Add" bar to the foot of a phone's screen (A4 UX-2).
          addBarShown
            ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6"
            : pathname === "/shop"
              ? "bottom-44 lg:bottom-6"
              : inCustomerArea(pathname)
                ? "bottom-28 lg:bottom-6"
                : "bottom-4 sm:bottom-6",
        )}
      >
        {/*
          On a phone the pill covered product names and prices at the
          bottom of the screen (A3 §8), so it is a round button there and
          the words are for screen readers; they still name the button.
        */}
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary transition-colors duration-300 group-hover:bg-white/20">
          <BrandLeaf className="h-3.5 w-3.5 text-white" />
        </span>
        <span className="sr-only font-sans text-sm font-semibold sm:not-sr-only">Help</span>
      </button>
    );
  }

  const close = () => setIsOpen(false);
  const phone = config?.support_phone;
  const email = config?.support_email;

  return (
    <section
      ref={panel}
      role="dialog"
      aria-labelledby="help-heading"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
      // Following a link leaves the page this was opened on.
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('a[href^="/"]')) close();
      }}
      className="fixed inset-x-4 bottom-4 z-50 flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-card border border-border bg-white shadow-dropdown outline-none sm:inset-x-auto sm:right-6 sm:bottom-6 sm:max-h-[min(40rem,calc(100dvh-3rem))] sm:w-96"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border py-2 pr-2 pl-5">
        <h2 id="help-heading" className="text-lead font-semibold text-ink">
          How can we help?
        </h2>
        <IconButton icon={X} label="Close help" size="md" onClick={close} />
      </div>

      <div className="flex-1 overflow-y-auto px-5">
        {topics(config, user !== null).map(({ question, answer }) => (
          <details key={question} name="help" className="group border-b border-border last:border-b-0">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {question}
              <ChevronDown
                aria-hidden
                className="h-4 w-4 shrink-0 text-body transition-transform group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <div className="space-y-2 pb-4 text-small text-body">{answer}</div>
          </details>
        ))}
      </div>

      {/* A person, always one tap away. */}
      <div className="border-t border-border bg-canvas px-5 py-4 text-small text-body">
        <p className="font-semibold text-ink">Talk to a person</p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {phone && (
            <a href={telHref(phone) ?? undefined} className={LINK}>
              {phone}
            </a>
          )}
          {email && (
            <a href={mailtoHref(email) ?? undefined} className={LINK}>
              {email}
            </a>
          )}
          <Link href="/contact" className={LINK}>
            Contact us
          </Link>
        </p>
        {config?.opening_hours && <p className="mt-1">{config.opening_hours}</p>}
      </div>
    </section>
  );
}

/** The common questions, answered from what the store has set. */
function topics(config: StoreConfig | null, signedIn: boolean): { question: string; answer: ReactNode }[] {
  const freeFrom = Number(config?.free_shipping_threshold ?? 0);
  const days = config?.delivery_days?.trim();
  return [
    {
      question: "Where is my order?",
      answer: signedIn ? (
        <p>
          <Link href="/orders" className={LINK}>
            Your orders
          </Link>{" "}
          shows how far each one has got.
        </p>
      ) : (
        <p>
          The confirmation email has a link to your order&apos;s page, which shows how far it has got. If you have an
          account,{" "}
          <Link href="/orders" className={LINK}>
            sign in to see your orders
          </Link>
          .
        </p>
      ),
    },
    {
      question: "Something is wrong with my order",
      answer: (
        <p>
          If it is late, damaged or not what you ordered, or you want your money back, tell us below and give your order
          number. A person will sort it out with you.
        </p>
      ),
    },
    {
      question: "What does delivery cost?",
      answer: (
        <>
          <p>It depends on your address. Checkout shows the exact cost before you pay.</p>
          {freeFrom > 0 && <p>Delivery is free from {formatPrice(freeFrom)}, or from the amount set for your state.</p>}
          {days && <p>Delivery days: {days}</p>}
        </>
      ),
    },
    {
      question: "How can I pay?",
      answer: (
        <>
          <p>By card, bank transfer or USSD, through Paystack. We never see your card details.</p>
          {config?.cod_enabled && (
            <p>
              Or in cash when your order is delivered
              {config.cod_max_order && `, if you are signed in, on orders up to ${formatPrice(config.cod_max_order)}`}.
            </p>
          )}
        </>
      ),
    },
    {
      question: "What do you sell?",
      answer: (
        <p>
          Everything for sale, with today&apos;s prices and stock, is{" "}
          <Link href="/market" className={LINK}>
            in the shop
          </Link>
          .
        </p>
      ),
    },
    {
      question: "Can I buy for my business?",
      answer: (
        <p>
          Yes. Once your account is approved you see business prices. Apply as a{" "}
          <Link href="/become-wholesaler" className={LINK}>
            wholesaler
          </Link>{" "}
          or a{" "}
          <Link href="/become-distributor" className={LINK}>
            distributor
          </Link>
          .
        </p>
      ),
    },
  ];
}
