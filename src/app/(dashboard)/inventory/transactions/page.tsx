import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatNumber } from "@/lib/format";
import type { InventoryTransactionRow, ProductRow } from "@/types/database";

const TYPE_VARIANT: Record<string, "success" | "danger" | "warning" | "info" | "default"> = {
  PURCHASE: "success",
  SALE: "info",
  RETURN: "warning",
  ADJUSTMENT: "default",
  INITIAL: "default",
};

export default async function InventoryTransactionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: transactions }, { data: products }] = await Promise.all([
    supabase
      .from("inventory_transactions")
      .select("*")
      .order("transaction_date", { ascending: false })
      .limit(200),
    supabase.from("products").select("*"),
  ]);

  const productMap = new Map(((products as ProductRow[] | null) ?? []).map((p) => [p.id, p]));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/inventory" className="inline-flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 mb-2">
          <ArrowLeft size={14} /> Back to Inventory
        </Link>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Inventory Transaction History</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Every stock movement — nothing is overwritten, only appended.</p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">Date</th>
              <th className="text-left px-4 py-3">Product</th>
              <th className="text-left px-4 py-3">Type</th>
              <th className="text-left px-4 py-3">Quantity</th>
              <th className="text-left px-4 py-3">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {((transactions as InventoryTransactionRow[] | null) ?? []).map((t) => (
              <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(t.transaction_date)}</td>
                <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                  {productMap.get(t.product_id)?.name ?? "Unknown product"}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={TYPE_VARIANT[t.transaction_type] ?? "default"}>{t.transaction_type}</Badge>
                </td>
                <td className={`px-4 py-3 font-medium ${Number(t.quantity) < 0 ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
                  {Number(t.quantity) > 0 ? "+" : ""}
                  {formatNumber(Number(t.quantity))}
                </td>
                <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{t.notes || "—"}</td>
              </tr>
            ))}
            {((transactions as InventoryTransactionRow[] | null) ?? []).length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-400 dark:text-slate-500">
                  No inventory transactions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}