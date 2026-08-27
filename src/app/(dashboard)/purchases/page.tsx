import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { PurchasesClient } from "./purchases-client";
import type { PurchaseRow, SupplierRow, PurchaseItemRow } from "@/types/database";

export default async function PurchasesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: purchases }, { data: suppliers }, { data: purchaseItems }] = await Promise.all([
    supabase.from("purchases").select("*").order("purchase_date", { ascending: false }),
    supabase.from("suppliers").select("*"),
    supabase.from("purchase_items").select("purchase_id"),
  ]);

  const itemCounts = new Map<string, number>();
  for (const item of (purchaseItems as Pick<PurchaseItemRow, "purchase_id">[] | null) ?? []) {
    itemCounts.set(item.purchase_id, (itemCounts.get(item.purchase_id) ?? 0) + 1);
  }

  return (
    <PurchasesClient
      initialPurchases={(purchases as PurchaseRow[] | null) ?? []}
      suppliers={(suppliers as SupplierRow[] | null) ?? []}
      itemCounts={Object.fromEntries(itemCounts)}
    />
  );
}
