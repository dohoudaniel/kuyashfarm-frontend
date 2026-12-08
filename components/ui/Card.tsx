/**
 * Card surface (DS-5): plain, interactive, or on cream.
 *
 * Interactive (`href`) makes the whole card one link, so it must hold no other
 * links or buttons. `hover` adds the lift without the link.
 */

import Link from "next/link";
import type { ReactNode } from "react";

import { cx } from "./cx";

export interface CardProps {
  children: ReactNode;
  className?: string;
  /** Lift on hover. Interactive cards always lift. */
  hover?: boolean;
  as?: "div" | "article" | "li";
  /** White (default) or cream. */
  surface?: "white" | "cream";
  /** Makes the whole card a link. */
  href?: string;
}

export function Card({ children, className, hover = false, as: Tag = "div", surface = "white", href }: CardProps) {
  const classes = cx(
    "block rounded-card border border-border transition-all duration-300",
    surface === "cream" ? "bg-cream" : "bg-white",
    (hover || href) && "hover:border-brand-border hover:shadow-card-hover",
    className,
  );

  if (href) {
    const link = (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
    return Tag === "li" ? <li>{link}</li> : link;
  }

  return <Tag className={classes}>{children}</Tag>;
}
