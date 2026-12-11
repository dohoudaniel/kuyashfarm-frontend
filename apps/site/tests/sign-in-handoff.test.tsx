import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The hand-off after signing in (spec 23 SA-7 mockup, SA-8f). An account
 * bound for its app sees where it is going for 2.5 seconds, then goes; "Go
 * now" leaves at once. Below, the other apps it has, then the shop.
 */

const { SignInHandoff, HANDOFF_MS } = await import("@/components/auth/SignInHandoff");
const { appOf, otherApps } = await import("@kuyash/auth/destination");

const URLS = {
  admin: "https://admin.kuyashfarm.com",
  staff: "https://staff.kuyashfarm.com",
  driver: "https://driver.kuyashfarm.com",
};

const assign = vi.fn();
const realLocation = window.location;

beforeEach(() => {
  assign.mockReset();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...realLocation, assign, host: "kuyashfarm.com", origin: "https://kuyashfarm.com" },
  });
});

afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(window, "location", { configurable: true, value: realLocation });
});

function show(user: { full_name: string; apps: string[] }, destination: string, urls = URLS) {
  render(<SignInHandoff user={user} destination={destination} urls={urls} />);
}

describe("where it is taking you", () => {
  it("greets the person by first name and names the app", () => {
    show({ full_name: "Castro Okafor", apps: ["admin"] }, "https://admin.kuyashfarm.com/");
    expect(screen.getByRole("heading", { level: 1, name: "Welcome back, Castro" })).toBeInTheDocument();
    expect(screen.getByText("Taking you to the back office.")).toBeInTheDocument();
    expect(screen.getByText("admin.kuyashfarm.com")).toBeInTheDocument();
    expect(screen.getByText("Orders, stock, customers and settings")).toBeInTheDocument();
  });

  it("says where a staff member and a driver are going", () => {
    show({ full_name: "Bisi Ade", apps: ["staff"] }, "https://staff.kuyashfarm.com/orders");
    expect(screen.getByText("staff.kuyashfarm.com")).toBeInTheDocument();
    expect(screen.getByText("Orders, stock and deliveries")).toBeInTheDocument();
  });

  it("takes a driver to today's run", () => {
    show({ full_name: "Emeka Musa", apps: ["driver"] }, "https://driver.kuyashfarm.com/");
    expect(screen.getByText("Taking you to today's run.")).toBeInTheDocument();
    expect(screen.getByText("driver.kuyashfarm.com")).toBeInTheDocument();
  });

  it("still greets an account with no name", () => {
    show({ full_name: "  ", apps: ["admin"] }, "https://admin.kuyashfarm.com/");
    expect(screen.getByRole("heading", { level: 1, name: "Welcome back" })).toBeInTheDocument();
  });

  it("tells a screen reader where it is going", () => {
    show({ full_name: "Castro Okafor", apps: ["admin"] }, "https://admin.kuyashfarm.com/");
    expect(screen.getByRole("status")).toHaveTextContent(/taking you to the back office/i);
  });
});

describe("going", () => {
  it("goes after 2.5 seconds, not before", async () => {
    show({ full_name: "Castro Okafor", apps: ["admin"] }, "https://admin.kuyashfarm.com/orders?status=paid");
    expect(HANDOFF_MS).toBe(2500);
    act(() => void vi.advanceTimersByTime(2400));
    expect(assign).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(100));
    expect(assign).toHaveBeenCalledWith("https://admin.kuyashfarm.com/orders?status=paid");
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("goes at once with Go now, which has the focus", async () => {
    show({ full_name: "Castro Okafor", apps: ["admin"] }, "https://admin.kuyashfarm.com/");
    const go = screen.getByRole("button", { name: /go now/i });
    expect(go).toHaveFocus();
    await userEvent.click(go);
    expect(assign).toHaveBeenCalledWith("https://admin.kuyashfarm.com/");
    act(() => void vi.advanceTimersByTime(3000));
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("stops the timer when the person picks somewhere else", async () => {
    show({ full_name: "Castro Okafor", apps: ["admin", "driver"] }, "https://admin.kuyashfarm.com/");
    const shop = screen.getByRole("link", { name: /the shop/i });
    shop.addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(shop);
    act(() => void vi.advanceTimersByTime(3000));
    expect(assign).not.toHaveBeenCalled();
  });
});

describe("somewhere else instead", () => {
  it("lists the driver app for an administrator who also drives, then the shop", () => {
    show({ full_name: "Castro Okafor", apps: ["admin", "driver"] }, "https://admin.kuyashfarm.com/");
    expect(screen.getByText("You also drive for the farm.")).toBeInTheDocument();
    const others = screen.getByRole("list", { name: /somewhere else/i });
    const links = within(others).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["https://driver.kuyashfarm.com/", "/"]);
    expect(links[0]).toHaveTextContent("Driver app");
    expect(links[0]).toHaveTextContent("driver.kuyashfarm.com");
    expect(links[1]).toHaveTextContent("The shop");
    expect(links[1]).toHaveTextContent("kuyashfarm.com");
  });

  it("leaves out an app this build has no address for", () => {
    show({ full_name: "Castro Okafor", apps: ["admin", "driver"] }, "https://admin.kuyashfarm.com/", {
      ...URLS,
      driver: "",
    });
    expect(screen.queryByText("You also drive for the farm.")).not.toBeInTheDocument();
    const links = within(screen.getByRole("list", { name: /somewhere else/i })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/"]);
  });

  it("offers only the shop to an account with one app", () => {
    show({ full_name: "Emeka Musa", apps: ["driver"] }, "https://driver.kuyashfarm.com/");
    const links = within(screen.getByRole("list", { name: /somewhere else/i })).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent("The shop");
  });
});

describe("the card", () => {
  it("covers the whole screen over the farm photo", () => {
    show({ full_name: "Castro Okafor", apps: ["admin"] }, "https://admin.kuyashfarm.com/");
    const page = screen.getByRole("main");
    expect(page).toHaveClass("fixed", "inset-0");
    expect(page.querySelector("img")?.getAttribute("src")).toContain("field-aerial");
  });
});

describe("the page underneath", () => {
  it("cannot be reached by keyboard while the card shows, and comes back after", () => {
    const header = document.createElement("header");
    document.body.appendChild(header);
    const { unmount } = render(
      <SignInHandoff user={{ full_name: "Castro", apps: ["admin"] }} destination="https://admin.kuyashfarm.com/" urls={URLS} />,
    );
    expect(header.inert).toBe(true);
    expect(screen.getByRole("main").closest("[inert]")).toBeNull();
    unmount();
    expect(header.inert).toBe(false);
    header.remove();
  });
});

describe("the helpers", () => {
  it("knows which app a destination is on", () => {
    expect(appOf("https://staff.kuyashfarm.com/orders", URLS)).toBe("staff");
    expect(appOf("https://evil.example/", URLS)).toBeNull();
    expect(appOf("/saved", URLS)).toBeNull();
  });

  it("lists the other configured apps an account has, back office first", () => {
    expect(otherApps({ apps: ["driver", "admin"] }, URLS, "admin")).toEqual([
      { app: "driver", origin: "https://driver.kuyashfarm.com" },
    ]);
    expect(otherApps({ apps: ["admin"] }, URLS, "admin")).toEqual([]);
    expect(otherApps({ apps: ["staff", "driver"] }, { staff: URLS.staff }, "staff")).toEqual([]);
  });
});
