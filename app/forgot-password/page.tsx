/**
 * Request a password reset link.
 */

import type { Metadata } from "next";

import ForgotPasswordClient from "./ForgotPasswordClient";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/forgot-password"),
  title: "Reset your password",
  description: "Request a link to reset your Kuyash Integrated Farm password.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient />;
}
