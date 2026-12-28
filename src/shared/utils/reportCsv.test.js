// Review item د: the CSV columns of the report screens -- headers translated, numbers plain, nothing the screen leaves out.
import { describe, expect, it } from "vitest";
import { toCsv, csvColumns } from "./csv";
import { pricesCsvColumns } from "../../features/inventory-analytics/utils/prices";
import { menuCsvColumns } from "../../features/inventory-analytics/utils/menuEngineering";
import { avtCsvColumns } from "../../features/inventory-analytics/utils/avt";
import { lossAlertCsvColumns, lossEmployeeCsvColumns, lossEventCsvColumns, lossShiftCsvColumns } from "../../features/loss-prevention/utils/lossCsv";
import { reorderCsvColumns, reorderCsvRows } from "../../features/inventory/utils/inventoryReorder";

const t = (key) => key;
const body = (columns, rows) => toCsv(columns, rows).slice(1).split("\r\n").filter(Boolean);
const totals = { sales: 1000, refundValue: 50, refundCount: 2, voidValue: 10, voidCount: 1, refundVoidPercent: 6, discountValue: 5, wasteValue: 3, countVarianceValue: -4, cashVarianceAmount: -1.5 };

describe("report CSV columns", () => {
  it("keeps only columns with a value", () => {
    expect(csvColumns([{ header: "a", value: (row) => row.a }, { header: "b", render: () => "x" }]).map((column) => column.header)).toEqual(["a"]);
  });

  it("price movers: plain numbers", () => {
    const [, row] = body(pricesCsvColumns(t), [{ code: "T-1", name: "طماطم", lastPrice: "4.5", previousPrice: 4, changePercent: 12.5, vsAveragePercent: null, quantityBought: 10, unitSymbol: "kg", impact: 5, affectedVariantCount: 3 }]);
    expect(row).toBe("T-1,طماطم,4.5,4,12.5,,10,kg,5,3");
  });

  it("menu engineering: product, variant only when it says something, translated class", () => {
    const lines = body(menuCsvColumns(t), [
      { productName: "برجر", variantName: "كبير", class: "Star", quantity: 3, menuMixPercent: 10, averagePrice: 30, averageCost: 9, contributionMargin: 21, totalContributionMargin: 63, foodCostPercent: 30 },
      { productName: "شاي", variantName: "Regular", class: "Dog", quantity: 1, menuMixPercent: 1, averagePrice: 5, averageCost: 1, contributionMargin: 4, totalContributionMargin: 4, foodCostPercent: null },
    ]);
    expect(lines[1]).toBe("برجر,كبير,inventoryAnalytics.menu.class.Star,3,10,30,9,21,63,30");
    expect(lines[2]).toBe("شاي,,inventoryAnalytics.menu.class.Dog,1,1,5,1,4,4,");
  });

  it("AvT count has a header and a row per line", () => {
    const columns = avtCsvColumns(t);
    expect(columns.length).toBeGreaterThan(3);
    expect(body(columns, [{}]).length).toBe(2);
  });

  it("loss prevention: shifts, employees, events and alerts", () => {
    expect(body(lossShiftCsvColumns(t), [{ shiftId: null, totals }])[1]).toBe("lossPrevention.outsideShifts,,,1000,50,2,10,1,6,5,3,-4,-1.5");
    expect(body(lossEmployeeCsvColumns(t), [{ name: "سارة", shiftCount: 2, totals }])[1]).toBe("سارة,2,1000,50,2,10,1,6,5,3,-4,-1.5");
    const event = body(lossEventCsvColumns(t), [{ atUtc: null, kind: "Refund", isCash: true, employeeName: "سارة", approvedByName: null, reference: "=1+1", reason: null, value: 90, shiftMatch: "Own" }])[1];
    expect(event).toBe(",lossPrevention.kind.Refund · lossPrevention.cash,سارة,,'=1+1,,90,");
    const alert = body(lossAlertCsvColumns(t, () => "تفاصيل"), [{ kind: "OwnOrderRefund", employeeName: "سارة", shiftId: null, day: "2026-12-28", value: 30, lastAtUtc: null, review: null }])[1];
    expect(alert).toBe("lossPrevention.alert.kind.OwnOrderRefund,سارة,lossPrevention.outsideShifts 2026-12-28,تفاصيل,30,,");
  });

  it("reorder: every supplier's lines in one file, the supplier on each row", () => {
    const rows = reorderCsvRows([
      { supplierName: "المورد أ", lines: [{ code: "A", name: "دقيق", unitSymbol: "kg", quantityOnHand: 1, minQuantity: 2, parQuantity: 5, openPurchaseQuantity: 0, suggestedQuantity: 4, unitCost: 3, value: 12 }] },
      { supplierName: null, lines: [{ code: "B", name: "ملح", unitSymbol: "kg", quantityOnHand: 0, minQuantity: 1, parQuantity: 2, openPurchaseQuantity: 1, suggestedQuantity: 1, unitCost: null, value: 0 }] },
    ], "بدون مورد");
    const lines = body(reorderCsvColumns(t), rows);
    expect(lines.slice(1)).toEqual(["المورد أ,A,دقيق,kg,1,2,5,0,4,3,12", "بدون مورد,B,ملح,kg,0,1,2,1,1,,0"]);
  });
});
