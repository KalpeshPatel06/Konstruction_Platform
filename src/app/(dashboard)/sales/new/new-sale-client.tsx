"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/format";
import type { ProductRow, CustomerRow } from "@/types/database";

interface LineItem {
  product_id: string;
  quantity: string;
  unit_price: string;
}

export function NewSaleClient({ products, customers }: { products: ProductRow[]; customers: CustomerRow[] }) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState("");
  const [saleDate, setSaleDate] = useState(new Date().toISOString().slice(0, 10));
  const [discount, setDiscount] = useState("0");
  const [tax, setTax] = useState("0");
  const [items, setItems] = useState<LineItem[]>([{ product_id: "", quantity: "1", unit_price: "" }]);
  const [saving, setSaving] = useState(false);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  function updateItem(index: number, patch: Partial<LineItem>) {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      if (patch.product_id) {
        const product = productMap.get(patch.product_id);
        if (product) next[index].unit_price = String(product.selling_price);
      }
      return next;
    });
  }

  function addItem() {
    setItems((prev) => [...prev, { product_id: "", quantity: "1", unit_price: "" }]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const computed = useMemo(() => {
    let subtotal = 0;
    let cost = 0;
    for (const item of items) {
      const product = productMap.get(item.product_id);
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      subtotal += qty * price;
      cost += qty * (product?.cost_price ?? 0);
    }
    const d = Number(discount) || 0;
    const t = Number(tax) || 0;
    const total = subtotal - d + t;
    const profit = total - cost;
    return { subtotal, cost, total, profit, margin: total > 0 ? (profit / total) * 100 : 0 };
  }, [items, discount, tax, productMap]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validItems = items.filter((i) => i.product_id && Number(i.quantity) > 0);
    if (validItems.length === 0) return toast.error("Add at least one product line.");

    for (const item of validItems) {
      const product = productMap.get(item.product_id);
      if (product && Number(item.quantity) > product.current_stock) {
        return toast.error(`Not enough stock for ${product.name}: have ${product.current_stock}, need ${item.quantity}`);
      }
    }

    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("record_sale", {
      p_customer_id: customerId || null,
      p_sale_date: saleDate,
      p_discount: Number(discount) || 0,
      p_tax: Number(tax) || 0,
      p_items: validItems.map((i) => ({
        product_id: i.product_id,
        quantity: Number(i.quantity),
        unit_price: Number(i.unit_price),
      })),
    } as never);
    setSaving(false);

    if (error) return toast.error(error.message);
    toast.success("Sale recorded");
    router.push("/sales");
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link href="/sales" className="inline-flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 mb-2">
          <ArrowLeft size={14} /> Back to Sales
        </Link>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">New Sale</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Customer</label>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input">
              <option value="">Walk-in customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Sale Date</label>
            <input type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} className="input" />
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
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.current_stock} {p.unit} in stock)
                      </option>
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
                    placeholder="Unit price"
                    className="input col-span-3"
                    value={item.unit_price}
                    onChange={(e) => updateItem(idx, { unit_price: e.target.value })}
                  />
                  <div className="col-span-1 text-xs text-slate-500 dark:text-slate-400 pt-2.5 text-right">
                    {product ? formatCurrency((Number(item.quantity) || 0) * (Number(item.unit_price) || 0)) : ""}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="col-span-1 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 pt-2"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1">Discount ($)</label>
              <input type="number" step="0.01" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="input" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Tax ($)</label>
              <input type="number" step="0.01" min="0" value={tax} onChange={(e) => setTax(e.target.value)} className="input" />
            </div>
          </div>
          <div className="space-y-1 text-sm">
            <Row label="Subtotal" value={formatCurrency(computed.subtotal)} />
            <Row label="Discount" value={`− ${formatCurrency(Number(discount) || 0)}`} />
            <Row label="Tax" value={`+ ${formatCurrency(Number(tax) || 0)}`} />
            <Row label="Total" value={formatCurrency(computed.total)} bold />
            <Row label="Cost" value={formatCurrency(computed.cost)} />
            <Row label="Profit" value={formatCurrency(computed.profit)} bold />
            <Row label="Margin" value={`${computed.margin.toFixed(1)}%`} />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-md bg-amber-500 text-slate-900 font-medium py-3 text-sm hover:bg-amber-400 disabled:opacity-60"
        >
          {saving ? "Recording sale…" : "Complete Sale"}
        </button>
      </form>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-semibold text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-300"}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}