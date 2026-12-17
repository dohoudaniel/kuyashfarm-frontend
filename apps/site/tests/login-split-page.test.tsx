import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * The sign-in page is a split page with no card (owner, 17 December 2026):
 * a farm photograph down one side, the form set straight on the cream page
 * on the other. On a phone the photograph is a short band above the form.
 *
 * The register page shares the frame (`AuthShell`), so it gets the same.
 */

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ login: vi.fn(), completeTwoFactor: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/components/auth/GoogleSignInButton", () => ({ GoogleSignInButton: () => null }));

import LoginClient from "@/app/login/LoginClient";
import { AuthShell } from "@/components/auth/AuthShell";

/** A card is a box drawn around the form: a border, a shadow, a white fill or big rounded corners. */
const CARD = /(^|\s)(border|shadow(-\S+)?|bg-white|rounded-(xl|2xl|3xl)|overflow-hidden)(\s|$)/;

function wrappers(element: Element): string[] {
  const classes: string[] = [];
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    classes.push(node.className);
  }
  return classes;
}

describe("the sign-in page", () => {
  it("sets the form on the page, with no card around it", () => {
    render(<LoginClient />);
    const form = screen.getByRole("button", { name: /sign in/i }).closest("form")!;
    for (const className of wrappers(form)) expect(className).not.toMatch(CARD);
  });

  it("shows the sign-in photograph, decorative, from its place", () => {
    const { container } = render(<LoginClient />);
    const photo = container.querySelector('img[data-place="sign-in.photo"]');
    expect(photo).not.toBeNull();
    expect(photo).toHaveAttribute("alt", "");
    // Never removed at any width: a band on phones, a full-height side on wide screens.
    for (const className of wrappers(photo!)) expect(className).not.toMatch(/(^|\s)hidden(\s|$)/);
  });

  it("keeps every link the page had", () => {
    render(<LoginClient />);
    expect(screen.getByRole("link", { name: /forgot password/i })).toHaveAttribute("href", "/forgot-password");
    expect(screen.getByRole("link", { name: /create one/i })).toHaveAttribute("href", "/register");
  });
});

describe("the shared sign-in and register frame", () => {
  it("has no card around the form", () => {
    render(
      <AuthShell eyebrow="E" headline="H" highlight="x" points={["One"]}>
        <form aria-label="Test form" />
      </AuthShell>,
    );
    for (const className of wrappers(screen.getByRole("form", { name: "Test form" }))) {
      expect(className).not.toMatch(CARD);
    }
  });
});
