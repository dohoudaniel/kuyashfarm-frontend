/**
 * Business profile and settlement accounts for approved wholesale and
 * distributor accounts (F7). CAC, tax and account numbers go in and never
 * come back: the API returns their last four characters.
 */

import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type BusinessProfile = components["schemas"]["BusinessProfile"];
export type BankDetail = components["schemas"]["BankDetail"];

export type BusinessProfileInput = {
  business_name?: string;
  business_address?: string;
  cac_number?: string;
  tax_id?: string;
};

export type BankDetailInput = {
  bank_name: string;
  account_name: string;
  account_number: string;
};

/** `null` until a profile is saved. */
export function getBusinessProfile(): Promise<BusinessProfile | null> {
  return apiClient.get<BusinessProfile | null>("/auth/me/business/");
}

/** Creates the profile when there is none. A number left out is kept. */
export function saveBusinessProfile(
  input: BusinessProfileInput,
): Promise<BusinessProfile> {
  return apiClient.patch<BusinessProfile>("/auth/me/business/", input);
}

export function listBankDetails(): Promise<BankDetail[]> {
  return apiClient.get<BankDetail[]>("/auth/me/business/bank-details/");
}

export function addBankDetail(input: BankDetailInput): Promise<BankDetail> {
  return apiClient.post<BankDetail>("/auth/me/business/bank-details/", input);
}

export async function removeBankDetail(id: string): Promise<void> {
  await apiClient.delete<null>(`/auth/me/business/bank-details/${id}/`);
}
