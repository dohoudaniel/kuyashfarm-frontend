"use client";

/**
 * Business details and settlement accounts (F7), for approved wholesale and
 * distributor accounts only.
 *
 * CAC, tax and account numbers are write-only: what is on file shows as its
 * last four characters, and a number field left empty keeps the one on file.
 */

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";

import { FormField } from "@/components/ui/FormField";
import { ApiError } from "@/lib/api/client";
import {
  addBankDetail,
  getBusinessProfile,
  listBankDetails,
  removeBankDetail,
  saveBusinessProfile,
  type BankDetail,
  type BusinessProfile,
  type BusinessProfileInput,
} from "@/lib/api/business";

const MAX_ACCOUNTS = 3;

function messageOf(caught: unknown, fallback: string): string {
  if (caught instanceof ApiError) {
    const fields = Object.values(caught.fieldErrors ?? {}).flat();
    return fields[0] ?? caught.message;
  }
  return fallback;
}

export function BusinessDetailsSection() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [banks, setBanks] = useState<BankDetail[]>([]);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [cac, setCac] = useState("");
  const [taxId, setTaxId] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);

  const [bankName, setBankName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [adding, setAdding] = useState(false);
  const [bankError, setBankError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([getBusinessProfile(), listBankDetails()])
      .then(([loadedProfile, loadedBanks]) => {
        if (cancelled) return;
        setProfile(loadedProfile);
        setBanks(loadedBanks);
        setName(loadedProfile?.business_name ?? "");
        setAddress(loadedProfile?.business_address ?? "");
      })
      .catch((caught) => {
        if (!cancelled)
          setLoadError(
            messageOf(caught, "Your business details could not load."),
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setSaveError("");
    setSaved(false);
    const input: BusinessProfileInput = {
      business_name: name,
      business_address: address,
    };
    // Empty means "keep what is on file", not "erase it".
    if (cac.trim()) input.cac_number = cac.trim();
    if (taxId.trim()) input.tax_id = taxId.trim();
    try {
      setProfile(await saveBusinessProfile(input));
      setCac("");
      setTaxId("");
      setSaved(true);
    } catch (caught) {
      setSaveError(messageOf(caught, "Your business details were not saved."));
    } finally {
      setSaving(false);
    }
  }

  async function onAdd(event: React.FormEvent) {
    event.preventDefault();
    setAdding(true);
    setBankError("");
    try {
      const bank = await addBankDetail({
        bank_name: bankName,
        account_name: accountName,
        account_number: accountNumber,
      });
      setBanks((current) => [...current, bank]);
      setBankName("");
      setAccountName("");
      setAccountNumber("");
    } catch (caught) {
      setBankError(messageOf(caught, "The bank account was not added."));
    } finally {
      setAdding(false);
    }
  }

  async function onRemove(id: string) {
    setBankError("");
    try {
      await removeBankDetail(id);
      setBanks((current) => current.filter((bank) => bank.id !== id));
    } catch (caught) {
      setBankError(messageOf(caught, "The bank account was not removed."));
    }
  }

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-small text-body">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading your
        business details…
      </p>
    );
  }
  if (loadError) {
    return (
      <p role="alert" className="text-small text-tone-danger">
        {loadError}
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={onSave}
        className="space-y-4"
        aria-label="Business details"
      >
        <FormField
          label="Business name"
          name="business_name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <div>
          <label
            htmlFor="business_address"
            className="mb-1.5 block text-small font-medium text-body"
          >
            Business address
          </label>
          <textarea
            id="business_address"
            name="business_address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
            rows={3}
            className="w-full rounded-xl border border-control bg-white px-4 py-3 text-small focus:border-primary focus:outline-none"
          />
        </div>
        <FormField
          label={
            profile?.cac_number_last_four
              ? `CAC number (on file: ending ${profile.cac_number_last_four})`
              : "CAC number"
          }
          name="cac_number"
          value={cac}
          onChange={(e) => setCac(e.target.value)}
          placeholder={
            profile?.cac_number_last_four ? "Leave empty to keep it" : ""
          }
        />
        <FormField
          label={
            profile?.tax_id_last_four
              ? `Tax ID (on file: ending ${profile.tax_id_last_four})`
              : "Tax ID"
          }
          name="tax_id"
          value={taxId}
          onChange={(e) => setTaxId(e.target.value)}
          placeholder={
            profile?.tax_id_last_four ? "Leave empty to keep it" : ""
          }
        />
        {saveError && (
          <p role="alert" className="text-small text-tone-danger">
            {saveError}
          </p>
        )}
        {saved && (
          <p role="status" className="text-small text-label">
            Business details saved.
          </p>
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-action min-h-11 px-5 py-2.5 text-small font-semibold text-white transition-colors duration-200 hover:bg-action-hover disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save business details"}
        </button>
      </form>

      <section aria-labelledby="bank-accounts-heading" className="space-y-4">
        <div>
          <h3
            id="bank-accounts-heading"
            className="text-base font-semibold text-ink"
          >
            Settlement bank accounts
          </h3>
          <p className="text-small text-body">
            Up to {MAX_ACCOUNTS}. We email you whenever one is added or removed.
          </p>
        </div>

        {banks.length > 0 && (
          <ul className="divide-y divide-edge/60 rounded-xl border border-edge/60">
            {banks.map((bank) => (
              <li
                key={bank.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="text-small">
                  <p className="font-medium text-ink">
                    {bank.bank_name} ····{bank.last_four}
                  </p>
                  <p className="text-body">
                    {bank.account_name} ·{" "}
                    {bank.is_verified ? "Verified" : "Not yet verified"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(bank.id)}
                  aria-label={`Remove ${bank.bank_name} account ending ${bank.last_four}`}
                  className="rounded-full p-2 text-body transition-colors hover:bg-mist hover:text-tone-danger"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}

        {bankError && (
          <p role="alert" className="text-small text-tone-danger">
            {bankError}
          </p>
        )}

        {!profile ? (
          <p className="text-small text-body">
            Save your business details before adding a bank account.
          </p>
        ) : banks.length < MAX_ACCOUNTS ? (
          <form
            onSubmit={onAdd}
            className="space-y-4"
            aria-label="Add a bank account"
          >
            <FormField
              label="Bank"
              name="bank_name"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              required
            />
            <FormField
              label="Account name"
              name="account_name"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              required
            />
            <FormField
              label="Account number"
              name="account_number"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              autoComplete="off"
              required
            />
            <button
              type="submit"
              disabled={adding}
              className="inline-flex items-center gap-2 rounded-full border border-edge bg-white min-h-11 px-5 py-2.5 text-small font-semibold text-body transition-colors duration-200 hover:bg-mist disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden />
              {adding ? "Adding…" : "Add bank account"}
            </button>
          </form>
        ) : null}
      </section>
    </div>
  );
}
