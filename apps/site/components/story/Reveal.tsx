"use client";

/**
 * The one entrance animation (spec 09): a 10 px rise over 220 ms, once, as the
 * block scrolls into view. `MotionConfig reducedMotion="user"` in
 * `ClientProviders` turns the rise off for visitors who asked for less motion.
 *
 * DESIGN's sections slid 16 to 30 px over half a second or more, sideways as
 * well as up, with no reduced-motion handling at all (spec 22).
 */

import type { ReactNode } from "react";
import { m as motion } from "framer-motion";

import { ease as EASE } from "@kuyash/theme/tokens";

export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.22, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
