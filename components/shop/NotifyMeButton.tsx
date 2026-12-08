"use client";

/**
 * "Tell me when this is back", on a sold-out product.
 *
 * Uses the existing restock subscription (`POST /products/<slug>/restock-subscribe/`).
 * The alert goes to the account's email, so a signed-out visitor is sent to
 * sign in and brought back here, rather than shown a button that cannot work.
 *
 * The confirmation is sticky rather than timed: unlike "Added", which the cart
 * badge corroborates, nothing else on screen says the request worked. A failed
 * request leaves the button as it was, so it never claims to have worked.
 */

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, Check } from "lucide-react";

import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui";
import { subscribeToRestock } from "@/lib/api/catalogue";
import { useAuth } from "@/lib/context/AuthContext";

interface Props {
  slug: string;
  name: string;
  label?: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
}

export function NotifyMeButton({ slug, name, label = "Notify me", size = "sm", variant = "secondary" }: Props) {
  const { isAuthenticated } = useAuth();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  if (!isAuthenticated) {
    return (
      <Button
        href={`/login?next=${encodeURIComponent(pathname || "/")}`}
        size={size}
        variant={variant}
        aria-label={`${label}: sign in to be told when ${name} is back`}
      >
        <Bell className="h-4 w-4" aria-hidden />
        {label}
      </Button>
    );
  }

  async function handleNotify() {
    setBusy(true);
    try {
      await subscribeToRestock(slug);
      setSubscribed(true);
    } catch {
      // Left as it was: a failed subscription does not claim to have worked.
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size={size}
      variant={variant}
      onClick={handleNotify}
      loading={busy}
      disabled={subscribed}
      aria-label={subscribed ? `We will tell you when ${name} is back` : `${label}: tell me when ${name} is back`}
    >
      {!busy && (subscribed ? <Check className="h-4 w-4" aria-hidden /> : <Bell className="h-4 w-4" aria-hidden />)}
      {subscribed ? "We'll tell you" : label}
    </Button>
  );
}
