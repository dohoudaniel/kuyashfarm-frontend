import { describe, expect, it } from "vitest";

import { photoProblem, withFile } from "@kuyash/api/photo-upload";

/**
 * The back office's photograph check and its multipart builder (Phase 6, CMS).
 * The builder's encodings are what the backend's tests pin from the other
 * side (kuyashfarm-backend tests/test_academy_cms.py, TestMultipartWithLists).
 */

const png = new File([new Uint8Array(4)], "a.png", { type: "image/png" });

describe("withFile", () => {
  it("sends JSON fields as a JSON string and other lists as repeated keys", () => {
    const form = withFile(
      { topics: ["A", "B"], specialties: ["X", "Y"], title: "T", gone: undefined, date: null },
      "photo",
      png,
      { json: ["topics"] },
    );

    expect(form.get("topics")).toBe('["A","B"]');
    expect(form.getAll("specialties")).toEqual(["X", "Y"]);
    expect(form.get("title")).toBe("T");
    expect(form.has("gone")).toBe(false);
    expect(form.get("date")).toBe("");
    expect(form.get("photo")).toBeInstanceOf(File);
  });
});

describe("photoProblem", () => {
  it("accepts the four photograph types and refuses others", () => {
    expect(photoProblem(png)).toBe("");
    expect(photoProblem(new File(["x"], "a.gif", { type: "image/gif" }))).toMatch(/jpeg, png/i);
  });

  it("refuses anything over 10 MB", () => {
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.png", { type: "image/png" });
    expect(photoProblem(big)).toMatch(/over 10 MB/);
  });
});
