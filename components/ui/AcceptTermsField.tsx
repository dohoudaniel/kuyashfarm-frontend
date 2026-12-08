"use client";

/**
 * "I accept the terms and privacy policy", required at registration and
 * checkout (F9). The server records which versions were in force; this only
 * asks. The links open in a new tab so a half-filled form is not lost.
 */

import Link from "next/link";

interface AcceptTermsFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  id?: string;
}

export function AcceptTermsField({
  checked,
  onChange,
  error,
  id = "accept_terms",
}: AcceptTermsFieldProps) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <input
          id={id}
          name="accept_terms"
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-3.5 h-5 w-5 shrink-0 rounded border-control accent-action focus:ring-action"
        />
        <label htmlFor={id} className="block min-h-11 py-3 text-small text-body">
          I accept the{" "}
          <Link
            href="/terms"
            target="_blank"
            className="font-medium text-action underline"
          >
            Terms &amp; Conditions
          </Link>{" "}
          and the{" "}
          <Link
            href="/privacy"
            target="_blank"
            className="font-medium text-action underline"
          >
            Privacy Policy
          </Link>
          .
        </label>
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-sm text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}
