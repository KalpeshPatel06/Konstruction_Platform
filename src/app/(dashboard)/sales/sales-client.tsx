"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Search, ShoppingCart, Eye } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/format";
import type { SaleRow, CustomerRow } from "@/types/database";

export function SalesClient({
  initialSales,
  customers,
  itemCounts,
}: {
  initialSales: SaleRow[];
  customers: CustomerRow[];
  itemCounts: Record<string, number>;
}) {
  const [sales, setSales] = useState(initialSales);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [cancelTarget, setCancelTarget] = useState<SaleRow | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const customerName = (id: string | null) => customers.find((c) => c.id === id)?.name ?? "Walk-in customer";

  const filtered = useMemo(() => {
    return sales.filter((s) => {
      const matchesSearch = customerName(s.customer_id).toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sales, search, statusFilter, customers]);

  async function handleCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("cancel_sale", { p_sale_id: cancelTarget.id } as never);
    setCancelling(false);
    if (error) return toast.error(error.message);
    setSales((prev) => prev.map((s) => (s.id === cancelTarget.id ? { ...s, status: "cancelled" } : s)));
    toast.success("Sale cancelled and inventory restored");
    setCancelTarget(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Sales</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Record and review every sale.</p>
        </div>
        <Link
          href="/sales/new"
          className="flex items-center gap-2 rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400"
        >
          <Plus size={16} /> New Sale
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative max-w-xs flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by customer…" className="input pl-9" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input max-w-[160px]">
          <option value="all">All statuses</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
          <ShoppingCart className="mx-auto mb-3 text-slate-400 dark:text-slate-500" size={32} />
          <h2 className="font-medium text-slate-900 dark:text-white">No sales yet</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">Record your first sale to start tracking revenue.</p>
          <Link href="/sales/new" className="inline-block rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400">
            New Sale
          </Link>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs uppercase">
              <tr>
                <th className="text-left px-4 py-3">Customer</th>
                <th className="text-left px-4 py-3">Date</th>
                <th className="text-left px-4 py-3">Items</th>
                <th className="text-left px-4 py-3">Revenue</th>
                <th className="text-left px-4 py-3">Profit</th>
                <th className="text-left px-4 py-3">Margin</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((s) => {
                const margin = Number(s.total_amount) > 0 ? (Number(s.total_profit) / Number(s.total_amount)) * 100 : 0;
                return (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{customerName(s.customer_id)}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(s.sale_date)}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{itemCounts[s.id] ?? 0}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(s.total_amount)}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(s.total_profit)}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{margin.toFixed(1)}%</td>
                    <td className="px-4 py-3">
                      <Badge variant={s.status === "completed" ? "success" : "danger"}>{s.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-3">
                        <Link href={`/sales/${s.id}`} className="text-slate-400 dark:text-slate-500 hover:text-amber-600 dark:hover:text-amber-400">
                          <Eye size={16} />
                        </Link>
                        {s.status === "completed" && (
                          <button
                            onClick={() => setCancelTarget(s)}
                            className="text-xs font-medium text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-400"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={!!cancelTarget}
        title="Cancel this sale?"
        description="This restores the sold quantities back to inventory and records a reversal transaction. The sale record is kept, marked as cancelled."
        confirmLabel="Cancel sale"
        loading={cancelling}
        onConfirm={handleCancel}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}