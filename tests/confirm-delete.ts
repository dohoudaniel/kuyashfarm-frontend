import { expect, type Mock } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * A back-office delete asks first (BF-1, `product-docs/16_FINDINGS_SPEC.md`).
 *
 * Opens the dialog three times through `open`: Cancel sends nothing, Escape
 * sends nothing, and only the confirm button sends the delete, once, with
 * `args`. `says` is what the dialog must name.
 */
export async function expectAsksFirst({
  open,
  title,
  says,
  confirm,
  call,
  args,
}: {
  /** Clicks the row's delete button. */
  open: () => Promise<void>;
  title: RegExp;
  says: RegExp[];
  confirm: RegExp;
  call: Mock;
  args: unknown[];
}) {
  await open();
  let dialog = await screen.findByRole("dialog", { name: title });
  for (const text of says) expect(within(dialog).getByText(text)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(call).not.toHaveBeenCalled();

  await open();
  await screen.findByRole("dialog", { name: title });
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(call).not.toHaveBeenCalled();

  await open();
  dialog = await screen.findByRole("dialog", { name: title });
  await userEvent.click(within(dialog).getByRole("button", { name: confirm }));
  await waitFor(() => expect(call).toHaveBeenCalledTimes(1));
  expect(call).toHaveBeenCalledWith(...args);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}
