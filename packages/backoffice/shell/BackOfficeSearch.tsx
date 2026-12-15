"use client";

/**
 * "Search orders, products and people" (spec 23 SA-7, approved; API SA-8a.9).
 *
 * One request per pause in typing, one answer with a section per kind. The
 * server decides which sections an account may see: `products` and `people`
 * come back null without the ability, and their headings are not drawn.
 *
 * An ARIA combobox: the input keeps focus, arrows move through the options,
 * Enter opens one, Escape closes the list and then clears the box. "/" puts
 * focus here from anywhere that is not already a text field.
 */

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";

import { searchBackOffice, type SearchResults } from "@kuyash/api/admin";
import { statusLabel } from "@kuyash/ui/status";
import { stageOf } from "../orders/stages";
import { IconButton } from "@kuyash/ui/IconButton";
import { cn } from "@kuyash/ui/utils";

import { useBackofficeRouting } from "../routing";

/** Matches the API: a single letter matches half the database. */
const MIN_LENGTH = 2;
const PAUSE_MS = 250;

interface Option {
  id: string;
  group: "Orders" | "Products" | "People";
  title: string;
  detail: string;
  href: string;
}

function optionsOf(results: SearchResults, href: (screen: string) => string, idBase: string): Option[] {
  const out: Option[] = [];
  results.orders.forEach((order) =>
    out.push({
      id: `${idBase}-o-${order.order_number}`,
      group: "Orders",
      title: order.customer_name,
      // The stage the orders list shows ("Payment failed", "To confirm"), not the raw status (P8-F-12).
      detail: `${order.order_number} · ${stageOf(order).label}`,
      href: href(`/orders?search=${encodeURIComponent(order.order_number)}`),
    }),
  );
  results.products?.forEach((product) =>
    out.push({
      id: `${idBase}-p-${product.slug}`,
      group: "Products",
      title: product.name,
      detail: product.is_active ? product.sku : `${product.sku} · hidden from the shop`,
      href: href(`/products?search=${encodeURIComponent(product.sku)}`),
    }),
  );
  results.people?.forEach((person) =>
    out.push({
      id: `${idBase}-u-${person.id}`,
      group: "People",
      title: person.full_name || person.email,
      detail: person.full_name ? person.email : statusLabel(person.role),
      href: href(`/users?search=${encodeURIComponent(person.email)}`),
    }),
  );
  return out;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

export function BackOfficeSearch({
  autoFocus = false,
  shortcut = true,
  onDone,
  className,
}: {
  autoFocus?: boolean;
  /** Listen for "/". Only one search box on the page should. */
  shortcut?: boolean;
  /** Called after an option is opened (the phone's sheet closes itself). */
  onDone?: () => void;
  className?: string;
}) {
  const router = useRouter();
  const routing = useBackofficeRouting();
  const idBase = useId();
  const listId = `${idBase}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const asked = useRef(0);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const term = query.trim();
  const options = results ? optionsOf(results, routing.href, idBase) : [];

  useEffect(() => {
    if (!shortcut) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shortcut]);

  useEffect(() => {
    if (term.length < MIN_LENGTH) return;
    const ticket = ++asked.current;
    const timer = window.setTimeout(() => {
      setBusy(true);
      searchBackOffice(term)
        .then((found) => {
          // Only the latest question's answer: a slow early reply must not
          // replace a later one.
          if (ticket !== asked.current) return;
          setResults(found);
          setFailed(false);
          setActive(-1);
        })
        .catch(() => {
          if (ticket === asked.current) setFailed(true);
        })
        .finally(() => {
          if (ticket === asked.current) setBusy(false);
        });
    }, PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [term]);

  function change(value: string) {
    setQuery(value);
    setOpen(true);
    if (value.trim().length < MIN_LENGTH) {
      asked.current++;
      setResults(null);
      setBusy(false);
      setFailed(false);
      setActive(-1);
    }
  }

  function follow(option: Option) {
    setOpen(false);
    setQuery("");
    setResults(null);
    router.push(option.href);
    onDone?.();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && options.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((index) => (index + 1) % options.length);
    } else if (event.key === "ArrowUp" && options.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((index) => (index <= 0 ? options.length - 1 : index - 1));
    } else if (event.key === "Enter" && open && active >= 0 && options[active]) {
      event.preventDefault();
      follow(options[active]);
    } else if (event.key === "Escape") {
      if (open && term) {
        event.preventDefault();
        setOpen(false);
      } else if (query) {
        event.preventDefault();
        change("");
      }
    }
  }

  const showList = open && term.length >= MIN_LENGTH;
  const groups = (["Orders", "Products", "People"] as const).filter((group) =>
    options.some((option) => option.group === group),
  );

  return (
    <div className={cn("relative", className)}>
      <label className="relative flex h-11 items-center text-body">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 h-5 w-5" />
        <span className="sr-only">Search the back office</span>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? options[active]?.id : undefined}
          autoFocus={autoFocus}
          value={query}
          onChange={(event) => change(event.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          placeholder="Search orders, products and people"
          autoComplete="off"
          spellCheck={false}
          className={cn(
            "h-11 w-full min-w-0 rounded-input border border-control bg-white pl-11 pr-12 text-small text-ink outline-none placeholder:text-body",
            "focus:border-action focus:ring-3 focus:ring-action/15 [&::-webkit-search-cancel-button]:hidden",
          )}
        />
        {busy ? (
          <Loader2 aria-hidden className="absolute right-3.5 h-4 w-4 animate-spin" />
        ) : query ? (
          <IconButton
            icon={X}
            label="Clear the search"
            onClick={() => {
              change("");
              inputRef.current?.focus();
            }}
            className="absolute right-0 rounded-pill"
          />
        ) : (
          shortcut && (
            <kbd
              aria-hidden
              className="pointer-events-none absolute right-3 hidden rounded-input border border-b-2 border-border px-1.5 py-0.5 text-caption font-semibold text-body min-[1180px]:inline"
            >
              /
            </kbd>
          )
        )}
      </label>

      <div
        id={listId}
        role="listbox"
        aria-label="Search results"
        hidden={!showList}
        className="absolute inset-x-0 top-full z-50 mt-2 max-h-[min(28rem,70vh)] overflow-y-auto rounded-card border border-border bg-white p-2 text-ink shadow-dropdown"
      >
        {failed ? (
          <p role="status" className="px-3 py-4 text-small text-body">
            Search is not answering. Try again in a moment.
          </p>
        ) : results && options.length === 0 ? (
          <p role="status" className="px-3 py-4 text-small text-body">
            Nothing matches &ldquo;{term}&rdquo;.
          </p>
        ) : (
          groups.map((group) => (
            <div key={group} role="group" aria-label={group} className="py-1">
              <p aria-hidden className="px-3 pb-1 pt-2 text-caption font-semibold text-label">
                {group}
              </p>
              {options
                .filter((option) => option.group === group)
                .map((option) => {
                  const index = options.indexOf(option);
                  return (
                    <div
                      key={option.id}
                      id={option.id}
                      role="option"
                      aria-selected={index === active}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => follow(option)}
                      onMouseEnter={() => setActive(index)}
                      className={cn(
                        "flex min-h-11 cursor-pointer flex-col justify-center rounded-input px-3 py-1.5",
                        index === active && "bg-wash",
                      )}
                    >
                      <span className="text-small font-medium text-ink">{option.title}</span>
                      <span className="text-caption text-body">{option.detail}</span>
                    </div>
                  );
                })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
