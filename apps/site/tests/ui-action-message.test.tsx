import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { ActionMessage } from "@kuyash/ui/ActionMessage";

/**
 * ActionMessage: a result shown beside the control that took it (P8-B-5,
 * P8-C-8, P8-F-6), instead of in one banner at the top of the page.
 */

describe("ActionMessage", () => {
  it("shows only the notice that belongs to its place", () => {
    const notice = { at: "password", tone: "danger" as const, text: "Current password is incorrect." };
    render(
      <>
        <ActionMessage notice={notice} at="details" />
        <ActionMessage notice={notice} at="password" />
      </>,
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent("Current password is incorrect.");
  });

  it("is an alert for a failure and a status for a success", () => {
    const { rerender } = render(
      <ActionMessage notice={{ at: "x", tone: "success", text: "Saved." }} at="x" />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Saved.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    rerender(<ActionMessage notice={{ at: "x", tone: "danger", text: "Refused." }} at="x" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Refused.");
  });

  it("renders nothing without a notice", () => {
    const { container } = render(<ActionMessage notice={null} at="x" />);
    expect(container).toBeEmptyDOMElement();
  });
});
