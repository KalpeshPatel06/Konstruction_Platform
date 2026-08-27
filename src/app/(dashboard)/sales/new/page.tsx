import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { NewSaleClient } from "./new-sale-client";
import type { ProductRow, CustomerRow } from "@/types/database";

export default async function NewSalePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: products }, { data: customers }] = await Promise.all([
    supabase.from("products").select("*").eq("status", "active").order("name"),
    supabase.from("customers").select("*").order("name"),
  ]);

  return (
    <NewSaleClient
      products={(products as ProductRow[] | null) ?? []}
      customers={(customers as CustomerRow[] | null) ?? []}
    />
  );
}
