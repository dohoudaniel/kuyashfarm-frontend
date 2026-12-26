import { expect, test, type APIRequestContext } from "@playwright/test";

import { ADMIN, STAFF_PASSWORD, signIn } from "./staff";
import { verifyByEmail } from "./verify-email";

/**
 * The local walk's findings, walked again (spec 18).
 *
 * The walk of 9 December 2026 found two back-office jobs that could not be
 * done at all: checking in a guest who pays at the farm, and reviewing an
 * application with anything more than its business name in view. The cash on
 * delivery flow is in `back-office.spec.ts`, extended from the delivery
 * journey it belongs to.
 *
 * Test-only accounts on a local API; never a real person's.
 */

const API = process.env.E2E_API_URL ?? "http://127.0.0.1:8000/api/v1";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n");

test.use({ contextOptions: { reducedMotion: "reduce" } });

async function staffToken(request: APIRequestContext): Promise<string> {
  const response = await request.post(`${API}/auth/login/`, {
    data: { email: ADMIN, password: STAFF_PASSWORD },
  });
  return (await response.json()).data.access_token;
}

test.describe("paying for a class at the farm (AP-1 to AP-3)", () => {
  test("a pay-on-arrival booking is marked paid and attended in one step", async ({
    page,
    request,
  }) => {
    // Attendance is offered only from the day of the class (P8-F-10), and the
    // seed's classes are weeks away: this one starts in five minutes.
    const headers = { Authorization: `Bearer ${await staffToken(request)}` };
    const instructors = (await (await request.get(`${API}/staff/academy/instructors/`, { headers })).json())
      .data as Array<{ id: string }>;
    expect(instructors.length, "the seed should provide an instructor").toBeGreaterThan(0);
    const made = await request.post(`${API}/staff/academy/manage/classes/`, {
      headers,
      data: {
        title: `Gate day ${Date.now()}`,
        description: "A class that happens today.",
        scheduled_date: new Date(Date.now() + 5 * 60_000).toISOString(),
        duration: "2 hours",
        location: "The farm",
        price: "5000.00",
        instructor: instructors[0].id,
        total_seats: 5,
        is_active: true,
      },
    });
    expect(made.status(), await made.text()).toBe(201);
    const { slug } = (await made.json()).data as { slug: string };

    // Booked the way a guest books one: held, awaiting payment.

    const email = `e2e-gate-${Date.now()}@example.com`;
    const booked = await request.post(`${API}/academy/classes/${slug}/register/`, {
      data: { full_name: "Ngozi Eze", email, phone: "08031234567" },
    });
    expect(booked.status(), await booked.text()).toBe(201);
    const registration = (await booked.json()).data;
    expect(registration.status).toBe("PENDING_PAYMENT");
    const reference: string = registration.reference;

    await signIn(page, ADMIN, "/admin/academy");
    await page.getByRole("searchbox", { name: /search bookings/i }).fill(reference);
    const row = page.getByRole("row").filter({ hasText: reference });
    await expect(row).toBeVisible();

    // Only what the API accepts for an unpaid booking: no "Mark attended" alone.
    await expect(row.getByRole("button", { name: /^mark attended/i })).toHaveCount(0);

    await row.getByRole("button", { name: `Paid and attended: ${reference}` }).click();
    const form = page.getByRole("form", { name: `Payment for ${reference}` });
    await form.getByLabel("Paid by").selectOption({ label: "Card machine (POS)" });
    await form.getByLabel("Reference").fill("POS-E2E-1");
    await form.getByRole("button", { name: "Record payment and mark attended" }).click();

    await expect(page.getByText(/payment recorded and ngozi eze marked as attended/i)).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: reference }).getByText("Attended").first()).toBeVisible();

    const after = await request.get(`${API}/staff/academy/registrations/?search=${reference}`, {
      headers: { Authorization: `Bearer ${await staffToken(request)}` },
    });
    const rows = (await after.json()).data.results as Array<{ reference: string; status: string }>;
    expect(rows.find((r) => r.reference === reference)?.status).toBe("ATTENDED");
  });
});

test.describe("reviewing an application (AR-1 to AR-3)", () => {
  test("is done from its detail row, with a document downloaded", async ({ page, request }) => {
    // ── An applicant, verified, who applies and uploads their CAC certificate
    const stamp = Date.now();
    const email = `e2e-applicant-${stamp}@example.com`;
    const password = "AnExampleP4ssword!";
    const registered = await request.post(`${API}/auth/register/`, {
      data: { email, password, password_confirm: password, full_name: "Bola Adeyemi", accept_terms: true },
    });
    expect(registered.status()).toBe(202);
    await verifyByEmail(request, email);
    const login = await request.post(`${API}/auth/login/`, { data: { email, password } });
    const asApplicant = { Authorization: `Bearer ${(await login.json()).data.access_token}` };

    const states = (await (await request.get(`${API}/states/`)).json()).data as Array<{ id: string }>;
    const business = `E2E Foods ${stamp} Ltd`;
    const submitted = await request.post(`${API}/applications/`, {
      headers: asApplicant,
      data: {
        application_type: "WHOLESALE",
        business_name: business,
        business_address: "12 Market Road, Lafia",
        cac_number: "RC-4478219",
        years_in_business: 6,
        state_ids: [states[0]!.id],
        monthly_volume_capacity: "20 tonnes",
        warehouse_info: "Cold room, 200 square metres",
        contact_person: "Bola Adeyemi",
        contact_email: email,
        contact_phone: "08039876543",
        trade_references: "Lafia Grains Ltd",
      },
    });
    expect(submitted.status(), await submitted.text()).toBe(201);
    const applicationId: string = (await submitted.json()).data.id;

    const uploaded = await request.post(`${API}/applications/${applicationId}/documents/`, {
      headers: asApplicant,
      multipart: {
        document_type: "CAC_CERTIFICATE",
        file: { name: "cac.pdf", mimeType: "application/pdf", buffer: PDF },
      },
    });
    expect(uploaded.status(), await uploaded.text()).toBe(201);

    // ── A reviewer reads it in full, downloads the certificate, claims it ───
    await signIn(page, ADMIN, "/admin/applications");
    const row = page.getByRole("row").filter({ hasText: business });
    await row.getByRole("button", { name: `Details for ${business}` }).click();

    const details = page.getByRole("region", { name: `${business} in full` });
    await expect(details.getByText("12 Market Road, Lafia")).toBeVisible();
    await expect(details.getByText("20 tonnes")).toBeVisible();
    await expect(details.getByText("Lafia Grains Ltd")).toBeVisible();
    // The value never reaches the browser; only that it was given.
    await expect(details.getByText("Provided", { exact: true })).toBeVisible();
    await expect(page.getByText("RC-4478219")).toHaveCount(0);

    const download = page.waitForEvent("download");
    await details.getByRole("button", { name: "Download CAC certificate (cac.pdf)" }).click();
    expect((await download).suggestedFilename()).toBe("cac.pdf");

    // Claimed by this reviewer, it can be decided but not claimed again.
    await row.getByRole("button", { name: `Claim ${business}` }).click();
    await expect(page.getByText(/application claimed/i)).toBeVisible();
    await expect(row.getByRole("button", { name: `Claim ${business}` })).toHaveCount(0);

    await row.getByRole("button", { name: `Approve ${business}` }).click();
    const approve = page.getByRole("form", { name: `Approve ${business}` });
    await approve.getByRole("button", { name: "Approve application" }).click();
    await expect(page.getByText(`${business} approved.`)).toBeVisible();

    // Decided: the decision shows, the actions do not.
    await expect(row.getByText(/^Approved by E2E Administrator on /)).toBeVisible();
    await expect(row.getByRole("button", { name: /^(approve|reject|claim)\b/i })).toHaveCount(0);
  });
});
