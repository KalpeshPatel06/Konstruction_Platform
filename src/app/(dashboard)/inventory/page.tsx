import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { InventoryClient } from "./inventory-client";
import type { InventoryStatusRow, CategoryRow } from "@/types/database";

export default async function InventoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: inventory }, { data: categories }] = await Promise.all([
    supabase.from("inventory_status").select("*").order("name"),
    supabase.from("categories").select("*").order("name"),
  ]);

  return (
    <InventoryClient
      initialInventory={(inventory as InventoryStatusRow[] | null) ?? []}
      categories={(categories as CategoryRow[] | null) ?? []}
    />
  );
}
