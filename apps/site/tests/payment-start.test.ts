import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Starting a Paystack payment as a guest.
 *
 * The API only lets a signed-out caller touch an order when `?email=` matches
 * the email it was placed with, because order numbers are guessable
 * (`orders/views.py`, `_assert_may_view`). `startPayment` never sent it, so a
 * guest who chose card at checkout got a 403 instead of the Paystack page.
 * Found in Phase 4 while adding "try payment again"; the e2e suite only
 * checked out guests with cash on delivery.
 */

const post = vi.fn();
vi.mock("@kuyash/api/client", () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));

const { startPayment } = await import("@kuyash/api/orders");

beforeEach(() => {
  vi.clearAllMocks();
  post.mockResolvedValue({ authorization_url: "https://checkout.paystack.com/x", reference: "KF-1-01" });
});

describe("startPayment", () => {
  it("sends a guest's email, so the API can check the order is theirs", async () => {
    await startPayment("KF-1001", "Ada@Example.com");
    expect(post).toHaveBeenCalledWith("/payments/paystack/KF-1001/initialize/?email=Ada%40Example.com");
  });

  it("sends no email for a signed-in customer, whose session proves ownership", async () => {
    await startPayment("KF-1001");
    expect(post).toHaveBeenCalledWith("/payments/paystack/KF-1001/initialize/");
  });
});
