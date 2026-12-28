import type { Metadata } from "next";

import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/cookies"),
  title: "Cookie Policy",
  description: "Everything this site stores in your browser, and what each one is for.",
};

/**
 * Short, because the honest answer is short.
 *
 * Checked against the code: `lib/api/client.ts` (the refresh cookie), the
 * backend's `accounts/devices.py` (the device cookie, set by the API) and
 * `accounts/views.py` (`kuyash_session`, the readable signed-in marker, and
 * `kuyash_sign_up`),
 * `lib/recently-viewed.ts` (browser storage), `GoogleSignInButton.tsx`
 * (sessionStorage, the sign-in `state` check),
 * `lib/api/cart.ts` (the guest cart identifier; the cart itself is kept
 * only on the server, `lib/store/useCartStore.ts` persists nothing), and
 * `lib/api/guest-registration.ts` / `guest-order.ts` / `pending-payment.ts`
 * (sessionStorage), and `AuthContext.tsx` (the signing-out note).
 * `tests/cookie-policy-complete.test.tsx` fails when something new is stored. There is
 * no analytics or advertising script anywhere in the codebase, so there is no
 * consent banner — because there is nothing to consent to.
 */
export default function CookiesPage() {
  return (
    <LegalPage title="Cookie Policy" updated="28 December 2026">
      <LegalSection heading="We do not track you">
        <p>
          There is no advertising, no analytics and no third-party tracking script on this site.
          That is why you have not been shown a consent banner: there is nothing to consent to.
          Everything stored in your browser is listed below, and every item is needed for the site
          to work.
        </p>
      </LegalSection>

      <LegalSection heading="What is stored, and why">
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <strong>A sign-in cookie.</strong> Set when you sign in, so you stay signed in between
            visits. Your browser will not let JavaScript read it, and it is cleared when you sign
            out.
          </li>
          <li>
            <strong>A signed-in marker.</strong> A second cookie, set and cleared with the sign-in
            cookie, that holds only the value &ldquo;1&rdquo;. The page can read it, so that it
            knows whether to restore your session; it holds no detail about you and could not sign
            anyone in.
          </li>
          <li>
            <strong>A device cookie.</strong> Set when you sign in, and kept for a year, so we can
            tell a browser you have used before from a new one and email you when your account is
            signed in from a new one. It holds a random value, not a detail about you, and your
            browser will not let JavaScript read it. We keep only a scrambled (hashed) form of it.
            It stays when you sign out, so that your next sign-in from the same browser is not
            reported as new.
          </li>
          <li>
            <strong>A sign-up cookie.</strong> Set when you create an account, for up to three days,
            so that the link we email you can recognise the browser you signed up in. It holds a
            scrambled value that does not name you, your browser will not let JavaScript read it,
            and it is removed once you confirm your address.
          </li>
          <li>
            <strong>A cart identifier.</strong> Lets you fill a cart without an account. It
            identifies a cart, not a person, and holds no personal detail.
          </li>
          <li>
            <strong>A guest order or booking reference.</strong> Stored only for the current tab,
            and only if you checked out or booked without an account, so that returning from the
            payment page can show you your own order. It is gone when you close the tab.
          </li>
          <li>
            <strong>An unpaid order&rsquo;s number.</strong> Stored only for the current tab when you
            go to the payment page, so that coming back without paying can lead you to the order. It
            is removed once the order is paid or cancelled, or when you close the tab.
          </li>
          <li>
            <strong>Products you looked at recently.</strong> The name, link and picture of the
            last four products you viewed, so the home page can show them again. It is kept only in
            your browser, never sent to us, and removed when you sign out.
          </li>
          <li>
            <strong>A Google sign-in check.</strong> A random value, stored for the current tab
            while you sign in with Google and removed as soon as you return, so the site can tell
            that the reply from Google answers a sign-in it started.
          </li>
          <li>
            <strong>A signing-out note.</strong> The value &ldquo;1&rdquo;, kept only until our server
            confirms that you have signed out, so that a lost connection cannot leave you signed in.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="Clearing them">
        <p>
          You can clear all of it from your browser&rsquo;s settings at any time. Doing so signs you
          out and empties your cart, and your next sign-in from that browser is reported to you
          by email as a new one; nothing else is lost, because everything else lives on our
          server rather than in your browser.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
