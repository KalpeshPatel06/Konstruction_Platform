import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { DollarSign, TrendingUp, ShoppingCart, Package, AlertTriangle, Boxes } from "lucide-react";
import type { ProfileRow, SaleRow, InventoryStatusRow } from "@/types/database";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = (await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle()) as { data: ProfileRow | null };

  if (!profile) redirect("/onboarding");

  // Last 30 days of sales for headline KPIs — every number here comes from
  // the database, nothing is hardcoded.
  const since = new Date();
  since.setDate(since.getDate() - 30);

  const { data: sales } = (await supabase
    .from("sales")
    .select("total_amount, total_profit, total_cost")
    .eq("status", "completed")
    .gte("sale_date", since.toISOString().slice(0, 10))) as {
    data: Pick<SaleRow, "total_amount" | "total_profit" | "total_cost">[] | null;
  };

  const { data: inventory } = (await supabase
    .from("inventory_status")
    .select("*")) as { data: InventoryStatusRow[] | null };

  const revenue = sales?.reduce((s, r) => s + Number(r.total_amount), 0) ?? 0;
  const profit = sales?.reduce((s, r) => s + Number(r.total_profit), 0) ?? 0;
  const orderCount = sales?.length ?? 0;
  const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
  const inventoryValue =
    inventory?.reduce((s, r) => s + Number(r.inventory_value ?? 0), 0) ?? 0;
  const lowStock = inventory?.filter((r) => r.status === "low_stock").length ?? 0;
  const outOfStock = inventory?.filter((r) => r.status === "out_of_stock").length ?? 0;

  const hasAnyProducts = (inventory?.length ?? 0) > 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Welcome back, {profile.business_name}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Here&apos;s how your business is doing this month.</p>
      </div>

      {!hasAnyProducts ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
          <Boxes className="mx-auto mb-3 text-slate-400 dark:text-slate-500" size={32} />
          <h2 className="font-medium text-slate-900 dark:text-white">No products yet</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">
            Add your first construction material to start tracking inventory.
          </p>
          <a
            href="/products"
            className="inline-block rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400"
          >
            Add a product
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Revenue (30d)" value={`$${revenue.toLocaleString()}`} icon={DollarSign} />
          <KpiCard label="Profit (30d)" value={`$${profit.toLocaleString()}`} icon={TrendingUp} />
          <KpiCard label="Sales (30d)" value={orderCount.toString()} icon={ShoppingCart} />
          <KpiCard label="Profit Margin" value={`${margin.toFixed(1)}%`} icon={TrendingUp} />
          <KpiCard label="Inventory Value" value={`$${inventoryValue.toLocaleString()}`} icon={Package} />
          <KpiCard label="Low Stock" value={lowStock.toString()} icon={AlertTriangle} accent="warning" />
          <KpiCard label="Out of Stock" value={outOfStock.toString()} icon={AlertTriangle} accent="danger" />
        </div>
      )}
    </div>
  );
}