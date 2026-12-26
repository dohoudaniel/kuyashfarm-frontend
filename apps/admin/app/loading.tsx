import { Loader2 } from "lucide-react";

/** While a screen is on its way (A4 FE-17): the same wait the screens show themselves. */
export default function Loading() {
  return (
    <p role="status" className="py-16 text-center">
      <Loader2 aria-hidden className="mx-auto h-6 w-6 animate-spin text-body" />
      <span className="sr-only">Loading</span>
    </p>
  );
}
