import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SalesClient } from "./sales-client";
import type { SaleRow, CustomerRow, SaleItemRow } from "@/types/database";

export default async function SalesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: sales }, { data: customers }, { data: saleItems }] = await Promise.all([
    supabase.from("sales").select("*").order("sale_date", { ascending: false }),
    supabase.from("customers").select("*"),
    supabase.from("sale_items").select("sale_id"),
  ]);

  const itemCounts = new Map<string, number>();
  for (const item of (saleItems as Pick<SaleItemRow, "sale_id">[] | null) ?? []) {
    itemCounts.set(item.sale_id, (itemCounts.get(item.sale_id) ?? 0) + 1);
  }

  return (
    <SalesClient
      initialSales={(sales as SaleRow[] | null) ?? []}
      customers={(customers as CustomerRow[] | null) ?? []}
      itemCounts={Object.fromEntries(itemCounts)}
    />
  );
}
