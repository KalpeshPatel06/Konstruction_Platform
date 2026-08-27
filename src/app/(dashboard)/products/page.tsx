import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ProductsClient } from "./products-client";
import type { ProductRow, CategoryRow, SupplierRow } from "@/types/database";

export default async function ProductsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: products }, { data: categories }, { data: suppliers }] = await Promise.all([
    supabase.from("products").select("*").order("created_at", { ascending: false }),
    supabase.from("categories").select("*").order("name"),
    supabase.from("suppliers").select("*").order("name"),
  ]);

  return (
    <ProductsClient
      initialProducts={(products as ProductRow[] | null) ?? []}
      initialCategories={(categories as CategoryRow[] | null) ?? []}
      suppliers={(suppliers as SupplierRow[] | null) ?? []}
    />
  );
}
