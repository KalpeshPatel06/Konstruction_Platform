"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search, Building2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatCurrency } from "@/lib/format";
import type { SupplierRow } from "@/types/database";

type SupplierForm = {
  name: string;
  company_name: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
};

const emptyForm: SupplierForm = { name: "", company_name: "", email: "", phone: "", address: "", notes: "" };

export function SuppliersClient({
  initialSuppliers,
  purchaseStats,
}: {
  initialSuppliers: SupplierRow[];
  purchaseStats: Record<string, { count: number; total: number }>;
}) {
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [form, setForm] = useState<SupplierForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SupplierRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = suppliers.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      (s.company_name ?? "").toLowerCase().includes(search.toLowerCase())
  );

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(s: SupplierRow) {
    setEditing(s);
    setForm({
      name: s.name,
      company_name: s.company_name ?? "",
      email: s.email ?? "",
      phone: s.phone ?? "",
      address: s.address ?? "",
      notes: s.notes ?? "",
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    if (editing) {
      const { data, error } = await supabase
        .from("suppliers")
        .update(form as never)
        .eq("id", editing.id)
        .select()
        .single();
      setSaving(false);
      if (error) return toast.error(error.message);
      setSuppliers((prev) => prev.map((s) => (s.id === editing.id ? (data as SupplierRow) : s)));
      toast.success("Supplier updated");
    } else {
      const { data, error } = await supabase
        .from("suppliers")
        .insert({ ...form, user_id: user.id } as never)
        .select()
        .single();
      setSaving(false);
      if (error) return toast.error(error.message);
      setSuppliers((prev) => [data as SupplierRow, ...prev]);
      toast.success("Supplier added");
    }
    setModalOpen(false);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const supabase = createClient();
    const { error } = await supabase.from("suppliers").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (error) return toast.error("Could not delete — supplier may be linked to existing products or purchases.");
    setSuppliers((prev) => prev.filter((s) => s.id !== deleteTarget.id));
    toast.success("Supplier deleted");
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Suppliers</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Manage the vendors you purchase materials from.</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400"
        >
          <Plus size={16} /> Add Supplier
        </button>
      </div>

      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search suppliers…"
          className="input pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
          <Building2 className="mx-auto mb-3 text-slate-400 dark:text-slate-500" size={32} />
          <h2 className="font-medium text-slate-900 dark:text-white">No suppliers yet</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">Add your first supplier to start recording purchases.</p>
          <button
            onClick={openAdd}
            className="inline-block rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400"
          >
            Add Supplier
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs uppercase">
              <tr>
                <th className="text-left px-4 py-3">Name</th>
                <th className="text-left px-4 py-3">Company</th>
                <th className="text-left px-4 py-3">Contact</th>
                <th className="text-left px-4 py-3">Orders</th>
                <th className="text-left px-4 py-3">Total Spent</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((s) => {
                const stats = purchaseStats[s.id] ?? { count: 0, total: 0 };
                return (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{s.name}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{s.company_name || "—"}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {s.email || s.phone || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{stats.count}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(stats.total)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEdit(s)} className="text-slate-400 dark:text-slate-500 hover:text-amber-600 dark:hover:text-amber-400">
                          <Pencil size={16} />
                        </button>
                        <button onClick={() => setDeleteTarget(s)} className="text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Supplier" : "Add Supplier"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Supplier Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Company Name</label>
            <input
              value={form.company_name}
              onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              className="input"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input"
              rows={3}
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-amber-500 text-slate-900 font-medium py-2 text-sm hover:bg-amber-400 disabled:opacity-60"
          >
            {saving ? "Saving…" : editing ? "Save changes" : "Add supplier"}
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete supplier?"
        description={`This will permanently remove "${deleteTarget?.name}". This can't be undone.`}
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}