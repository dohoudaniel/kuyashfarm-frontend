/**
 * A4 PAY-14: a refund pressed again must not send the money again.
 *
 * An administrator whose answer was lost sees an error and presses again. Each
 * opening of the dialog names its refund with one key, so the API can tell a
 * retry from a second refund.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiClient, NetworkError } from "@kuyash/api/client";
import { RefundDialog } from "@kuyash/backoffice/orders/RefundDialog";

const ORDER = { order_number: "KF-20261225-00001", grand_total: "9000.00" };

function keysSent(post: { mock: { calls: unknown[][] } }): (string | undefined)[] {
  return post.mock.calls.map((call) => {
    const options = call[2] as { headers?: Record<string, string> } | undefined;
    return options?.headers?.["Idempotency-Key"];
  });
}

async function refund() {
  await userEvent.type(screen.getByLabelText(/reason/i), "Damaged");
  await userEvent.click(screen.getByRole("button", { name: /refund/i }));
}

describe("refund retries", () => {
  let post: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    post = vi.spyOn(apiClient, "post").mockResolvedValue({});
  });
  afterEach(() => vi.restoreAllMocks());

  it("sends the same key when the answer was lost and it is pressed again", async () => {
    post.mockRejectedValueOnce(new NetworkError());
    render(<RefundDialog order={ORDER} onDone={vi.fn()} onCancel={vi.fn()} />);

    await refund();
    await screen.findByRole("alert");
    await userEvent.click(screen.getByRole("button", { name: /refund/i }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const [first, second] = keysSent(post as never);
    expect(first).toBeTruthy();
    expect(second).toBe(first);
  });

  it("uses another key the next time the dialog is opened", async () => {
    const { unmount } = render(<RefundDialog order={ORDER} onDone={vi.fn()} onCancel={vi.fn()} />);
    await refund();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    unmount();

    render(<RefundDialog order={ORDER} onDone={vi.fn()} onCancel={vi.fn()} />);
    await refund();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));

    const [first, second] = keysSent(post as never);
    expect(second).not.toBe(first);
  });
});
