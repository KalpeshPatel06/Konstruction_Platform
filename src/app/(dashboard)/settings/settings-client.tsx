"use client";

import { useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import type { ProfileRow } from "@/types/database";

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR"];

export function SettingsClient({ profile, email }: { profile: ProfileRow; email: string }) {
  const [form, setForm] = useState({
    business_name: profile.business_name,
    owner_name: profile.owner_name,
    phone: profile.phone ?? "",
    address: profile.address ?? "",
    city: profile.city ?? "",
    state: profile.state ?? "",
    zip_code: profile.zip_code ?? "",
    country: profile.country ?? "",
    currency: profile.currency,
  });
  const [saving, setSaving] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("profiles").update(form as never).eq("id", profile.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Business profile updated");
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Manage your business profile.</p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between mb-6 text-sm text-slate-500 dark:text-slate-400">
          <span>Account email: <strong className="text-slate-700 dark:text-slate-200">{email}</strong></span>
          <span>Member since {formatDate(profile.created_at)}</span>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Business Name *</label>
            <input required value={form.business_name} onChange={(e) => update("business_name", e.target.value)} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Owner Name *</label>
            <input required value={form.owner_name} onChange={(e) => update("owner_name", e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <input value={form.phone} onChange={(e) => update("phone", e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Currency</label>
            <select value={form.currency} onChange={(e) => update("currency", e.target.value)} className="input">
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Address</label>
            <input value={form.address} onChange={(e) => update("address", e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">City</label>
            <input value={form.city} onChange={(e) => update("city", e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">State</label>
            <input value={form.state} onChange={(e) => update("state", e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">ZIP Code</label>
            <input value={form.zip_code} onChange={(e) => update("zip_code", e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Country</label>
            <input value={form.country} onChange={(e) => update("country", e.target.value)} className="input" />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="sm:col-span-2 rounded-md bg-amber-500 text-slate-900 font-medium py-2 text-sm hover:bg-amber-400 disabled:opacity-60 mt-2"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </form>
      </div>
    </div>
  );
}