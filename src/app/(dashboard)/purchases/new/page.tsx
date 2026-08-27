import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { NewPurchaseClient } from "./new-purchase-client";
import type { ProductRow, SupplierRow } from "@/types/database";

export default async function NewPurchasePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: products }, { data: suppliers }] = await Promise.all([
    supabase.from("products").select("*").order("name"),
    supabase.from("suppliers").select("*").order("name"),
  ]);

  return (
    <NewPurchaseClient
      products={(products as ProductRow[] | null) ?? []}
      suppliers={(suppliers as SupplierRow[] | null) ?? []}
    />
  );
}
