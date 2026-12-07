import type { Metadata } from "next";
import { ProgramsClient } from "./ProgramsClient";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/academy/programs"),
  title: "Course Catalog",
  description:
    "Browse 20 NABTEB-certified agricultural programs — from precision farming and aquaculture to agribusiness and sustainable agriculture. Find the right program for your career.",
};

export default function ProgramsPage() {
  return (
    <>
      <ProgramsClient />
    </>
  );
}
