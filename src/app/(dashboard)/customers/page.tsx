import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { CustomersClient } from "./customers-client";
import type { CustomerRow, SaleRow } from "@/types/database";

export default async function CustomersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: customers } = (await supabase
    .from("customers")
    .select("*")
    .order("created_at", { ascending: false })) as { data: CustomerRow[] | null };

  const { data: sales } = (await supabase
    .from("sales")
    .select("customer_id, total_amount, status, sale_date")) as {
    data: Pick<SaleRow, "customer_id" | "total_amount" | "status" | "sale_date">[] | null;
  };

  const salesStats = new Map<string, { count: number; total: number; lastDate: string }>();
  for (const s of sales ?? []) {
    if (!s.customer_id || s.status === "cancelled") continue;
    const cur = salesStats.get(s.customer_id) ?? { count: 0, total: 0, lastDate: s.sale_date };
    cur.count += 1;
    cur.total += Number(s.total_amount);
    if (s.sale_date > cur.lastDate) cur.lastDate = s.sale_date;
    salesStats.set(s.customer_id, cur);
  }

  return (
    <CustomersClient
      initialCustomers={customers ?? []}
      salesStats={Object.fromEntries(salesStats)}
    />
  );
}
