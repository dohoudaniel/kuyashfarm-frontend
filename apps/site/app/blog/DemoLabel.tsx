/**
 * "Demo post", on every card and page of a demo post (owner decision "Empty
 * state + demo env", 17 December 2026). Demo posts come only from a local or
 * staging API with `BLOG_DEMO_POSTS` on, and the API marks them `is_demo`.
 */

import { PILL_CLASSES, TONE_CLASSES } from "@kuyash/ui/tones";
import { cn } from "@kuyash/ui/utils";

export function DemoLabel({ className }: { className?: string }) {
  return <span className={cn(PILL_CLASSES, TONE_CLASSES.warning, "font-semibold", className)}>Demo post</span>;
}
