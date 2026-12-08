/**
 * Section components — barrel export.
 *
 * The homepage imports the hero directly rather than through the barrel, so
 * a page that needs one section does not pull in the others. The project
 * pages use it for `ProjectHero`.
 */
export { Hero } from "./Hero";
export { ProjectHero } from "./ProjectHero";
export type { ProjectHeroProps, ProjectHeroCTA } from "./ProjectHero";
