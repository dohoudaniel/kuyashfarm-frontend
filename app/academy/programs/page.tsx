import type { Metadata } from "next";
import { fetchProgramsPublic } from "@/lib/api/academy";
import { ProgramsClient } from "./ProgramsClient";
import { canonical } from "@/lib/canonical";
import { programmesPhrase } from "@/lib/facts";

export async function generateMetadata(): Promise<Metadata> {
  // The count is the API's (HN-5); it said "20" against eight in the database.
  const count = programmesPhrase(
    await fetchProgramsPublic().then(
      (list) => list.length,
      () => 0,
    ),
  );
  return {
    alternates: canonical("/academy/programs"),
    title: "Course Catalog",
    description: `Browse ${count ? `our ${count}` : "our agricultural programmes"} — from precision farming and aquaculture to agribusiness and sustainable agriculture. Find the right program for your career.`,
  };
}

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
