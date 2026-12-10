import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { STATUS_TONES, StatusPill, statusLabel } from "@kuyash/ui";
import type { RegistrationStatus } from "@kuyash/api/academy";
import type { ApplicationStatus } from "@kuyash/api/applications";
import type { ProjectStatus } from "@kuyash/api/showcase";
import type { OrderStatus, PaymentStatus } from "@kuyash/api/types";

/**
 * StatusPill (DS-5): one map from every order, payment and application
 * status to a tone, shared with the back office (step 6).
 */

// Every value the types allow. A status added to a type and not here fails tsc
// through `satisfies`; one added here and not in the map fails below.
const ORDER = ["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"] as const satisfies readonly OrderStatus[];
const PAYMENT = ["UNPAID", "AUTHORIZED", "PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING", "REFUNDED", "FAILED"] as const satisfies readonly PaymentStatus[];
const APPLICATION = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "WITHDRAWN"] as const satisfies readonly ApplicationStatus[];

const PROJECT = ["PLANNING", "DESIGN", "BUILDING", "OPEN"] as const satisfies readonly ProjectStatus[];
const REGISTRATION = ["PENDING_PAYMENT", "CONFIRMED", "CANCELLED", "ATTENDED", "NO_SHOW"] as const satisfies readonly RegistrationStatus[];

const TONES = ["neutral", "info", "success", "warning", "danger"];

describe("STATUS_TONES", () => {
  it.each([
    ["order", ORDER],
    ["payment", PAYMENT],
    ["application", APPLICATION],
    ["project", PROJECT],
    ["registration", REGISTRATION],
  ] as const)("maps every %s status to a tone", (kind, statuses) => {
    const map = STATUS_TONES[kind] as Record<string, string>;
    expect(Object.keys(map).sort()).toEqual([...statuses].sort());
    for (const status of statuses) expect(TONES).toContain(map[status]);
  });

  it("calls the outcomes what they are", () => {
    expect(STATUS_TONES.order.DELIVERED).toBe("success");
    expect(STATUS_TONES.order.CANCELLED).toBe("danger");
    expect(STATUS_TONES.payment.PAID).toBe("success");
    expect(STATUS_TONES.payment.FAILED).toBe("danger");
    expect(STATUS_TONES.application.APPROVED).toBe("success");
    expect(STATUS_TONES.application.REJECTED).toBe("danger");
  });

  it("gives a project's stages their own tones, and only an open one success (SP-8)", () => {
    expect(STATUS_TONES.project).toEqual({ PLANNING: "neutral", DESIGN: "info", BUILDING: "warning", OPEN: "success" });
  });

  it("gives an academy booking its tones (AB-5)", () => {
    expect(STATUS_TONES.registration).toEqual({
      PENDING_PAYMENT: "warning",
      CONFIRMED: "success",
      CANCELLED: "danger",
      ATTENDED: "neutral",
      NO_SHOW: "neutral",
    });
  });

  it("words an academy booking's status for people, not as the API spells it", () => {
    const { container } = render(
      <>
        {REGISTRATION.map((status) => (
          <StatusPill key={status} kind="registration" status={status} />
        ))}
      </>,
    );
    expect(Array.from(container.querySelectorAll("span")).map((pill) => pill.textContent)).toEqual([
      "Awaiting payment",
      "Confirmed",
      "Cancelled",
      "Attended",
      "Missed",
    ]);
    expect(screen.getByText("Awaiting payment")).toHaveClass("text-tone-warning");
    expect(screen.getByText("Confirmed")).toHaveClass("text-tone-success");
    expect(screen.getByText("Cancelled")).toHaveClass("text-tone-danger");
    expect(screen.getByText("Attended")).toHaveClass("text-tone-neutral");
  });

  it("labels a project status for people", () => {
    render(<StatusPill kind="project" status="BUILDING" />);
    expect(screen.getByText("Building")).toHaveClass("text-tone-warning");
  });
});

describe("StatusPill", () => {
  it("renders a readable label in the status's tone", () => {
    render(<StatusPill kind="application" status="UNDER_REVIEW" />);
    const pill = screen.getByText("Under review");
    expect(pill).toHaveClass("text-tone-info", "bg-tone-info-bg", "rounded-pill", "text-caption");
  });

  it("reads PENDING by kind: an order and an application can differ", () => {
    render(
      <>
        <StatusPill kind="order" status="SHIPPED" />
        <StatusPill kind="payment" status="PARTIALLY_REFUNDED" />
      </>,
    );
    expect(screen.getByText("Shipped")).toHaveClass(`text-tone-${STATUS_TONES.order.SHIPPED}`);
    expect(screen.getByText("Partially refunded")).toBeInTheDocument();
  });

  it("falls back to neutral for a status the map does not know yet", () => {
    render(<StatusPill kind="order" status={"ON_HOLD" as OrderStatus} />);
    expect(screen.getByText("On hold")).toHaveClass("text-tone-neutral");
  });

  it("takes a label override", () => {
    render(<StatusPill kind="order" status="PENDING" label="Awaiting payment" />);
    expect(screen.getByText("Awaiting payment")).toBeInTheDocument();
  });

  it("humanises a status", () => {
    expect(statusLabel("REFUND_PENDING")).toBe("Refund pending");
  });
});
