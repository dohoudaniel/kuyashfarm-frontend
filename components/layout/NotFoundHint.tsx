"use client";

/**
 * One line on the 404 saying where to look, when the mistyped address was
 * under a section with its own list (SP-10). Since step 4 an unknown
 * `/services/<slug>` or `/projects/<slug>` answers 404, so a visitor who
 * guessed a division's or project's address lands here.
 */

import { usePathname } from "next/navigation";

export function NotFoundHint() {
  const path = usePathname() ?? "";
  let hint: string | null = null;
  if (path.startsWith("/services/")) hint = "Every division we run is listed under what we grow.";
  else if (path.startsWith("/projects/")) hint = "Every project is listed under what we are building.";
  if (!hint) return null;
  return <p className="mt-2 font-sans text-base text-body">{hint}</p>;
}
