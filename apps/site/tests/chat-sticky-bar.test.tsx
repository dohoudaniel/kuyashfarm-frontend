import { createRef } from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * On a phone the product page pins an "Add" bar to the foot of the screen once
 * the real button has scrolled away. The chat button sat on top of it: a tap on
 * the right half of "Add" opened the chat (A4 UX-2).
 */

vi.mock("next/navigation", () => ({ usePathname: () => "/shop/fruits/bananas" }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => Promise.resolve(null) }));

const { ChatWidget } = await import("@/components/chat/ChatWidget");
const { StickyAddBar } = await import("@/components/shop/StickyAddBar");

let seen: (visible: boolean) => void;
const realObserver = globalThis.IntersectionObserver;

beforeEach(() => {
  globalThis.IntersectionObserver = class {
    constructor(callback: IntersectionObserverCallback) {
      seen = (visible) => callback([{ isIntersecting: visible } as IntersectionObserverEntry], this as never);
    }
    observe() {}
    disconnect() {}
  } as never;
});
afterEach(() => {
  globalThis.IntersectionObserver = realObserver;
});

function show(withBar = true) {
  const watched = createRef<HTMLDivElement>();
  const tree = (bar: boolean) => (
    <>
      <div ref={watched} />
      {bar && <StickyAddBar watchRef={watched} price="100.00" productName="Bananas" onAdd={() => {}} busy={false} added={false} />}
      <ChatWidget />
    </>
  );
  const view = render(tree(withBar));
  return { leave: () => view.rerender(tree(false)) };
}

const chat = () => screen.getByRole("button", { name: "Chat with us" });
const LIFTED = "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]";

describe("the chat button and the phone's Add bar", () => {
  it("rises above the bar while it shows, on phones only", () => {
    show();
    expect(chat()).toHaveClass("bottom-4");

    act(() => seen(false));
    expect(chat()).toHaveClass(LIFTED, "md:bottom-6");
    expect(chat()).not.toHaveClass("bottom-4");

    act(() => seen(true));
    expect(chat()).toHaveClass("bottom-4");
  });

  it("comes back down when the page with the bar is left", () => {
    const { leave } = show();
    act(() => seen(false));
    expect(chat()).toHaveClass(LIFTED);
    act(() => leave());
    expect(chat()).toHaveClass("bottom-4");
  });
});
