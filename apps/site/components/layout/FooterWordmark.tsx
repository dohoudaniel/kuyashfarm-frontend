"use client";

/**
 * The footer's wordmark (FW-1, owner request, 10 December 2026), after the
 * footer of algorithmia-se.com: a large outlined "Kuyash" that fills with
 * wheat from left to right as it scrolls into view, and glows under the
 * pointer. The styles are `.footer-mark` in `packages/theme/globals.css`.
 *
 * Decoration only. The footer's brand link already takes a visitor home, so
 * the mark is hidden from screen readers and is not a tab stop. Phones get
 * the fill; the glow needs a pointer that hovers.
 */

import { useEffect, useRef, useState } from "react";

const WORD = "Kuyash";

export function FooterWordmark() {
  const ref = useRef<HTMLSpanElement>(null);
  // Unlit on the server and in the first render, so the two agree.
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || lit) return;
    // Without IntersectionObserver there is nothing to wait for.
    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setLit(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLit(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [lit]);

  return (
    <div aria-hidden="true" className="mx-auto max-w-7xl overflow-hidden px-6 pt-12 2xl:max-w-[1536px] lg:px-8">
      <span
        ref={ref}
        data-text={WORD}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty("--gx", `${event.clientX - box.left}px`);
          event.currentTarget.style.setProperty("--gy", `${event.clientY - box.top}px`);
        }}
        className={`footer-mark block text-center font-serif${lit ? " is-lit" : ""}`}
      >
        {WORD}
      </span>
    </div>
  );
}
