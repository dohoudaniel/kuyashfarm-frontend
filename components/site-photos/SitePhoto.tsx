"use client";

/**
 * `next/image` for a place (CMS-8): `<SitePhoto place="services.poultry.hero" fill />`.
 *
 * The source and alt text come from the place: the photograph staff chose,
 * or the built-in file. `decorative` keeps alt empty whatever is chosen, for
 * photographs that sit behind text that already says everything.
 */

import Image, { type ImageProps } from "next/image";

import { useSitePhoto } from "./SitePhotosContext";

type Props = Omit<ImageProps, "src" | "alt"> & {
  place: string;
  decorative?: boolean;
  /** A record's own image (a showcase hero_image) wins over the place. */
  override?: string | null;
};

export function SitePhoto({ place, decorative = false, override, ...rest }: Props) {
  const photo = useSitePhoto(place);
  return (
    <Image
      {...rest}
      src={override || photo.src}
      alt={decorative ? "" : photo.alt}
      data-place={place}
    />
  );
}
