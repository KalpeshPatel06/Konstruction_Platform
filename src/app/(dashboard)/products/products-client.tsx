"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search, Package, ArrowUpDown } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/format";
import type { ProductRow, CategoryRow, SupplierRow } from "@/types/database";

const DEFAULT_CATEGORIES = [
  "Cement", "Lumber", "Steel", "Bricks", "Blocks", "Sand", "Gravel", "Roofing", "Plumbing", "Electrical", "Tools", "Other",
];

type ProductForm = {
  name: string;
  sku: string;
  category_id: string;
  supplier_id: string;
  description: string;
  unit: string;
  cost_price: string;
  selling_price: string;
  minimum_stock: string;
  current_stock: string;
  status: "active" | "archived";
};

const emptyForm: ProductForm = {
  name: "",
  sku: "",
  category_id: "",
  supplier_id: "",
  description: "",
  unit: "unit",
  cost_price: "",
  selling_price: "",
  minimum_stock: "0",
  current_stock: "0",
  status: "active",
};

type SortKey = "name" | "cost_price" | "selling_price" | "current_stock";

export function ProductsClient({
  initialProducts,
  initialCategories,
  suppliers,
}: {
  initialProducts: ProductRow[];
  initialCategories: CategoryRow[];
  suppliers: SupplierRow[];
}) {
  const [products, setProducts] = useState(initialProducts);
  const [categories, setCategories] = useState(initialCategories);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [newCategory, setNewCategory] = useState("");
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? "Uncategorized";
  const supplierName = (id: string | null) => suppliers.find((s) => s.id === id)?.name ?? "—";

  const filtered = useMemo(() => {
    let list = products.filter(
      (p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase())
    );
    if (categoryFilter !== "all") list = list.filter((p) => p.category_id === categoryFilter);
    list = [...list].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const cmp = typeof av === "string" ? av.localeCompare(bv as string) : (av as number) - (bv as number);
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [products, search, categoryFilter, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setShowNewCategory(false);
    setNewCategory("");
    setModalOpen(true);
  }

  function openEdit(p: ProductRow) {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      category_id: p.category_id ?? "",
      supplier_id: p.supplier_id ?? "",
      description: p.description ?? "",
      unit: p.unit,
      cost_price: String(p.cost_price),
      selling_price: String(p.selling_price),
      minimum_stock: String(p.minimum_stock),
      current_stock: String(p.current_stock),
      status: p.status,
    });
    setShowNewCategory(false);
    setModalOpen(true);
  }

  async function handleCreateCategory() {
    if (!newCategory.trim()) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase
      .from("categories")
      .insert({ name: newCategory.trim(), user_id: user.id } as never)
      .select()
      .single();
    if (error) return toast.error(error.message);
    const cat = data as CategoryRow;
    setCategories((prev) => [...prev, cat].sort((a, b) => a.name.localeCompare(b.name)));
    setForm((f) => ({ ...f, category_id: cat.id }));
    setNewCategory("");
    setShowNewCategory(false);
    toast.success(`Category "${cat.name}" created`);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const payload = {
      name: form.name,
      sku: form.sku,
      category_id: form.category_id || null,
      supplier_id: form.supplier_id || null,
      description: form.description || null,
      unit: form.unit,
      cost_price: Number(form.cost_price) || 0,
      selling_price: Number(form.selling_price) || 0,
      minimum_stock: Number(form.minimum_stock) || 0,
      status: form.status,
    };

    if (editing) {
      const { data, error } = await supabase
        .from("products")
        .update(payload as never)
        .eq("id", editing.id)
        .select()
        .single();
      setSaving(false);
      if (error) return toast.error(error.message);
      setProducts((prev) => prev.map((p) => (p.id === editing.id ? (data as ProductRow) : p)));
      toast.success("Product updated");
    } else {
      const initialStock = Number(form.current_stock) || 0;
      const { data, error } = await supabase
        .from("products")
        .insert({ ...payload, user_id: user.id, current_stock: initialStock } as never)
        .select()
        .single();
      if (error) {
        setSaving(false);
        return toast.error(error.message.includes("unique") ? "SKU already in use." : error.message);
      }
      const product = data as ProductRow;
      if (initialStock > 0) {
        await supabase.from("inventory_transactions").insert({
          user_id: user.id,
          product_id: product.id,
          transaction_type: "INITIAL",
          quantity: initialStock,
          notes: "Initial stock on product creation",
        } as never);
      }
      setSaving(false);
      setProducts((prev) => [product, ...prev]);
      toast.success("Product added");
    }
    setModalOpen(false);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const supabase = createClient();
    const { error } = await supabase.from("products").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (error) return toast.error("Could not delete — this product has sales or purchase history. Archive it instead.");
    setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
    toast.success("Product deleted");
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Products</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Manage your construction materials catalog.</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400"
        >
          <Plus size={16} /> Add Product
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative max-w-xs flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or SKU…"
            className="input pl-9"
          />
        </div>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input max-w-[200px]">
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
          <Package className="mx-auto mb-3 text-slate-400 dark:text-slate-500" size={32} />
          <h2 className="font-medium text-slate-900 dark:text-white">No products yet</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">
            Add your first construction material to start tracking inventory.
          </p>
          <button
            onClick={openAdd}
            className="inline-block rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400"
          >
            Add Product
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs uppercase">
              <tr>
                <Th label="Name" onClick={() => toggleSort("name")} />
                <th className="text-left px-4 py-3">SKU</th>
                <th className="text-left px-4 py-3">Category</th>
                <th className="text-left px-4 py-3">Supplier</th>
                <Th label="Cost" onClick={() => toggleSort("cost_price")} />
                <Th label="Price" onClick={() => toggleSort("selling_price")} />
                <Th label="Stock" onClick={() => toggleSort("current_stock")} />
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{p.name}</td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs">{p.sku}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{categoryName(p.category_id)}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{supplierName(p.supplier_id)}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(p.cost_price)}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(p.selling_price)}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {p.current_stock} {p.unit}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={p.status === "active" ? "success" : "default"}>{p.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => openEdit(p)} className="text-slate-400 dark:text-slate-500 hover:text-amber-600 dark:hover:text-amber-400">
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => setDeleteTarget(p)} className="text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Product" : "Add Product"}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Product Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">SKU *</label>
            <input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="input" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Unit of Measurement *</label>
            <input
              required
              placeholder="bag, sheet, ft, unit…"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className="input"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Category</label>
            {showNewCategory ? (
              <div className="flex gap-2">
                <input
                  autoFocus
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="New category name"
                  className="input"
                />
                <button type="button" onClick={handleCreateCategory} className="px-3 rounded-md bg-slate-900 text-white text-sm">
                  Add
                </button>
              </div>
            ) : (
              <select
                value={form.category_id}
                onChange={(e) => {
                  if (e.target.value === "__new__") setShowNewCategory(true);
                  else setForm({ ...form, category_id: e.target.value });
                }}
                className="input"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                {categories.length === 0 &&
                  DEFAULT_CATEGORIES.map((c) => (
                    <option key={c} value="" disabled>
                      {c} (create below)
                    </option>
                  ))}
                <option value="__new__">+ Create new category…</option>
              </select>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Supplier</label>
            <select
              value={form.supplier_id}
              onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
              className="input"
            >
              <option value="">None</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Cost Price *</label>
            <input
              required
              type="number"
              step="0.01"
              min="0"
              value={form.cost_price}
              onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Selling Price *</label>
            <input
              required
              type="number"
              step="0.01"
              min="0"
              value={form.selling_price}
              onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Minimum Stock Level</label>
            <input
              type="number"
              min="0"
              value={form.minimum_stock}
              onChange={(e) => setForm({ ...form, minimum_stock: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              {editing ? "Current Stock" : "Initial Stock"}
            </label>
            <input
              type="number"
              min="0"
              disabled={!!editing}
              value={form.current_stock}
              onChange={(e) => setForm({ ...form, current_stock: e.target.value })}
              className="input disabled:bg-slate-50 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500"
            />
            {editing && (
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Adjust stock from the Inventory page.</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input"
              rows={2}
            />
          </div>

          {editing && (
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as "active" | "archived" })}
                className="input"
              >
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="sm:col-span-2 rounded-md bg-amber-500 text-slate-900 font-medium py-2 text-sm hover:bg-amber-400 disabled:opacity-60"
          >
            {saving ? "Saving…" : editing ? "Save changes" : "Add product"}
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete product?"
        description={`This will permanently remove "${deleteTarget?.name}". If it has sales or purchase history, delete will fail — archive it instead.`}
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function Th({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <th className="text-left px-4 py-3 cursor-pointer select-none" onClick={onClick}>
      <span className="inline-flex items-center gap-1">
        {label} <ArrowUpDown size={12} />
      </span>
    </th>
  );
}