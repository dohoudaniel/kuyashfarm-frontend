import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * B1 (backend): changing a password signs out every other session and returns
 * a fresh access token for this one. The client must adopt it, not keep using
 * the token issued before the change.
 */
import { apiClient } from "@kuyash/api/client";
import { changePassword } from "@kuyash/api/auth";

afterEach(() => vi.restoreAllMocks());

describe("changePassword", () => {
  it("adopts the access token the change returns", async () => {
    vi.spyOn(apiClient, "post").mockResolvedValue({ access_token: "fresh-token" });
    const set = vi.spyOn(apiClient, "setAccessToken");

    await changePassword({
      current_password: "old-password-1",
      new_password: "new-password-1",
      new_password_confirm: "new-password-1",
    });

    expect(set).toHaveBeenCalledWith("fresh-token");
  });
});
