/**
 * Create an account.
 *
 * A thin server wrapper so the client component can use `useSearchParams` for
 * `?next=` (AB-6), as `/login` does. Without the Suspense boundary Next
 * refuses to build the route, because reading search params opts it out of
 * static rendering.
 */

import { Suspense } from "react";

import RegisterClient from "./RegisterClient";

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterClient />
    </Suspense>
  );
}
