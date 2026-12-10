/**
 * /design-system: the style page (Phase 7, DS-6).
 *
 * Every token and every DS-5 component, in every state, on light (white,
 * cream) and dark (ink, dark2) surfaces, for review in the browser. Contrast
 * ratios are measured from `packages/theme/globals.css` at build time with the same
 * maths as `tests/design-tokens.test.ts` (`lib/contrast.ts`), never typed in.
 *
 * Served in every environment, linked from nowhere, noindex, no share card
 * and no sitemap entry (`tests/design-system-page.test.tsx`).
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArrowUp, ExternalLink, Pencil, Trash2, X } from "lucide-react";

import {
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  Input,
  Price,
  ProductCard,
  SectionHeader,
  Select,
  StatusPill,
  STATUS_TONES,
  StockBadge,
  Textarea,
  cx,
  type ButtonVariant,
  type StatusKind,
} from "@kuyash/ui";
import { contrast, cssTokens } from "@/lib/contrast";
import { placeFor } from "@kuyash/site-kit/site-photos/registry";

import { DialogDemo, EmptyStateActionDemo, FileInputDemo, InputRefDemo, TabsDemo, ToastDemo } from "./Demos";

export const metadata: Metadata = {
  title: "Design system",
  description: "Tokens and components of the Kuyash design system, for review.",
  robots: { index: false, follow: false },
  openGraph: null,
  twitter: null,
};

const WHITE = "rgb(255, 255, 255)";

type Surface = { name: string; className: string; dark: boolean };

const SURFACES: Surface[] = [
  { name: "White", className: "bg-white", dark: false },
  { name: "Cream", className: "bg-cream", dark: false },
  { name: "Ink", className: "bg-ink", dark: true },
  { name: "Dark2", className: "bg-dark2", dark: true },
];

const TYPE_SCALE = [
  { token: "text-caption", px: 12, className: "text-caption", note: "Captions, labels, eyebrows. The floor." },
  { token: "text-small", px: 14, className: "text-small", note: "Secondary text, table cells." },
  { token: "text-base", px: 16, className: "text-base", note: "Body, on every width." },
  { token: "text-lead", px: 18, className: "text-lead", note: "Intro paragraphs." },
  { token: "text-h4", px: 22, className: "text-h4", note: "Card titles." },
  { token: "text-h3", px: 28, className: "text-h3", note: "Section sub-heads." },
  { token: "text-h2", px: 36, className: "font-serif text-h2", note: "Section headings, Playfair." },
  { token: "text-h1", px: 48, className: "font-serif text-h1", note: "Page titles, Playfair (36 on phones)." },
  { token: "text-display", px: 64, className: "font-serif text-display", note: "Home hero only, Playfair (48 on phones)." },
];

type Pair = { role: string; tokenName: string; fg: string; bg: string; surface: string; minimum: number; swatch: string };

/** Every colour role pair, measured. */
function rolePairs(token: (name: string) => string): Pair[] {
  const white = WHITE;
  const cream = token("--color-cream");
  const ink = token("--color-ink");
  const dark2 = token("--color-dark2");
  const light = (role: string, tokenName: string, fg: string, minimum: number, swatches: [string, string]): Pair[] => [
    { role, tokenName, fg, bg: white, surface: "White", minimum, swatch: swatches[0] },
    { role, tokenName, fg, bg: cream, surface: "Cream", minimum, swatch: swatches[1] },
  ];
  const dark = (role: string, tokenName: string, fg: string, minimum: number, swatches: [string, string]): Pair[] => [
    { role, tokenName, fg, bg: ink, surface: "Ink", minimum, swatch: swatches[0] },
    { role, tokenName, fg, bg: dark2, surface: "Dark2", minimum, swatch: swatches[1] },
  ];
  return [
    ...light("Text", "text-ink", ink, 4.5, ["bg-white text-ink", "bg-cream text-ink"]),
    ...dark("Text", "text-white", white, 4.5, ["bg-ink text-white", "bg-dark2 text-white"]),
    ...light("Secondary text", "text-body", token("--color-body"), 4.5, ["bg-white text-body", "bg-cream text-body"]),
    ...dark("Secondary text", "text-on-dark-body", token("--color-on-dark-body"), 4.5, [
      "bg-ink text-on-dark-body",
      "bg-dark2 text-on-dark-body",
    ]),
    ...light("Eyebrow / label", "text-label", token("--color-label"), 4.5, ["bg-white text-label", "bg-cream text-label"]),
    ...dark("Eyebrow / label", "text-on-dark-label", token("--color-on-dark-label"), 4.5, [
      "bg-ink text-on-dark-label",
      "bg-dark2 text-on-dark-label",
    ]),
    { role: "Primary action", tokenName: "bg-action", fg: white, bg: token("--color-action"), surface: "Light", minimum: 4.5, swatch: "bg-action text-white" },
    { role: "Primary action", tokenName: "bg-action-on-dark", fg: ink, bg: token("--color-action-on-dark"), surface: "Dark", minimum: 4.5, swatch: "bg-action-on-dark text-ink" },
    ...light("Accent text", "text-accent-strong", token("--color-accent-strong"), 4.5, [
      "bg-white text-accent-strong",
      "bg-cream text-accent-strong",
    ]),
    ...dark("Accent text", "text-wheat", token("--color-wheat"), 4.5, ["bg-ink text-wheat", "bg-dark2 text-wheat"]),
    ...light("Control border", "border-control", token("--color-control"), 3, [
      "bg-white border-2 border-control text-ink",
      "bg-cream border-2 border-control text-ink",
    ]),
    ...dark("Control border", "border-control-on-dark", token("--color-control-on-dark"), 3, [
      "bg-ink border-2 border-control-on-dark text-white",
      "bg-dark2 border-2 border-control-on-dark text-white",
    ]),
    ...light("Error", "text-error", token("--color-error"), 4.5, ["bg-white text-error", "bg-cream text-error"]),
    ...light("Error border", "border-error-border", token("--color-error-border"), 3, [
      "bg-white border-2 border-error-border text-ink",
      "bg-cream border-2 border-error-border text-ink",
    ]),
    ...dark("Error", "text-error-on-dark", token("--color-error-on-dark"), 4.5, [
      "bg-ink text-error-on-dark",
      "bg-dark2 text-error-on-dark",
    ]),
  ];
}

const TONES = [
  { tone: "neutral", className: "bg-tone-neutral-bg text-tone-neutral" },
  { tone: "info", className: "bg-tone-info-bg text-tone-info" },
  { tone: "success", className: "bg-tone-success-bg text-tone-success" },
  { tone: "warning", className: "bg-tone-warning-bg text-tone-warning" },
  { tone: "danger", className: "bg-tone-danger-bg text-tone-danger" },
];

const SPACING = [
  { token: "py-section-sm", px: 48, className: "h-section-sm" },
  { token: "py-section", px: 80, className: "h-section" },
  { token: "py-section-lg", px: 120, className: "h-section-lg" },
];

const RADII = [
  { token: "rounded-input", note: "12 px. Inputs, selects, textareas.", className: "rounded-input" },
  { token: "rounded-card", note: "16 px. Cards, dialogs, toasts.", className: "rounded-card" },
  { token: "rounded-pill", note: "Fully round. Buttons, badges, pills.", className: "rounded-pill" },
];

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "quiet", "destructive", "danger-outline"];

/** A sample product. Specimen data for this page only; the shop reads the API. */
const SPECIMEN = {
  name: "Brown eggs (specimen)",
  slug: "specimen",
  category_slug: "specimen",
  unit: "per crate",
  unit_price: "4500.00",
  // A built-in place's photograph, so this page names no photo file itself.
  primary_image: placeFor("services.paper-crate.about")?.src ?? null,
  stock_status: "IN_STOCK" as const,
  available_stock: 40,
};

function ratioText(value: number) {
  return `${value.toFixed(2)}:1`;
}

function Section({ title, children, intro }: { title: string; children: ReactNode; intro?: ReactNode }) {
  return (
    <section className="border-t border-border py-section-sm">
      <h2 className="font-serif text-h3 font-bold text-ink md:text-h2">{title}</h2>
      {intro && <p className="mt-3 max-w-2xl text-base text-body">{intro}</p>}
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Specimen({ name, note, children }: { name: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-12 first:mt-0">
      <h3 className="text-h4 font-semibold text-ink">{name}</h3>
      {note && <p className="mt-1 max-w-2xl text-small text-body">{note}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

/** The same specimen on white, cream, ink and dark2. */
function OnSurfaces({ children, columns = 2 }: { children: (surface: Surface) => ReactNode; columns?: 2 | 4 }) {
  return (
    <div className={cx("grid gap-4", columns === 4 ? "sm:grid-cols-2 xl:grid-cols-4" : "lg:grid-cols-2")}>
      {SURFACES.map((surface) => (
        <div key={surface.name} className={cx("rounded-card border border-border p-6", surface.className)}>
          <p className={cx("eyebrow mb-4", surface.dark ? "text-on-dark-label" : "text-label")}>{surface.name}</p>
          {children(surface)}
        </div>
      ))}
    </div>
  );
}

export default function DesignSystemPage() {
  const token = cssTokens(readFileSync(join(process.cwd(), "..", "..", "packages", "theme", "globals.css"), "utf8"));
  const pairs = rolePairs(token);

  return (
    <main className="bg-white">
      <div className="content-container py-section">
        <p className="eyebrow text-label">Phase 7, step 1</p>
        <h1 className="mt-3 font-serif text-h2 font-bold text-ink md:text-h1">Design system</h1>
        <p className="mt-4 max-w-2xl text-lead text-body">
          The tokens in <code>packages/theme/globals.css</code> and the components in <code>packages/ui</code>. Specification:{" "}
          <code>product-docs/09_DESIGN_SYSTEM_SPEC.md</code>. This page is not linked and not indexed.
        </p>

        <Section title="Type scale" intro="Inter throughout; Playfair for h1 and h2 only, never below 24 px. Nothing under 12 px.">
          <dl className="divide-y divide-border">
            {TYPE_SCALE.map((step) => (
              <div key={step.token} className="grid gap-2 py-4 md:grid-cols-[12rem_1fr]">
                <dt>
                  <code className="text-small font-semibold text-ink">{step.token}</code>
                  <p className="text-caption text-body">
                    {step.px} px. {step.note}
                  </p>
                </dt>
                <dd className={cx(step.className, "text-ink")}>Fresh from Nasarawa</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section
          title="Colour roles"
          intro="Measured from globals.css when this page is built. Text needs 4.5:1, borders 3:1."
        >
          {/* A named region in the tab order, so a keyboard can scroll it (VR-2). */}
          <div
            role="region"
            aria-label="Colour roles and their contrast"
            tabIndex={0}
            className="overflow-x-auto rounded-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
          >
            <table className="w-full min-w-[40rem] text-left text-small">
              <thead>
                <tr className="border-b border-border text-ink">
                  <th scope="col" className="py-2 pr-4 font-semibold">Role</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Token</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Surface</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Specimen</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Ratio</th>
                  <th scope="col" className="py-2 font-semibold">Minimum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-body">
                {pairs.map((pair) => {
                  const ratio = contrast(pair.fg, pair.bg);
                  const pass = ratio >= pair.minimum;
                  return (
                    <tr key={`${pair.tokenName}-${pair.surface}`}>
                      <td className="py-2 pr-4 text-ink">{pair.role}</td>
                      <td className="py-2 pr-4">
                        <code>{pair.tokenName}</code>
                      </td>
                      <td className="py-2 pr-4">{pair.surface}</td>
                      <td className="py-2 pr-4">
                        <span className={cx("inline-flex rounded-input px-3 py-1 font-semibold", pair.swatch)}>Aa</span>
                      </td>
                      <td className="py-2 pr-4 font-semibold text-ink">{ratioText(ratio)}</td>
                      <td className={cx("py-2", pass ? "text-tone-success" : "text-error")}>
                        {pair.minimum}:1 {pass ? "pass" : "FAIL"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <h3 className="mt-10 text-h4 font-semibold text-ink">Status tones</h3>
          <ul className="mt-4 flex flex-wrap gap-3">
            {TONES.map(({ tone, className }) => (
              <li key={tone} className={cx("rounded-input px-4 py-3 text-small", className)}>
                <span className="font-semibold">{tone}</span>{" "}
                <span>{ratioText(contrast(token(`--color-tone-${tone}`), token(`--color-tone-${tone}-bg`)))}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          title="Spacing and radii"
          intro="Content is at most 1280 px wide (max-w-content, content-container) with 16, 24 and 32 px gutters. Sections use three spacings only."
        >
          <div className="grid gap-8 md:grid-cols-2">
            <ul className="space-y-4">
              {SPACING.map((step) => (
                <li key={step.token} className="flex items-center gap-4">
                  <span className={cx("w-6 shrink-0 rounded-input bg-tone-success-bg", step.className)} aria-hidden />
                  <span>
                    <code className="text-small font-semibold text-ink">{step.token}</code>
                    <span className="block text-caption text-body">{step.px} px</span>
                  </span>
                </li>
              ))}
            </ul>
            <ul className="space-y-4">
              {RADII.map((radius) => (
                <li key={radius.token} className="flex items-center gap-4">
                  <span className={cx("h-16 w-24 shrink-0 border-2 border-control bg-cream", radius.className)} aria-hidden />
                  <span>
                    <code className="text-small font-semibold text-ink">{radius.token}</code>
                    <span className="block text-caption text-body">{radius.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        <Section title="Components" intro="Every component in packages/ui, in each state, on light and dark surfaces.">
          <Specimen name="Button" note="Primary, secondary, quiet, destructive and danger outline; sm, md and lg; loading and disabled; as a link with href. 44 px minimum target.">
            <OnSurfaces>
              {({ dark }) => (
                <div className="space-y-4">
                  {VARIANTS.map((variant) => (
                    <div key={variant} className="flex flex-wrap items-center gap-3">
                      <Button variant={variant} size="sm" onDark={dark}>
                        Small {variant}
                      </Button>
                      <Button variant={variant} onDark={dark}>
                        Medium
                      </Button>
                      <Button variant={variant} size="lg" onDark={dark}>
                        Large
                      </Button>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center gap-3">
                    <Button loading onDark={dark}>
                      Loading
                    </Button>
                    <Button disabled onDark={dark}>
                      Disabled
                    </Button>
                    <Button href="/" variant="secondary" onDark={dark}>
                      As a link
                    </Button>
                  </div>
                </div>
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="Field" note="Label, hint, error linked by aria-describedby, required mark, disabled.">
            <OnSurfaces>
              {({ dark }) => (
                <div className="space-y-5">
                  <Field label="Full name" hint="As it appears on your ID." onDark={dark}>
                    <Input name="specimen-name" defaultValue="" placeholder="Amina Bello" />
                  </Field>
                  <Field label="Email" required error="Enter a valid email address." onDark={dark}>
                    <Input type="email" name="specimen-email" defaultValue="amina@" />
                  </Field>
                  <Field label="Account number" disabled onDark={dark}>
                    <Input name="specimen-account" defaultValue="Set by the farm" />
                  </Field>
                </div>
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="Input" note="Text, email, tel, number and password (with show and hide).">
            <OnSurfaces>
              {({ dark }) => (
                <Field label="Password" onDark={dark}>
                  <Input type="password" name="specimen-password" defaultValue="specimen" autoComplete="off" />
                </Field>
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="Input with a ref" note="Input takes a ref (React 19 passes it as a prop): here a button focuses the field through it.">
            <InputRefDemo />
          </Specimen>

          <Specimen name="IconButton" note="An icon-only button: a required accessible name, a 44 px target, a danger tone for destructive acts, a larger icon at md, disabled, and as a link opening a new tab.">
            <div className="flex flex-wrap items-center gap-2 rounded-card border border-border bg-white p-6">
              <IconButton icon={Pencil} label="Edit specimen" />
              <IconButton icon={Trash2} label="Delete specimen" tone="danger" />
              <IconButton icon={X} label="Close specimen" size="md" />
              <IconButton icon={ArrowUp} label="Move specimen up" disabled />
              <IconButton icon={ExternalLink} label="Open the specimen page" href="/design-system" newTab />
            </div>
          </Specimen>

          <Specimen name="FileInput" note="A labelled button that opens the file picker, keeps the accept list, and names the file chosen; a field label elsewhere names the input too. Disabled with a spinner while uploading.">
            <FileInputDemo />
          </Specimen>

          <Specimen name="Tabs" note="A tablist with automatic activation: one tab stop, the arrow keys move and select (wrapping), Home and End; 44 px tabs. The order history and account pages use it.">
            <TabsDemo />
          </Specimen>

          <Specimen name="Select">
            <OnSurfaces>
              {({ dark }) => (
                <Field label="State" required onDark={dark}>
                  <Select
                    name="specimen-state"
                    defaultValue="NA"
                    options={[
                      { value: "", label: "Choose a state" },
                      { value: "NA", label: "Nasarawa" },
                      { value: "FC", label: "Abuja (FCT)" },
                    ]}
                  />
                </Field>
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="Textarea" note="With a character count in the message row.">
            <OnSurfaces>
              {({ dark }) => (
                <Field label="Delivery notes" hint="Optional." counter="0/500" onDark={dark}>
                  <Textarea name="specimen-notes" defaultValue="" rows={3} maxLength={500} />
                </Field>
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="Card" note="Plain, interactive (the whole card is the link) and on cream.">
            <OnSurfaces>
              {() => (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Card className="p-5">
                    <p className="font-semibold text-ink">Plain</p>
                    <p className="mt-1 text-small text-body">A white surface.</p>
                  </Card>
                  <Card href="/" className="p-5">
                    <p className="font-semibold text-ink">Interactive</p>
                    <p className="mt-1 text-small text-body">One link.</p>
                  </Card>
                  <Card surface="cream" className="p-5">
                    <p className="font-semibold text-ink">On cream</p>
                    <p className="mt-1 text-small text-body">A cream surface.</p>
                  </Card>
                </div>
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="ProductCard" note="Photo or a named placeholder, name, stock, price and an add-to-cart slot. Specimen data.">
            <OnSurfaces columns={4}>
              {({ name }) => (
                <ProductCard
                  product={
                    name === "White" || name === "Ink"
                      ? SPECIMEN
                      : { ...SPECIMEN, primary_image: null, stock_status: "LOW_STOCK", available_stock: 3 }
                  }
                  href="#"
                  was={name === "Cream" ? "5000.00" : undefined}
                  action={
                    <Button size="sm" aria-label={`Add ${SPECIMEN.name} to cart`}>
                      Add
                    </Button>
                  }
                />
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="Price" note="Naira from formatPrice, an optional was price, and a per-unit suffix.">
            <OnSurfaces>
              {({ dark }) => (
                <div className="flex flex-col gap-3">
                  <Price amount="4500.00" onDark={dark} />
                  <Price amount="4500.00" unit="per crate" onDark={dark} />
                  <Price amount="4500.00" was="5000.00" unit="per crate" size="lg" onDark={dark} />
                </div>
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="StockBadge" note="In stock is success, low is warning, sold out is danger.">
            <OnSurfaces>
              {() => (
                <div className="flex flex-wrap gap-2">
                  <StockBadge status="IN_STOCK" available={40} />
                  <StockBadge status="LOW_STOCK" available={3} />
                  <StockBadge status="LOW_STOCK" available={3} showQuantity={false} />
                  <StockBadge status="OUT_OF_STOCK" available={0} />
                </div>
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="StatusPill" note="Every order, payment, application, project, academy booking, published and stock status, from STATUS_TONES (shared with the back office).">
            <OnSurfaces>
              {({ dark }) => (
                <div className="space-y-3">
                  {(Object.keys(STATUS_TONES) as StatusKind[]).map((kind) => (
                    <div key={kind}>
                      <p className={`mb-1 text-caption capitalize ${dark ? "text-on-dark-body" : "text-body"}`}>{kind}</p>
                      <div className="flex flex-wrap gap-2">
                        {Object.keys(STATUS_TONES[kind]).map((status) => (
                          // The cast is safe: `status` is a key of this kind's map.
                          <StatusPill key={status} {...({ kind, status } as Parameters<typeof StatusPill>[0])} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="SectionHeader" note="Eyebrow, h2, optional lead and action; on light and on dark.">
            <OnSurfaces>
              {({ dark }) => (
                <SectionHeader
                  onDark={dark}
                  eyebrow="From the farm"
                  title="Fresh this week"
                  lead="Picked on Monday and delivered across Nasarawa and Abuja."
                  action={
                    <Button href="/" variant="secondary" size="sm" onDark={dark}>
                      Shop all
                    </Button>
                  }
                />
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="Breadcrumb" note="A labelled nav; the current page is marked and not a link.">
            <OnSurfaces>
              {({ dark }) => (
                <Breadcrumb
                  onDark={dark}
                  items={[{ label: "Home", href: "/" }, { label: "Shop", href: "/" }, { label: "Brown eggs" }]}
                />
              )}
            </OnSurfaces>
          </Specimen>

          <Specimen name="ConfirmDialog" note="Focus trap, Escape, focus returns to the trigger; a named confirm button and a destructive variant.">
            <DialogDemo />
          </Specimen>

          <Specimen name="EmptyState" note="An icon, a sentence saying what is empty, and a next step.">
            <OnSurfaces>
              {({ name }) =>
                name === "White" || name === "Ink" ? (
                  <EmptyState
                    title="You have no orders yet."
                    description="Orders you place appear here."
                    action={{ label: "Browse the shop", href: "/" }}
                  />
                ) : (
                  <EmptyStateActionDemo surface={name === "Cream" ? "white" : "cream"} />
                )
              }
            </OnSurfaces>
          </Specimen>

          <Specimen name="Toast" note="A polite live region, auto-dismiss after five seconds, an optional action.">
            <ToastDemo />
          </Specimen>
        </Section>
      </div>
    </main>
  );
}
