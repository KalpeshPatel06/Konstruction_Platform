"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/format";
import type { PurchaseRow, SupplierRow } from "@/types/database";

export function PurchasesClient({
  initialPurchases,
  suppliers,
  itemCounts,
}: {
  initialPurchases: PurchaseRow[];
  suppliers: SupplierRow[];
  itemCounts: Record<string, number>;
}) {
  const [search, setSearch] = useState("");
  const supplierName = (id: string | null) => suppliers.find((s) => s.id === id)?.name ?? "Unknown supplier";

  const filtered = useMemo(
    () => initialPurchases.filter((p) => supplierName(p.supplier_id).toLowerCase().includes(search.toLowerCase())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialPurchases, search, suppliers]
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Purchases</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Restock materials and track purchase costs.</p>
        </div>
        <Link
          href="/purchases/new"
          className="flex items-center gap-2 rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400"
        >
          <Plus size={16} /> New Purchase
        </Link>
      </div>

      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by supplier…" className="input pl-9" />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
          <Truck className="mx-auto mb-3 text-slate-400 dark:text-slate-500" size={32} />
          <h2 className="font-medium text-slate-900 dark:text-white">No purchases yet</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">Record a purchase to restock your materials.</p>
          <Link href="/purchases/new" className="inline-block rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400">
            New Purchase
          </Link>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs uppercase">
              <tr>
                <th className="text-left px-4 py-3">Supplier</th>
                <th className="text-left px-4 py-3">Date</th>
                <th className="text-left px-4 py-3">Items</th>
                <th className="text-left px-4 py-3">Total Cost</th>
                <th className="text-left px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{supplierName(p.supplier_id)}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(p.purchase_date)}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{itemCounts[p.id] ?? 0}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(p.total_cost)}</td>
                  <td className="px-4 py-3">
                    <Badge variant={p.status === "completed" ? "success" : "danger"}>{p.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}