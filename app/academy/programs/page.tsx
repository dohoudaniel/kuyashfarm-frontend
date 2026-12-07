import type { Metadata } from "next";
import { fetchProgramsPublic } from "@/lib/api/academy";
import { ProgramsClient } from "./ProgramsClient";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/academy/programs"),
  title: "Course Catalog",
  description:
    "Browse 20 NABTEB-certified agricultural programs — from precision farming and aquaculture to agribusiness and sustainable agriculture. Find the right program for your career.",
};

/**
 * The programmes the API returns, as `/academy` reads them (F3). An
 * unreachable API leaves the list empty and the page says so; it never falls
 * back to a hardcoded catalogue.
 */
export default async function ProgramsPage() {
  const programs = await fetchProgramsPublic().then(
    (list) => list,
    () => [],
  );

  return (
    <>
      <ProgramsClient programs={programs} />
    </>
  );
}
