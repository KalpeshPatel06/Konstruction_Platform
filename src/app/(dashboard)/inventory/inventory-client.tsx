"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Search, SlidersHorizontal, History, Boxes } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/format";
import { calcInventoryValue, calcInventoryStatus } from "@/lib/calculations";
import type { InventoryStatusRow, CategoryRow } from "@/types/database";

const STATUS_LABEL: Record<InventoryStatusRow["status"], { label: string; variant: "success" | "warning" | "danger" }> = {
  healthy: { label: "Healthy", variant: "success" },
  low_stock: { label: "Low Stock", variant: "warning" },
  out_of_stock: { label: "Out of Stock", variant: "danger" },
};

export function InventoryClient({
  initialInventory,
  categories,
}: {
  initialInventory: InventoryStatusRow[];
  categories: CategoryRow[];
}) {
  const [inventory, setInventory] = useState(initialInventory);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [adjustTarget, setAdjustTarget] = useState<InventoryStatusRow | null>(null);
  const [adjustQty, setAdjustQty] = useState("");
  const [adjustNotes, setAdjustNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? "Uncategorized";

  const filtered = useMemo(() => {
    return inventory.filter((i) => {
      const matchesSearch =
        i.name.toLowerCase().includes(search.toLowerCase()) || i.sku.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || i.status === statusFilter;
      const matchesCategory = categoryFilter === "all" || i.category_id === categoryFilter;
      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [inventory, search, statusFilter, categoryFilter]);

  const totalValue = inventory.reduce((s, i) => s + Number(i.inventory_value), 0);
  const lowCount = inventory.filter((i) => i.status === "low_stock").length;
  const outCount = inventory.filter((i) => i.status === "out_of_stock").length;

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    const qty = Number(adjustQty);
    if (!qty) return toast.error("Enter a non-zero quantity");

    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("adjust_stock", {
      p_product_id: adjustTarget.product_id,
      p_quantity: qty,
      p_notes: adjustNotes || null,
    } as never);
    setSaving(false);

    if (error) return toast.error(error.message);

    setInventory((prev) =>
      prev.map((i) => {
        if (i.product_id !== adjustTarget.product_id) return i;
        const newStock = Number(i.current_stock) + qty;
        return {
          ...i,
          current_stock: newStock,
          inventory_value: calcInventoryValue(newStock, Number(i.cost_price)),
          status: calcInventoryStatus(newStock, Number(i.minimum_stock)),
        };
      })
    );
    toast.success("Stock adjusted");
    setAdjustTarget(null);
    setAdjustQty("");
    setAdjustNotes("");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Inventory</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Live stock levels across all products.</p>
        </div>
        <Link
          href="/inventory/transactions"
          className="flex items-center gap-2 rounded-md border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <History size={16} /> Transaction History
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Inventory Value</div>
          <div className="text-xl font-semibold">{formatCurrency(totalValue)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Low Stock</div>
          <div className="text-xl font-semibold text-orange-600 dark:text-orange-400">{lowCount}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Out of Stock</div>
          <div className="text-xl font-semibold text-red-600 dark:text-red-400">{outCount}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative max-w-xs flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product or SKU…" className="input pl-9" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input max-w-[160px]">
          <option value="all">All statuses</option>
          <option value="healthy">Healthy</option>
          <option value="low_stock">Low Stock</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input max-w-[200px]">
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
          <Boxes className="mx-auto mb-3 text-slate-400 dark:text-slate-500" size={32} />
          <h2 className="font-medium text-slate-900 dark:text-white">No inventory to show</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Add products first, then track stock here.</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs uppercase">
              <tr>
                <th className="text-left px-4 py-3">Product</th>
                <th className="text-left px-4 py-3">SKU</th>
                <th className="text-left px-4 py-3">Category</th>
                <th className="text-left px-4 py-3">Stock</th>
                <th className="text-left px-4 py-3">Min Stock</th>
                <th className="text-left px-4 py-3">Value</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((i) => (
                <tr key={i.product_id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{i.name}</td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs">{i.sku}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{categoryName(i.category_id)}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{i.current_stock} {i.unit}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{i.minimum_stock} {i.unit}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(i.inventory_value)}</td>
                  <td className="px-4 py-3">
                    <Badge variant={STATUS_LABEL[i.status].variant}>{STATUS_LABEL[i.status].label}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => setAdjustTarget(i)}
                        className="flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 text-xs font-medium"
                      >
                        <SlidersHorizontal size={14} /> Adjust
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!adjustTarget} onClose={() => setAdjustTarget(null)} title={`Adjust Stock — ${adjustTarget?.name ?? ""}`}>
        <form onSubmit={handleAdjust} className="space-y-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Current stock: <strong>{adjustTarget?.current_stock} {adjustTarget?.unit}</strong>
          </p>
          <div>
            <label className="block text-sm font-medium mb-1">Adjustment quantity</label>
            <input
              type="number"
              required
              value={adjustQty}
              onChange={(e) => setAdjustQty(e.target.value)}
              placeholder="e.g. -5 to remove, 10 to add"
              className="input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Reason / notes</label>
            <textarea value={adjustNotes} onChange={(e) => setAdjustNotes(e.target.value)} className="input" rows={2} />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-amber-500 text-slate-900 font-medium py-2 text-sm hover:bg-amber-400 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Apply adjustment"}
          </button>
        </form>
      </Modal>
    </div>
  );
}