/**
 * The admin app's own error pages (A4 FE-17). A crash or a wrong address gave
 * Next.js's bare default, with no way back to the back office.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AdminError from "../../admin/app/error";
import AdminGlobalError from "../../admin/app/global-error";
import Loading from "../../admin/app/loading";
import NotFound from "../../admin/app/not-found";

const crash = Object.assign(new Error("secret detail"), { digest: "a1b2c3" });

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe.each([
  ["a screen", AdminError],
  ["the whole app", AdminGlobalError],
])("a crash in %s", (_name, Page) => {
  it("says so plainly, and offers another try and the dashboard", () => {
    const reset = vi.fn();
    render(<Page error={crash} reset={reset} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("link", { name: "Back to the dashboard" })).toHaveAttribute("href", "/");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledOnce();
    // The code finds it in the server's log; the message itself stays out.
    expect(screen.getByText(/a1b2c3/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("secret detail");
  });
});

it("names a wrong address, and leads back", () => {
  render(<NotFound />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("We couldn't find that page");
  expect(screen.getByRole("link", { name: "Back to the dashboard" })).toHaveAttribute("href", "/");
});

it("says a screen is loading", () => {
  render(<Loading />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
});
