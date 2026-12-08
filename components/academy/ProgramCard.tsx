/**
 * One programme, as `/academy` and `/academy/programs` show it (AB-2, AB-3).
 *
 * Every field is the API's: title, level, duration, price and the
 * programme's own certification, shown only when staff set one. The whole
 * card is one link, to the class schedule: a programme has no page of its
 * own, and its dates are the classes.
 */

import { Award, Clock, GraduationCap } from "lucide-react";

import { Card, Price } from "@/components/ui";
import type { Program } from "@/lib/api/academy";

import { isFree, levelText } from "./format";

export const PROGRAMME_HREF = "/academy#classes";

/**
 * `headingLevel` follows the page: h3 under a section's h2 on /academy, h2
 * directly under the h1 on /academy/programs (step 7 probe).
 */
export function ProgramCard({ program, headingLevel: Heading = "h3" }: { program: Program; headingLevel?: "h2" | "h3" }) {
  return (
    <Card as="li" href={PROGRAMME_HREF} hover className="flex h-full flex-col gap-3 p-6">
      {program.category && <p className="eyebrow text-label">{program.category}</p>}
      <Heading className="text-h4 font-semibold text-ink">{program.title}</Heading>
      {program.description && <p className="line-clamp-3 text-small text-body">{program.description}</p>}
      <ul className="mt-auto flex flex-col gap-1.5 pt-2 text-small text-body">
        {program.level && (
          <li className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 shrink-0 text-label" aria-hidden />
            {levelText(program.level)}
          </li>
        )}
        {program.duration && (
          <li className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-label" aria-hidden />
            {program.duration}
          </li>
        )}
        {program.certification && (
          <li className="flex items-center gap-2">
            <Award className="h-4 w-4 shrink-0 text-label" aria-hidden />
            {program.certification}
          </li>
        )}
      </ul>
      <div className="border-t border-border pt-3">
        {isFree(program.price) ? (
          <span className="text-base font-semibold text-ink">Free</span>
        ) : (
          <Price amount={program.price} unit="per person" />
        )}
      </div>
    </Card>
  );
}
