"use client";

/**
 * A project's photograph: the record's own image, else the place's (CMS-8),
 * else nothing (the caller's panel colour shows). A record without a
 * built-in page has no place, so its own image goes straight to next/image.
 */

import Image from "next/image";

import { SitePhoto } from "@/components/site-photos/SitePhoto";

interface Props {
  place?: string;
  override?: string | null;
  /** Empty for a photograph behind text that already says everything. */
  decorative?: boolean;
  sizes: string;
  className?: string;
  priority?: boolean;
}

export function ProjectPhoto({ place, override, decorative = false, sizes, className, priority }: Props) {
  if (place) {
    return (
      <SitePhoto
        place={place}
        override={override}
        overrideAlt=""
        decorative={decorative}
        fill
        sizes={sizes}
        className={className}
        priority={priority}
      />
    );
  }
  if (!override) return null;
  return <Image src={override} alt="" fill sizes={sizes} className={className} priority={priority} />;
}
