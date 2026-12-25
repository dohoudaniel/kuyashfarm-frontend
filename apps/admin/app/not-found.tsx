import { Button } from "@kuyash/ui/Button";

/** A wrong address in the back office (A4 FE-17). */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-caption font-semibold text-body">404: page not found</p>
      <h1 className="mt-1 text-h3 font-semibold text-ink">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-small text-body">
        The address may be mistyped, or what it showed has been removed. The menu lists every screen.
      </p>
      <Button href="/" size="sm" className="mt-6">
        Back to the dashboard
      </Button>
    </div>
  );
}
