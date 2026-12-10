import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `resendVerification` sends `next` only when there is one (NV-5, spec 17):
 * the API puts it on the new verification link.
 */

const post = vi.fn();
vi.mock("@kuyash/api/client", () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));

const { resendVerification } = await import("@kuyash/api/auth");

beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue(null);
});

describe("resendVerification", () => {
  it("sends the address and the page to return to", async () => {
    await resendVerification("ada@example.com", "/become-wholesaler");
    expect(post).toHaveBeenCalledWith("/auth/resend-verification/", {
      email: "ada@example.com",
      next: "/become-wholesaler",
    });
  });

  it("sends only the address without a page", async () => {
    await resendVerification("ada@example.com");
    expect(post).toHaveBeenCalledWith("/auth/resend-verification/", { email: "ada@example.com" });
  });

  it("sends an empty body signed in with nothing to add, as before", async () => {
    await resendVerification();
    expect(post).toHaveBeenCalledWith("/auth/resend-verification/", {});
  });
});
