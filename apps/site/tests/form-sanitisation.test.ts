/**
 * Every form's text is cleaned before it is sent (owner request, 17 December).
 *
 * The owner pasted whitespace into the sign-in email field. The server now
 * trims, collapses one-line text, refuses control characters and lowercases
 * email addresses (backend `core/text.py`). The client mirrors the parts a
 * person can see, in one place, so no form has to remember:
 *
 * - On send, the API client trims surrounding whitespace from every text value
 *   and cleans email addresses (trimmed, invisible characters removed,
 *   lowercased, as the server stores them).
 * - Passwords are never changed. A password with spaces at either end is sent
 *   exactly as typed.
 * - `validateFields` refuses control characters with the server's message, so
 *   the person is told before the round-trip.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

import { cleanFormData, cleanRequestBody } from "@kuyash/api/clean";
import { ApiClient } from "@kuyash/api/client";
import { validateEmail, validateFields } from "@kuyash/site-kit/lib/validation";

function envelope(data: unknown = {}) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ success: true, message: "OK", data, errors: [] }),
  } as unknown as Response;
}

describe("cleanRequestBody", () => {
  it("trims the text a person typed", () => {
    expect(cleanRequestBody({ full_name: "  Ada Okoro \n", message: "\tHello,\nthere  " })).toEqual({
      full_name: "Ada Okoro",
      message: "Hello,\nthere",
    });
  });

  it("cleans an email the way the server stores it", () => {
    expect(
      cleanRequestBody({
        email: "  ​Ada@Example.COM﻿ ",
        contact_email: " Sales@Farm.NG ",
        user_email: "\tdriver@farm.ng ",
      }),
    ).toEqual({
      email: "ada@example.com",
      contact_email: "sales@farm.ng",
      user_email: "driver@farm.ng",
    });
  });

  it("never changes a password", () => {
    const body = {
      password: "  spaced out  ",
      password_confirm: "  spaced out  ",
      current_password: " old ",
      new_password: " new one ",
      new_password_confirm: " new one ",
    };

    expect(cleanRequestBody(body)).toEqual(body);
  });

  it("cleans a nested address", () => {
    expect(
      cleanRequestBody({ shipping_address: { recipient_name: " Ada ", street: " 12 Awolowo Road " } }),
    ).toEqual({ shipping_address: { recipient_name: "Ada", street: "12 Awolowo Road" } });
  });

  it("leaves lists alone, so a blog post keeps the space between its spans", () => {
    const content = {
      version: 1,
      blocks: [{ type: "paragraph", text: [{ text: "Hello " }, { text: "world", marks: ["bold"] }] }],
    };

    expect(cleanRequestBody({ content })).toEqual({ content });
  });

  it("keeps numbers, booleans and nulls", () => {
    expect(cleanRequestBody({ quantity: 3, accept_terms: true, image: null })).toEqual({
      quantity: 3,
      accept_terms: true,
      image: null,
    });
  });

  it("does not change the object it was given", () => {
    const body = { full_name: " Ada " };
    cleanRequestBody(body);

    expect(body.full_name).toBe(" Ada ");
  });

  it("passes a top-level list or null straight through", () => {
    expect(cleanRequestBody([" a "])).toEqual([" a "]);
    expect(cleanRequestBody(null)).toBeNull();
  });
});

describe("cleanFormData", () => {
  it("trims text entries, cleans emails, keeps files and passwords", () => {
    const file = new File(["x"], "cac.pdf", { type: "application/pdf" });
    const form = new FormData();
    form.append("business_name", "  Green Acres  ");
    form.append("contact_email", " Ada@Example.com ");
    form.append("password", " as typed ");
    form.append("document", file);

    const cleaned = cleanFormData(form);

    expect(cleaned.get("business_name")).toBe("Green Acres");
    expect(cleaned.get("contact_email")).toBe("ada@example.com");
    expect(cleaned.get("password")).toBe(" as typed ");
    expect(cleaned.get("document")).toBeInstanceOf(File);
  });

  it("keeps repeated keys in order", () => {
    const form = new FormData();
    form.append("specialty_areas", " eggs ");
    form.append("specialty_areas", " poultry ");

    expect(cleanFormData(form).getAll("specialty_areas")).toEqual(["eggs", "poultry"]);
  });
});

describe("the API client cleans what it sends", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let client: ApiClient;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(envelope());
    vi.stubGlobal("fetch", fetchMock);
    client = new ApiClient("http://api.test/api/v1");
  });

  it("signs in with pasted whitespace around the email, password as typed", async () => {
    await client.post("/auth/login/", { email: "  Customer@Example.com \n", password: " pass word " });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: "customer@example.com",
      password: " pass word ",
    });
  });

  it("cleans PATCH and PUT bodies too", async () => {
    await client.patch("/auth/me/", { full_name: " Ada " });
    await client.put("/admin/settings/", { support_phone: " 0803 " });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ full_name: "Ada" });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ support_phone: "0803" });
  });

  it("cleans an upload form", async () => {
    const form = new FormData();
    form.append("business_name", " Green Acres ");
    await client.postForm("/applications/", form);

    const sent = fetchMock.mock.calls[0][1].body as FormData;
    expect(sent.get("business_name")).toBe("Green Acres");
  });
});

describe("validation", () => {
  it("treats whitespace alone as an empty email", () => {
    expect(validateEmail("   \t ")).toBe("Enter an email address.");
  });

  it("accepts an email with pasted whitespace around it", () => {
    expect(validateEmail("  ada@example.com \n")).toBeUndefined();
  });

  it("refuses hidden control characters with the server's message", () => {
    const errors = validateFields(
      { full_name: () => undefined, message: () => undefined },
      { full_name: "Ada\u001b[31m", message: "Hello‮olleh" },
    );

    expect(errors).toEqual({
      full_name: "Remove the hidden control characters from this field.",
      message: "Remove the hidden control characters from this field.",
    });
  });

  it("allows newlines and tabs", () => {
    expect(validateFields({ message: () => undefined }, { message: "Hello,\n\tthere" })).toEqual({});
  });

  it("lets the field's own rule speak first", () => {
    const errors = validateFields({ email: validateEmail }, { email: "not an email\u0007" });

    expect(errors.email).toBe("Enter a valid email address.");
  });
});
