import type { Metadata } from "next";

import { SectionHeader } from "@kuyash/ui";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { projectIndexEntries } from "@kuyash/site-kit/projects/content";
import { fetchShowcaseList } from "@kuyash/api/showcase";
import { canonical } from "@/lib/canonical";

/**
 * "What we are building" (SP-6): every project, built in or published, in
 * staff order, with where it stands. The header's and footer's "What we are
 * building" and each project page's breadcrumb lead here.
 *
 * The list is cached on the `services` tag like the menus, so publishing a
 * record shows here as soon as the back office saves it.
 */

export const metadata: Metadata = {
  title: "What we are building",
  description: "The projects Kuyash Integrated Farm is planning and building, and where each one stands.",
  alternates: canonical("/projects"),
};

export default async function ProjectsPage() {
  const projects = projectIndexEntries(await fetchShowcaseList());

  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="content-container">
        <SectionHeader
          as="h1"
          eyebrow="Projects"
          title="What we are building"
          lead="Beside the farm, we are planning and building places to process what we grow. Each one shows where it stands today."
          className="mb-12"
        />
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project.slug} project={project} />
          ))}
        </ul>
      </div>
    </main>
  );
}
