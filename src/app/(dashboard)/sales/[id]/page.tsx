import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/format";
import type { SaleRow, SaleItemRow, ProductRow, CustomerRow } from "@/types/database";

export default async function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: sale } = (await supabase.from("sales").select("*").eq("id", id).maybeSingle()) as {
    data: SaleRow | null;
  };
  if (!sale) notFound();

  const { data: items } = (await supabase.from("sale_items").select("*").eq("sale_id", id)) as {
    data: SaleItemRow[] | null;
  };

  const productIds = (items ?? []).map((i) => i.product_id);
  const { data: products } = (await supabase.from("products").select("*").in("id", productIds.length ? productIds : ["00000000-0000-0000-0000-000000000000"])) as {
    data: ProductRow[] | null;
  };
  const productMap = new Map((products ?? []).map((p) => [p.id, p]));

  let customer: CustomerRow | null = null;
  if (sale.customer_id) {
    const { data } = (await supabase.from("customers").select("*").eq("id", sale.customer_id).maybeSingle()) as {
      data: CustomerRow | null;
    };
    customer = data;
  }

  const margin = Number(sale.total_amount) > 0 ? (Number(sale.total_profit) / Number(sale.total_amount)) * 100 : 0;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link href="/sales" className="inline-flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 mb-2">
          <ArrowLeft size={14} /> Back to Sales
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Sale — {customer?.name ?? "Walk-in customer"}</h1>
          <Badge variant={sale.status === "completed" ? "success" : "danger"}>{sale.status}</Badge>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">{formatDate(sale.sale_date)}</p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">Product</th>
              <th className="text-left px-4 py-3">Qty</th>
              <th className="text-left px-4 py-3">Unit Price</th>
              <th className="text-left px-4 py-3">Revenue</th>
              <th className="text-left px-4 py-3">Cost</th>
              <th className="text-left px-4 py-3">Profit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {(items ?? []).map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                  {productMap.get(item.product_id)?.name ?? "Unknown product"}
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{item.quantity}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(item.unit_price)}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(item.total_revenue)}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(item.total_cost)}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatCurrency(item.total_profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-sm ml-auto space-y-1 text-sm">
        <Row label="Subtotal" value={formatCurrency(sale.subtotal)} />
        <Row label="Discount" value={`− ${formatCurrency(sale.discount)}`} />
        <Row label="Tax" value={`+ ${formatCurrency(sale.tax)}`} />
        <Row label="Total" value={formatCurrency(sale.total_amount)} bold />
        <Row label="Cost" value={formatCurrency(sale.total_cost)} />
        <Row label="Profit" value={formatCurrency(sale.total_profit)} bold />
        <Row label="Margin" value={`${margin.toFixed(1)}%`} />
      </div>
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