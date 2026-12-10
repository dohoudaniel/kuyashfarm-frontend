import type { Metadata } from "next";
import { fetchProgramsPublic } from "@/lib/api/academy";
import { Breadcrumb, Button, EmptyState, SectionHeader } from "@/components/ui";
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
    title: "Programmes",
    description: `Browse ${count ? `our ${count}` : "our farming programmes"}, from crop production and fish farming to livestock and agribusiness, taught on a working farm in Nasarawa State.`,
  };
}

/**
 * The programmes the API returns, as `/academy` reads them (F3), laid out per
 * AB-3: breadcrumb, header, filters and the shared programme cards. An
 * unreachable API leaves the list empty and the page says so; it never falls
 * back to a hardcoded catalogue.
 */
export default async function ProgramsPage() {
  const programs = await fetchProgramsPublic().then(
    (list) => list,
    () => [],
  );

  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="content-container">
        <Breadcrumb items={[{ label: "Academy", href: "/academy" }, { label: "Programmes" }]} />
        <SectionHeader
          as="h1"
          className="mt-4"
          title="Programmes"
          lead="Every programme the academy runs, with its level, length and price. Each one is taught through classes on the farm."
          action={
            <Button href="/academy#classes" variant="secondary">
              See upcoming classes
            </Button>
          }
        />
        {programs.length === 0 ? (
          // Whether none is published or the API could not be reached.
          // Nothing is invented to fill the space.
          <EmptyState
            className="mt-10"
            title="No programmes are listed right now."
            action={{ label: "Back to the academy", href: "/academy" }}
          />
        ) : (
          <ProgramsClient programs={programs} />
        )}
      </div>
    </main>
  );
}
