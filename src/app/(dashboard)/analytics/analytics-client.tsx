"use client";

import { useMemo, useState } from "react";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ZAxis,
} from "recharts";
import { TrendingUp, TrendingDown, AlertTriangle, Award, Lightbulb } from "lucide-react";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { formatCurrency, formatNumber } from "@/lib/format";
import { classifyProfitability, calcPercentChange } from "@/lib/calculations";
import { DollarSign, ShoppingCart, Package, Percent, Boxes } from "lucide-react";
import type {
  SaleRow, SaleItemRow, ProductRow, CategoryRow, CustomerRow, SupplierRow, InventoryStatusRow,
} from "@/types/database";

const COLORS = ["#f59e0b", "#0ea5e9", "#10b981", "#ef4444", "#8b5cf6", "#ec4899", "#64748b", "#14b8a6"];

type DatePreset = "today" | "week" | "month" | "quarter" | "year" | "custom";
type GroupBy = "day" | "week" | "month" | "year";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function computeRange(preset: DatePreset, customStart: string, customEnd: string): { start: Date; end: Date } {
  const now = new Date();
  const end = startOfDay(now);
  end.setDate(end.getDate() + 1);
  let start = startOfDay(now);

  switch (preset) {
    case "today":
      break;
    case "week":
      start.setDate(start.getDate() - start.getDay());
      break;
    case "month":
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case "quarter": {
      const q = Math.floor(now.getMonth() / 3);
      start = new Date(now.getFullYear(), q * 3, 1);
      break;
    }
    case "year":
      start = new Date(now.getFullYear(), 0, 1);
      break;
    case "custom":
      return {
        start: customStart ? new Date(customStart) : new Date(0),
        end: customEnd ? new Date(new Date(customEnd).getTime() + 86400000) : end,
      };
  }
  return { start, end };
}

function bucketKey(dateStr: string, groupBy: GroupBy) {
  const d = new Date(dateStr);
  if (groupBy === "day") return dateStr;
  if (groupBy === "month") return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  if (groupBy === "year") return String(d.getFullYear());
  // week: Monday-start ISO-ish bucket
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

export function AnalyticsClient({
  sales,
  saleItems,
  products,
  categories,
  customers,
  inventory,
}: {
  sales: SaleRow[];
  saleItems: SaleItemRow[];
  products: ProductRow[];
  categories: CategoryRow[];
  customers: CustomerRow[];
  suppliers: SupplierRow[];
  inventory: InventoryStatusRow[];
}) {
  const [preset, setPreset] = useState<DatePreset>("month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [customerFilter, setCustomerFilter] = useState("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("day");
  const [appliedFilters, setAppliedFilters] = useState({ preset, customStart, customEnd, categoryFilter, productFilter, customerFilter });

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const saleMap = useMemo(() => new Map(sales.map((s) => [s.id, s])), [sales]);

  const { start, end } = computeRange(appliedFilters.preset, appliedFilters.customStart, appliedFilters.customEnd);
  const rangeLengthMs = end.getTime() - start.getTime();
  const prevStart = new Date(start.getTime() - rangeLengthMs);
  const prevEnd = start;

  function inRange(sale: SaleRow, s: Date, e: Date) {
    const d = new Date(sale.sale_date);
    return d >= s && d < e && sale.status === "completed";
  }

  function filteredItems(s: Date, e: Date) {
    return saleItems.filter((item) => {
      const sale = saleMap.get(item.sale_id);
      if (!sale || !inRange(sale, s, e)) return false;
      if (appliedFilters.customerFilter !== "all" && sale.customer_id !== appliedFilters.customerFilter) return false;
      if (appliedFilters.productFilter !== "all" && item.product_id !== appliedFilters.productFilter) return false;
      if (appliedFilters.categoryFilter !== "all") {
        const product = productMap.get(item.product_id);
        if (product?.category_id !== appliedFilters.categoryFilter) return false;
      }
      return true;
    });
  }

  const currentItems = useMemo(() => filteredItems(start, end), [saleItems, sales, appliedFilters]); // eslint-disable-line react-hooks/exhaustive-deps
  const previousItems = useMemo(() => filteredItems(prevStart, prevEnd), [saleItems, sales, appliedFilters]); // eslint-disable-line react-hooks/exhaustive-deps

  const kpis = useMemo(() => {
    const revenue = currentItems.reduce((s, i) => s + Number(i.total_revenue), 0);
    const cost = currentItems.reduce((s, i) => s + Number(i.total_cost), 0);
    const profit = revenue - cost;
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
    const unitsSold = currentItems.reduce((s, i) => s + Number(i.quantity), 0);
    const saleIds = new Set(currentItems.map((i) => i.sale_id));
    const totalSales = saleIds.size;
    const aov = totalSales > 0 ? revenue / totalSales : 0;
    const avgSellingPrice = unitsSold > 0 ? revenue / unitsSold : 0;
    return { revenue, cost, profit, margin, unitsSold, totalSales, aov, avgSellingPrice };
  }, [currentItems]);

  const prevRevenue = useMemo(() => previousItems.reduce((s, i) => s + Number(i.total_revenue), 0), [previousItems]);
  const revenueChangePct = calcPercentChange(kpis.revenue, prevRevenue);

  const inventoryValue = useMemo(() => {
    const list = appliedFilters.categoryFilter === "all"
      ? inventory
      : inventory.filter((i) => i.category_id === appliedFilters.categoryFilter);
    return list.reduce((s, i) => s + Number(i.inventory_value), 0);
  }, [inventory, appliedFilters.categoryFilter]);

  // ---- Chart data ----
  const trendData = useMemo(() => {
    const map = new Map<string, { revenue: number; cost: number; profit: number; units: number }>();
    for (const item of currentItems) {
      const sale = saleMap.get(item.sale_id)!;
      const key = bucketKey(sale.sale_date, groupBy);
      const cur = map.get(key) ?? { revenue: 0, cost: 0, profit: 0, units: 0 };
      cur.revenue += Number(item.total_revenue);
      cur.cost += Number(item.total_cost);
      cur.profit += Number(item.total_profit);
      cur.units += Number(item.quantity);
      map.set(key, cur);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, ...v }));
  }, [currentItems, groupBy, saleMap]);

  const categoryRevenue = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of currentItems) {
      const product = productMap.get(item.product_id);
      const name = product ? categoryMap.get(product.category_id ?? "")?.name ?? "Uncategorized" : "Unknown";
      map.set(name, (map.get(name) ?? 0) + Number(item.total_revenue));
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [currentItems, productMap, categoryMap]);

  const productAgg = useMemo(() => {
    const map = new Map<string, { name: string; units: number; revenue: number; cost: number; profit: number }>();
    for (const item of currentItems) {
      const product = productMap.get(item.product_id);
      const name = product?.name ?? "Unknown";
      const cur = map.get(item.product_id) ?? { name, units: 0, revenue: 0, cost: 0, profit: 0 };
      cur.units += Number(item.quantity);
      cur.revenue += Number(item.total_revenue);
      cur.cost += Number(item.total_cost);
      cur.profit += Number(item.total_profit);
      map.set(item.product_id, cur);
    }
    return Array.from(map.entries()).map(([id, v]) => ({
      id,
      ...v,
      margin: v.revenue > 0 ? (v.profit / v.revenue) * 100 : 0,
    }));
  }, [currentItems, productMap]);

  const topSelling = [...productAgg].sort((a, b) => b.units - a.units).slice(0, 8);
  const mostProfitable = [...productAgg].sort((a, b) => b.profit - a.profit).slice(0, 8);
  const marginByProduct = [...productAgg].sort((a, b) => b.revenue - a.revenue).slice(0, 8);

  const inventoryByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const i of inventory) {
      const name = categoryMap.get(i.category_id ?? "")?.name ?? "Uncategorized";
      map.set(name, (map.get(name) ?? 0) + Number(i.inventory_value));
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [inventory, categoryMap]);

  // ---- Profitability matrix ----
  const matrix = useMemo(() => {
    if (productAgg.length === 0) return { points: [] as (typeof productAgg[number] & { quadrant: string })[], medianUnits: 0, medianMargin: 0 };
    const sortedUnits = [...productAgg].sort((a, b) => a.units - b.units);
    const sortedMargin = [...productAgg].sort((a, b) => a.margin - b.margin);
    const medianUnits = sortedUnits[Math.floor(sortedUnits.length / 2)].units;
    const medianMargin = sortedMargin[Math.floor(sortedMargin.length / 2)].margin;
    const points = productAgg.map((p) => {
      const quadrant = classifyProfitability(p.units, p.margin, medianUnits, medianMargin);
      return { ...p, quadrant };
    });
    return { points, medianUnits, medianMargin };
  }, [productAgg]);

  const quadrantColor: Record<string, string> = {
    "Star Products": "#10b981",
    "High Volume / Low Margin": "#f59e0b",
    "Growth Opportunities": "#0ea5e9",
    "Review Products": "#ef4444",
  };

  // ---- Business insights ----
  const insights = useMemo(() => {
    const list: { icon: React.ReactNode; text: string }[] = [];
    if (revenueChangePct !== null) {
      list.push({
        icon: revenueChangePct >= 0 ? <TrendingUp size={16} className="text-green-600 dark:text-green-400" /> : <TrendingDown size={16} className="text-red-600 dark:text-red-400" />,
        text: `Revenue ${revenueChangePct >= 0 ? "increased" : "decreased"} ${Math.abs(revenueChangePct).toFixed(1)}% compared with the previous period.`,
      });
    }
    if (topSelling[0]) {
      list.push({ icon: <Award size={16} className="text-amber-600 dark:text-amber-400" />, text: `${topSelling[0].name} is your best-selling product with ${formatNumber(topSelling[0].units)} units sold.` });
    }
    const bestMargin = [...productAgg].sort((a, b) => b.margin - a.margin)[0];
    if (bestMargin) {
      list.push({ icon: <Percent size={16} className="text-amber-600 dark:text-amber-400" />, text: `${bestMargin.name} generated the highest profit margin at ${bestMargin.margin.toFixed(1)}%.` });
    }
    const lowStockCount = inventory.filter((i) => i.status === "low_stock").length;
    if (lowStockCount > 0) {
      list.push({ icon: <AlertTriangle size={16} className="text-orange-600 dark:text-orange-400" />, text: `${lowStockCount} product${lowStockCount === 1 ? " is" : "s are"} currently below minimum stock level.` });
    }
    const worst = [...productAgg].filter((p) => p.units > 0).sort((a, b) => a.profit - b.profit)[0];
    if (worst && worst.profit < 0) {
      list.push({ icon: <TrendingDown size={16} className="text-red-600 dark:text-red-400" />, text: `${worst.name} is operating at a loss this period (${formatCurrency(worst.profit)} profit).` });
    }
    const highVolLowMargin = matrix.points.find((p) => p.quadrant === "High Volume / Low Margin");
    if (highVolLowMargin) {
      list.push({ icon: <Lightbulb size={16} className="text-amber-600 dark:text-amber-400" />, text: `${highVolLowMargin.name} generated high sales volume but relatively low profit margin — consider a price review.` });
    }
    return list;
  }, [revenueChangePct, topSelling, productAgg, inventory, matrix]);

  function applyFilters() {
    setAppliedFilters({ preset, customStart, customEnd, categoryFilter, productFilter, customerFilter });
  }
  function resetFilters() {
    setPreset("month"); setCustomStart(""); setCustomEnd("");
    setCategoryFilter("all"); setProductFilter("all"); setCustomerFilter("all");
    setAppliedFilters({ preset: "month", customStart: "", customEnd: "", categoryFilter: "all", productFilter: "all", customerFilter: "all" });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Analytics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Business intelligence across revenue, profit, and inventory.</p>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Date Range</label>
          <select value={preset} onChange={(e) => setPreset(e.target.value as DatePreset)} className="input max-w-[160px]">
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="quarter">This Quarter</option>
            <option value="year">This Year</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>
        {preset === "custom" && (
          <>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Start</label>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">End</label>
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="input" />
            </div>
          </>
        )}
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Category</label>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input max-w-[160px]">
            <option value="all">All</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Product</label>
          <select value={productFilter} onChange={(e) => setProductFilter(e.target.value)} className="input max-w-[160px]">
            <option value="all">All</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Customer</label>
          <select value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)} className="input max-w-[160px]">
            <option value="all">All</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Group By</label>
          <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)} className="input max-w-[120px]">
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
            <option value="year">Year</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button onClick={applyFilters} className="rounded-md bg-amber-500 text-slate-900 font-medium px-4 py-2 text-sm hover:bg-amber-400">Apply Filters</button>
          <button onClick={resetFilters} className="rounded-md border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">Reset</button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Revenue" value={formatCurrency(kpis.revenue)} icon={DollarSign} />
        <KpiCard label="Total Cost" value={formatCurrency(kpis.cost)} icon={Package} />
        <KpiCard label="Gross Profit" value={formatCurrency(kpis.profit)} icon={TrendingUp} />
        <KpiCard label="Profit Margin" value={`${kpis.margin.toFixed(1)}%`} icon={Percent} />
        <KpiCard label="Total Sales" value={String(kpis.totalSales)} icon={ShoppingCart} />
        <KpiCard label="Units Sold" value={formatNumber(kpis.unitsSold)} icon={Boxes} />
        <KpiCard label="Avg Order Value" value={formatCurrency(kpis.aov)} icon={DollarSign} />
        <KpiCard label="Inventory Value" value={formatCurrency(inventoryValue)} icon={Package} />
      </div>

      {/* Business Insights */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="font-medium text-slate-900 dark:text-white mb-4">Business Insights</h2>
        {insights.length === 0 ? (
          <p className="text-sm text-slate-400 dark:text-slate-500">Not enough data yet to generate insights for this period.</p>
        ) : (
          <ul className="space-y-3">
            {insights.map((ins, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
                <span className="mt-0.5">{ins.icon}</span>
                {ins.text}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Revenue Trend">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={((v: number) => formatCurrency(v)) as never} />
              <Line type="monotone" dataKey="revenue" stroke="#f59e0b" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Profit Trend">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={((v: number) => formatCurrency(v)) as never} />
              <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Revenue vs Cost vs Profit">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={((v: number) => formatCurrency(v)) as never} />
              <Legend />
              <Bar dataKey="revenue" fill="#f59e0b" />
              <Bar dataKey="cost" fill="#64748b" />
              <Bar dataKey="profit" fill="#10b981" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Sales by Category">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={categoryRevenue} dataKey="value" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={2}>
                {categoryRevenue.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={((v: number) => formatCurrency(v)) as never} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Top Selling Products">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={topSelling} layout="vertical" margin={{ left: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} />
              <Tooltip formatter={((v: number) => formatNumber(v)) as never} />
              <Bar dataKey="units" fill="#0ea5e9" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Most Profitable Products">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={mostProfitable}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={((v: number) => formatCurrency(v)) as never} />
              <Bar dataKey="profit" fill="#10b981" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Inventory by Category">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={inventoryByCategory}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={((v: number) => formatCurrency(v)) as never} />
              <Bar dataKey="value" fill="#8b5cf6" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Profit Margin by Product">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={marginByProduct}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 11 }} unit="%" />
              <Tooltip formatter={((v: number) => `${v.toFixed(1)}%`) as never} />
              <Bar dataKey="margin" fill="#f59e0b" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Sales Volume Trend">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={((v: number) => formatNumber(v)) as never} />
              <Line type="monotone" dataKey="units" stroke="#0ea5e9" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Profitability Matrix" full>
          <ResponsiveContainer width="100%" height={320}>
            <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" dataKey="units" name="Units Sold" tick={{ fontSize: 11 }} />
              <YAxis type="number" dataKey="margin" name="Profit Margin" unit="%" tick={{ fontSize: 11 }} />
              <ZAxis range={[80, 80]} />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                formatter={(((value: number, name: string) => (name === "Profit Margin" ? `${value.toFixed(1)}%` : value)) as never)}
                labelFormatter={() => ""}
              />
              {Object.keys(quadrantColor).map((q) => (
                <Scatter
                  key={q}
                  name={q}
                  data={matrix.points.filter((p) => p.quadrant === q)}
                  fill={quadrantColor[q]}
                />
              ))}
              <Legend />
            </ScatterChart>
          </ResponsiveContainer>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
            Quadrants split at the median units sold ({formatNumber(matrix.medianUnits)}) and median margin ({matrix.medianMargin.toFixed(1)}%) for the selected period.
          </p>
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({ title, children, full }: { title: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 ${full ? "lg:col-span-2" : ""}`}>
      <h3 className="text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">{title}</h3>
      {children}
    </div>
  );
}