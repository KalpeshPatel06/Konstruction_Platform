"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/format";
import type { ProductRow, SupplierRow } from "@/types/database";

interface LineItem {
  product_id: string;
  quantity: string;
  unit_cost: string;
}

export function NewPurchaseClient({ products, suppliers }: { products: ProductRow[]; suppliers: SupplierRow[] }) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState<LineItem[]>([{ product_id: "", quantity: "1", unit_cost: "" }]);
  const [saving, setSaving] = useState(false);

  const productMap = new Map(products.map((p) => [p.id, p]));

  function updateItem(index: number, patch: Partial<LineItem>) {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      if (patch.product_id) {
        const product = productMap.get(patch.product_id);
        if (product) next[index].unit_cost = String(product.cost_price);
      }
      return next;
    });
  }

  function addItem() {
    setItems((prev) => [...prev, { product_id: "", quantity: "1", unit_cost: "" }]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const total = useMemo(
    () => items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unit_cost) || 0), 0),
    [items]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validItems = items.filter((i) => i.product_id && Number(i.quantity) > 0);
    if (validItems.length === 0) return toast.error("Add at least one product line.");

    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("record_purchase", {
      p_supplier_id: supplierId || null,
      p_purchase_date: purchaseDate,
      p_items: validItems.map((i) => ({
        product_id: i.product_id,
        quantity: Number(i.quantity),
        unit_cost: Number(i.unit_cost),
      })),
    } as never);
    setSaving(false);

    if (error) return toast.error(error.message);
    toast.success("Purchase recorded and inventory updated");
    router.push("/purchases");
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link href="/purchases" className="inline-flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 mb-2">
          <ArrowLeft size={14} /> Back to Purchases
        </Link>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">New Purchase</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Supplier</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="input">
              <option value="">Select supplier…</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Purchase Date</label>
            <input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="input" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium text-slate-900 dark:text-white">Items</h2>
            <button type="button" onClick={addItem} className="flex items-center gap-1 text-sm text-amber-600 dark:text-amber-400 font-medium hover:underline">
              <Plus size={14} /> Add item
            </button>
          </div>

          <div className="space-y-3">
            {items.map((item, idx) => {
              const product = productMap.get(item.product_id);
              return (
                <div key={idx} className="grid grid-cols-12 gap-2 items-start">
                  <select
                    className="input col-span-5"
                    value={item.product_id}
                    onChange={(e) => updateItem(idx, { product_id: e.target.value })}
                  >
                    <option value="">Select product…</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    placeholder="Qty"
                    className="input col-span-2"
                    value={item.quantity}
                    onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Unit cost"
                    className="input col-span-3"
                    value={item.unit_cost}
                    onChange={(e) => updateItem(idx, { unit_cost: e.target.value })}
                  />
                  <div className="col-span-1 text-xs text-slate-500 dark:text-slate-400 pt-2.5 text-right">
                    {product ? formatCurrency((Number(item.quantity) || 0) * (Number(item.unit_cost) || 0)) : ""}
                  </div>
                  <button type="button" onClick={() => removeItem(idx)} className="col-span-1 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 pt-2">
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Total: {formatCurrency(total)}</div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-md bg-amber-500 text-slate-900 font-medium py-3 text-sm hover:bg-amber-400 disabled:opacity-60"
        >
          {saving ? "Recording purchase…" : "Complete Purchase"}
        </button>
      </form>
    </div>
  );
}