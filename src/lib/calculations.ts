// Pure, framework-free business calculations shared by the UI and by tests.
// Keeping these here (rather than inline in components) is what makes them
// testable in isolation — see src/lib/calculations.test.ts.

export interface SaleLineInput {
  quantity: number;
  unitPrice: number;
  unitCost: number;
}

export function calcLineRevenue(quantity: number, unitPrice: number): number {
  return round2(quantity * unitPrice);
}

export function calcLineCost(quantity: number, unitCost: number): number {
  return round2(quantity * unitCost);
}

export function calcProfit(revenue: number, cost: number): number {
  return round2(revenue - cost);
}

export function calcProfitMargin(profit: number, revenue: number): number {
  if (revenue <= 0) return 0;
  return round2((profit / revenue) * 100);
}

export interface SaleTotals {
  subtotal: number;
  cost: number;
  totalAmount: number;
  profit: number;
  margin: number;
}

/**
 * Mirrors the logic in supabase/migrations/0002_functions.sql (record_sale).
 * subtotal = sum(qty * unit_price); total = subtotal - discount + tax;
 * cost = sum(qty * unit_cost); profit = total - cost.
 */
export function calcSaleTotals(lines: SaleLineInput[], discount: number, tax: number): SaleTotals {
  const subtotal = round2(lines.reduce((sum, l) => sum + calcLineRevenue(l.quantity, l.unitPrice), 0));
  const cost = round2(lines.reduce((sum, l) => sum + calcLineCost(l.quantity, l.unitCost), 0));
  const totalAmount = round2(subtotal - discount + tax);
  const profit = calcProfit(totalAmount, cost);
  const margin = calcProfitMargin(profit, totalAmount);
  return { subtotal, cost, totalAmount, profit, margin };
}

export interface PurchaseLineInput {
  quantity: number;
  unitCost: number;
}

export function calcPurchaseTotal(lines: PurchaseLineInput[]): number {
  return round2(lines.reduce((sum, l) => sum + calcLineCost(l.quantity, l.unitCost), 0));
}

export function calcInventoryValue(currentStock: number, costPrice: number): number {
  return round2(currentStock * costPrice);
}

export type InventoryStatus = "healthy" | "low_stock" | "out_of_stock";

export function calcInventoryStatus(currentStock: number, minimumStock: number): InventoryStatus {
  if (currentStock <= 0) return "out_of_stock";
  if (currentStock <= minimumStock) return "low_stock";
  return "healthy";
}

/**
 * Applies an inventory transaction's signed quantity to a running stock
 * total. PURCHASE/RETURN/INITIAL/positive ADJUSTMENT increase stock; SALE
 * and negative ADJUSTMENT decrease it. Quantity sign already encodes
 * direction (see 0001_init.sql comment on inventory_transactions).
 */
export function applyInventoryTransaction(currentStock: number, quantity: number): number {
  const next = currentStock + quantity;
  if (next < 0) {
    throw new Error(`Transaction would drive stock negative (have ${currentStock}, applying ${quantity})`);
  }
  return next;
}

/** Reversing a sale restores the exact quantities that were deducted. */
export function calcSaleReversalRestock(originalQuantity: number): number {
  return Math.abs(originalQuantity);
}

export type ProfitabilityQuadrant =
  | "Star Products"
  | "High Volume / Low Margin"
  | "Growth Opportunities"
  | "Review Products";

export function classifyProfitability(
  units: number,
  margin: number,
  medianUnits: number,
  medianMargin: number
): ProfitabilityQuadrant {
  const highSales = units >= medianUnits;
  const highProfit = margin >= medianMargin;
  if (highSales && highProfit) return "Star Products";
  if (highSales && !highProfit) return "High Volume / Low Margin";
  if (!highSales && highProfit) return "Growth Opportunities";
  return "Review Products";
}

export function calcPercentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return round2(((current - previous) / previous) * 100);
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
