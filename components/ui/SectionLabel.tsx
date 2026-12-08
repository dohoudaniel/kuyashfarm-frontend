import { cn } from "@/lib/utils";

interface SectionLabelProps {
  children: string;
  className?: string;
  /** The surface it sits on: `light` (white, cream, mist) or `dark` (ink, dark2, a dark overlay). */
  tone?: "light" | "dark";
}

/** The small label above a heading: the `eyebrow` utility in its colour role (DS-3). */
export function SectionLabel({ children, className, tone = "light" }: SectionLabelProps) {
  return (
    <p className={cn(
      "mb-3 eyebrow",
      tone === "dark" ? "text-on-dark-label" : "text-label",
      className
    )}>
      {children}
    </p>
  );
}
