import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/** F7: an approved account's business details and settlement accounts. */

const api = {
  getBusinessProfile: vi.fn(),
  saveBusinessProfile: vi.fn(),
  listBankDetails: vi.fn(),
  addBankDetail: vi.fn(),
  removeBankDetail: vi.fn(),
};
vi.mock("@kuyash/api/business", () => ({
  getBusinessProfile: (...a: unknown[]) => api.getBusinessProfile(...a),
  saveBusinessProfile: (...a: unknown[]) => api.saveBusinessProfile(...a),
  listBankDetails: (...a: unknown[]) => api.listBankDetails(...a),
  addBankDetail: (...a: unknown[]) => api.addBankDetail(...a),
  removeBankDetail: (...a: unknown[]) => api.removeBankDetail(...a),
}));

const { BusinessDetailsSection } =
  await import("@/components/account/BusinessDetailsSection");

const PROFILE = {
  id: "p1",
  business_name: "Ikeja Fresh Foods Ltd",
  business_address: "12 Market Road",
  cac_number_last_four: "8219",
  tax_id_last_four: "",
  created_at: "2026-12-06T00:00:00Z",
};
const BANK = {
  id: "b1",
  bank_name: "GTBank",
  account_name: "Ikeja Fresh Foods Ltd",
  last_four: "6789",
  is_verified: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  api.getBusinessProfile.mockResolvedValue(PROFILE);
  api.listBankDetails.mockResolvedValue([]);
});

describe("business details", () => {
  it("shows the CAC number by its last four and keeps it when left empty", async () => {
    api.saveBusinessProfile.mockResolvedValue({
      ...PROFILE,
      business_address: "14 Market Road",
    });
    render(<BusinessDetailsSection />);

    expect(await screen.findByLabelText(/ending 8219/i)).toHaveValue("");
    const address = screen.getByLabelText(/business address/i);
    await userEvent.clear(address);
    await userEvent.type(address, "14 Market Road");
    await userEvent.click(
      screen.getByRole("button", { name: /save business details/i }),
    );

    await waitFor(() =>
      expect(api.saveBusinessProfile).toHaveBeenCalledWith({
        business_name: "Ikeja Fresh Foods Ltd",
        business_address: "14 Market Road",
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(/saved/i);
  });

  it("asks for a profile before a bank account", async () => {
    api.getBusinessProfile.mockResolvedValue(null);
    render(<BusinessDetailsSection />);

    expect(
      await screen.findByText(/before adding a bank account/i),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/account number/i)).not.toBeInTheDocument();
  });

  it("adds a bank account and lists it by its last four", async () => {
    api.addBankDetail.mockResolvedValue(BANK);
    render(<BusinessDetailsSection />);

    await userEvent.type(await screen.findByLabelText(/^bank/i), "GTBank");
    await userEvent.type(
      screen.getByLabelText(/account name/i),
      "Ikeja Fresh Foods Ltd",
    );
    await userEvent.type(
      screen.getByLabelText(/account number/i),
      "0123456789",
    );
    await userEvent.click(
      screen.getByRole("button", { name: /add bank account/i }),
    );

    expect(await screen.findByText(/GTBank ····6789/)).toBeInTheDocument();
    expect(screen.queryByText(/0123456789/)).not.toBeInTheDocument();
    expect(screen.getByText(/not yet verified/i)).toBeInTheDocument();
  });

  it("hides the add form at three accounts", async () => {
    api.listBankDetails.mockResolvedValue([
      BANK,
      { ...BANK, id: "b2", last_four: "1111" },
      { ...BANK, id: "b3", last_four: "2222" },
    ]);
    render(<BusinessDetailsSection />);

    await screen.findByText(/····2222/);
    expect(
      screen.queryByRole("button", { name: /add bank account/i }),
    ).not.toBeInTheDocument();
  });

  it("removes one", async () => {
    api.listBankDetails.mockResolvedValue([BANK]);
    api.removeBankDetail.mockResolvedValue(undefined);
    render(<BusinessDetailsSection />);

    await userEvent.click(
      await screen.findByRole("button", {
        name: /remove gtbank account ending 6789/i,
      }),
    );

    await waitFor(() =>
      expect(api.removeBankDetail).toHaveBeenCalledWith("b1"),
    );
    expect(screen.queryByText(/····6789/)).not.toBeInTheDocument();
  });

  it("shows the server's refusal", async () => {
    api.addBankDetail.mockRejectedValue(
      new ApiError("Validation failed", 400, {
        detail: ["You can hold at most 3 bank accounts."],
      }),
    );
    render(<BusinessDetailsSection />);

    await userEvent.type(await screen.findByLabelText(/^bank/i), "GTBank");
    await userEvent.type(screen.getByLabelText(/account name/i), "X");
    await userEvent.type(
      screen.getByLabelText(/account number/i),
      "0123456789",
    );
    await userEvent.click(
      screen.getByRole("button", { name: /add bank account/i }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(/at most 3/i);
  });
});
