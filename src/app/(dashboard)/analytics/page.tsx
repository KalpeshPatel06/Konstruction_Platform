import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AnalyticsClient } from "./analytics-client";
import type {
  SaleRow,
  SaleItemRow,
  ProductRow,
  CategoryRow,
  CustomerRow,
  SupplierRow,
  InventoryStatusRow,
} from "@/types/database";

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [
    { data: sales },
    { data: saleItems },
    { data: products },
    { data: categories },
    { data: customers },
    { data: suppliers },
    { data: inventory },
  ] = await Promise.all([
    supabase.from("sales").select("*"),
    supabase.from("sale_items").select("*"),
    supabase.from("products").select("*"),
    supabase.from("categories").select("*"),
    supabase.from("customers").select("*"),
    supabase.from("suppliers").select("*"),
    supabase.from("inventory_status").select("*"),
  ]);

  return (
    <AnalyticsClient
      sales={(sales as SaleRow[] | null) ?? []}
      saleItems={(saleItems as SaleItemRow[] | null) ?? []}
      products={(products as ProductRow[] | null) ?? []}
      categories={(categories as CategoryRow[] | null) ?? []}
      customers={(customers as CustomerRow[] | null) ?? []}
      suppliers={(suppliers as SupplierRow[] | null) ?? []}
      inventory={(inventory as InventoryStatusRow[] | null) ?? []}
    />
  );
}
