import { expect, type Locator } from "@playwright/test";

/**
 * The visible copy of `element`, once React has taken it over (hydrated it).
 *
 * The server sends a finished-looking form before the page's scripts run.
 * Text typed into a controlled input before hydration is overwritten when
 * React attaches with its own (empty) state. Chromium hydrates before a test
 * can type; WebKit, slower to run the scripts, does not, and the first field
 * filled came back empty. A person on a slow phone who types that fast would
 * see the same; a test types after hydration, as a person nearly always does.
 *
 * Visible only, for the reason the sign-in helpers give: React can briefly
 * hold the outgoing and incoming trees at once, the outgoing one hidden, and
 * WebKit showed it on the register page.
 */
export async function hydrated(element: Locator): Promise<Locator> {
  const visible = element.filter({ visible: true });
  await expect(visible).toHaveCount(1);
  // The element is looked up again on every check. Waiting on the first one
  // found hung forever when React swapped it for a new node as the page
  // streamed in: the old node is never taken over (WebKit, /academy).
  await expect
    .poll(
      () =>
        visible.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps")), undefined, {
          timeout: 2_000,
        }).catch(() => false),
      { message: "React to take the element over", timeout: 20_000 },
    )
    .toBe(true);
  return visible;
}
