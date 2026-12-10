import { beforeEach, describe, expect, it } from "vitest";

import { useCartDrawer } from "@/lib/store/useCartDrawer";

/**
 * Whether the cart drawer is open (Phase 7 step 2, SH-6 and SH-7).
 *
 * It lived in the Navbar's local state, so only the header could open it. The
 * "Added to cart" toast's "View cart" action, on the product page, needs to
 * open it too, and the chat launcher needs to know it is open to hide (D-17).
 */
beforeEach(() => useCartDrawer.setState({ isOpen: false }));

describe("useCartDrawer", () => {
  it("starts closed", () => {
    expect(useCartDrawer.getState().isOpen).toBe(false);
  });

  it("opens from anywhere and closes again", () => {
    useCartDrawer.getState().open();
    expect(useCartDrawer.getState().isOpen).toBe(true);
    useCartDrawer.getState().close();
    expect(useCartDrawer.getState().isOpen).toBe(false);
  });
});
