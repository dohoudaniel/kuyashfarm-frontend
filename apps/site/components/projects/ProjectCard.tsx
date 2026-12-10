/**
 * One project on `/projects`: photo, name, status and target, the whole card
 * one link (SP-6).
 */

import { Card, StatusPill } from "@kuyash/ui";

import type { ProjectCardEntry } from "@kuyash/site-kit/projects/content";
import { ProjectPhoto } from "@kuyash/site-kit/projects/ProjectPhoto";

export function ProjectCard({ project }: { project: ProjectCardEntry }) {
  return (
    <Card as="li" href={`/projects/${project.slug}`} className="h-full overflow-hidden">
      <div className="relative aspect-4/3 bg-dark2">
        <ProjectPhoto
          place={project.heroPlace}
          override={project.heroImage}
          decorative
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-col gap-3 p-5">
        <h2 className="text-h4 font-semibold text-ink">{project.title}</h2>
        {(project.status || project.target) && (
          <div className="flex flex-wrap items-center gap-3">
            {project.status && <StatusPill kind="project" status={project.status} />}
            {project.target && <span className="text-small text-body">Target: {project.target}</span>}
          </div>
        )}
      </div>
    </Card>
  );
}
