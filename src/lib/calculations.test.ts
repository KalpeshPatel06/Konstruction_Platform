import { describe, it, expect } from "vitest";
import {
  calcLineRevenue,
  calcLineCost,
  calcProfit,
  calcProfitMargin,
  calcSaleTotals,
  calcPurchaseTotal,
  calcInventoryValue,
  calcInventoryStatus,
  applyInventoryTransaction,
  calcSaleReversalRestock,
  classifyProfitability,
  calcPercentChange,
} from "./calculations";

describe("calcLineRevenue / calcLineCost", () => {
  it("multiplies quantity by unit price", () => {
    expect(calcLineRevenue(50, 12)).toBe(600);
  });
  it("multiplies quantity by unit cost", () => {
    expect(calcLineCost(50, 6.5)).toBe(325);
  });
  it("handles fractional quantities/prices without floating point drift", () => {
    expect(calcLineRevenue(3, 0.1)).toBe(0.3);
  });
});

describe("calcProfit", () => {
  it("is revenue minus cost", () => {
    expect(calcProfit(600, 325)).toBe(275);
  });
  it("can be negative (selling below cost)", () => {
    expect(calcProfit(100, 150)).toBe(-50);
  });
});

describe("calcProfitMargin", () => {
  it("is profit / revenue * 100", () => {
    expect(calcProfitMargin(275, 600)).toBeCloseTo(45.83, 1);
  });
  it("returns 0 when revenue is zero (avoids divide-by-zero)", () => {
    expect(calcProfitMargin(0, 0)).toBe(0);
  });
  it("returns 0 when revenue is negative", () => {
    expect(calcProfitMargin(10, -5)).toBe(0);
  });
});

describe("calcSaleTotals — matches the record_sale SQL function", () => {
  it("computes the worked example from the spec: Cement x50 @ $12 + Blocks x100 @ $2", () => {
    const totals = calcSaleTotals(
      [
        { quantity: 50, unitPrice: 12, unitCost: 6.5 },
        { quantity: 100, unitPrice: 2, unitCost: 1.1 },
      ],
      0,
      0
    );
    expect(totals.subtotal).toBe(800); // 600 + 200
    expect(totals.cost).toBe(435); // 325 + 110
    expect(totals.totalAmount).toBe(800);
    expect(totals.profit).toBe(365);
    expect(totals.margin).toBeCloseTo(45.63, 1);
  });

  it("applies discount and tax to the total but not to cost", () => {
    const totals = calcSaleTotals([{ quantity: 10, unitPrice: 10, unitCost: 4 }], 5, 8);
    expect(totals.subtotal).toBe(100);
    expect(totals.totalAmount).toBe(103); // 100 - 5 + 8
    expect(totals.cost).toBe(40);
    expect(totals.profit).toBe(63); // 103 - 40
  });

  it("returns zeros for an empty line list", () => {
    const totals = calcSaleTotals([], 0, 0);
    expect(totals).toEqual({ subtotal: 0, cost: 0, totalAmount: 0, profit: 0, margin: 0 });
  });
});

describe("calcPurchaseTotal", () => {
  it("computes the worked example from the spec: Cement x200 @ $8 = $1,600", () => {
    expect(calcPurchaseTotal([{ quantity: 200, unitCost: 8 }])).toBe(1600);
  });
  it("sums multiple lines", () => {
    expect(
      calcPurchaseTotal([
        { quantity: 200, unitCost: 8 },
        { quantity: 50, unitCost: 3 },
      ])
    ).toBe(1750);
  });
});

describe("calcInventoryValue", () => {
  it("is current stock times cost price", () => {
    expect(calcInventoryValue(655, 6.5)).toBe(4257.5);
  });
});

describe("calcInventoryStatus", () => {
  it("is out_of_stock at exactly zero", () => {
    expect(calcInventoryStatus(0, 50)).toBe("out_of_stock");
  });
  it("is low_stock when at or below minimum", () => {
    expect(calcInventoryStatus(50, 50)).toBe("low_stock");
    expect(calcInventoryStatus(10, 50)).toBe("low_stock");
  });
  it("is healthy above minimum", () => {
    expect(calcInventoryStatus(51, 50)).toBe("healthy");
  });
});

describe("applyInventoryTransaction — the running-ledger example from the spec", () => {
  it("Initial +500, Purchase +200, Sale -50, Return +10, Adjustment -5 => 655", () => {
    let stock = 0;
    stock = applyInventoryTransaction(stock, 500); // initial
    stock = applyInventoryTransaction(stock, 200); // purchase
    stock = applyInventoryTransaction(stock, -50); // sale
    stock = applyInventoryTransaction(stock, 10); // return
    stock = applyInventoryTransaction(stock, -5); // adjustment
    expect(stock).toBe(655);
  });

  it("throws rather than allowing stock to go negative", () => {
    expect(() => applyInventoryTransaction(10, -20)).toThrow(/negative/i);
  });
});

describe("calcSaleReversalRestock", () => {
  it("restores the absolute quantity that was deducted", () => {
    expect(calcSaleReversalRestock(-50)).toBe(50);
    expect(calcSaleReversalRestock(50)).toBe(50);
  });
});

describe("classifyProfitability", () => {
  const medianUnits = 100;
  const medianMargin = 30;

  it("classifies high sales + high margin as Star Products", () => {
    expect(classifyProfitability(150, 40, medianUnits, medianMargin)).toBe("Star Products");
  });
  it("classifies high sales + low margin as High Volume / Low Margin", () => {
    expect(classifyProfitability(150, 10, medianUnits, medianMargin)).toBe("High Volume / Low Margin");
  });
  it("classifies low sales + high margin as Growth Opportunities", () => {
    expect(classifyProfitability(50, 40, medianUnits, medianMargin)).toBe("Growth Opportunities");
  });
  it("classifies low sales + low margin as Review Products", () => {
    expect(classifyProfitability(50, 10, medianUnits, medianMargin)).toBe("Review Products");
  });
  it("treats exactly-median values as 'high' (inclusive boundary)", () => {
    expect(classifyProfitability(100, 30, medianUnits, medianMargin)).toBe("Star Products");
  });
});

describe("calcPercentChange", () => {
  it("computes the worked example: revenue increased 18.5%", () => {
    expect(calcPercentChange(11850, 10000)).toBeCloseTo(18.5, 1);
  });
  it("computes a decrease", () => {
    expect(calcPercentChange(9160, 10000)).toBeCloseTo(-8.4, 1);
  });
  it("returns null when there is no previous-period baseline", () => {
    expect(calcPercentChange(500, 0)).toBeNull();
  });
});
