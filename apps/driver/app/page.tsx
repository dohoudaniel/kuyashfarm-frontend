import { DriverApp } from "@kuyash/backoffice/driver/DriverApp";

/** Today's round. */
export default function DriverPage() {
  return <DriverApp siteUrl={process.env.SITE_URL ?? ""} />;
}
