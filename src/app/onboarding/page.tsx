"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { createClient } from "@/lib/supabase/client";

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR"];

export default function OnboardingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    business_name: "",
    owner_name: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    zip_code: "",
    country: "United States",
    currency: "USD",
  });

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      toast.error("You must be logged in.");
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("profiles").insert({
      user_id: user.id,
      email: user.email,
      ...form,
    } as never);

    setLoading(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Business profile created.");
    router.push("/dashboard");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="flex justify-center mb-8">
          <Logo size="lg" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
          <h1 className="text-lg font-semibold mb-1">Set up your business</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
            This information appears on your dashboard and reports.
          </p>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Business Name" required span2>
              <input
                required
                value={form.business_name}
                onChange={(e) => update("business_name", e.target.value)}
                className="input"
              />
            </Field>
            <Field label="Owner Name" required span2>
              <input
                required
                value={form.owner_name}
                onChange={(e) => update("owner_name", e.target.value)}
                className="input"
              />
            </Field>
            <Field label="Phone">
              <input value={form.phone} onChange={(e) => update("phone", e.target.value)} className="input" />
            </Field>
            <Field label="Currency">
              <select
                value={form.currency}
                onChange={(e) => update("currency", e.target.value)}
                className="input"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Address" span2>
              <input value={form.address} onChange={(e) => update("address", e.target.value)} className="input" />
            </Field>
            <Field label="City">
              <input value={form.city} onChange={(e) => update("city", e.target.value)} className="input" />
            </Field>
            <Field label="State">
              <input value={form.state} onChange={(e) => update("state", e.target.value)} className="input" />
            </Field>
            <Field label="ZIP Code">
              <input value={form.zip_code} onChange={(e) => update("zip_code", e.target.value)} className="input" />
            </Field>
            <Field label="Country">
              <input value={form.country} onChange={(e) => update("country", e.target.value)} className="input" />
            </Field>

            <button
              type="submit"
              disabled={loading}
              className="sm:col-span-2 rounded-md bg-amber-500 text-slate-900 font-medium py-2 text-sm hover:bg-amber-400 disabled:opacity-60 mt-2"
            >
              {loading ? "Saving…" : "Continue to dashboard"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  required,
  span2,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
  span2?: boolean;
}) {
  return (
    <div className={span2 ? "sm:col-span-2" : ""}>
      <label className="block text-sm font-medium mb-1">
        {label} {required && <span className="text-amber-600 dark:text-amber-400">*</span>}
      </label>
      {children}
    </div>
  );
}