import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SuppliersClient } from "./suppliers-client";
import type { SupplierRow, PurchaseRow } from "@/types/database";

export default async function SuppliersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: suppliers } = (await supabase
    .from("suppliers")
    .select("*")
    .order("created_at", { ascending: false })) as { data: SupplierRow[] | null };

  const { data: purchases } = (await supabase
    .from("purchases")
    .select("supplier_id, total_cost, status")) as {
    data: Pick<PurchaseRow, "supplier_id" | "total_cost" | "status">[] | null;
  };

  const purchaseStats = new Map<string, { count: number; total: number }>();
  for (const p of purchases ?? []) {
    if (!p.supplier_id || p.status === "cancelled") continue;
    const cur = purchaseStats.get(p.supplier_id) ?? { count: 0, total: 0 };
    cur.count += 1;
    cur.total += Number(p.total_cost);
    purchaseStats.set(p.supplier_id, cur);
  }

  return (
    <SuppliersClient
      initialSuppliers={suppliers ?? []}
      purchaseStats={Object.fromEntries(purchaseStats)}
    />
  );
}
