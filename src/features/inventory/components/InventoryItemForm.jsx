import { useState } from "react";
import { ArrowDownUp, Coins, History, Package, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../../i18n/I18nContext";
import {
  BlockState, Button, ControlPanel, FieldGrid, FieldInput, FormHeader, FormSheet, ListView, Notebook, SmartButtons, StatusBadge, formatNumber,
} from "../../../shared/components/kit";
import { useItemCard, usePurchasePrices, useSetStandardCost, useSetYield } from "../api/inventoryPhase1Api";
import { inventoryErrorMessage } from "../utils/inventoryErrors";
import { parseYield } from "../utils/inventoryYield";
import { ItemPurchaseUnits } from "./ItemPurchaseUnits";
import { businessDaysAgo } from "../../../shared/utils/businessDay";

const num = (value, digits = 2) => (value === null || value === undefined ? "—" : formatNumber(Number(value), digits));
const percent = (value) => (value === null || value === undefined ? "—" : `${formatNumber(Number(value), 2)}%`);

// The item's form, Odoo style: smart buttons (on hand, value, average cost, moves, purchases), the main fields
// (standard cost editable with Inventory.Configure), and a notebook with the item card and the purchase price history.
export function InventoryItemForm({ companyId, branchId, itemId, locationId, currencyCode = "", canConfigure, onBack, onAdjust }) {
  const { t } = useI18n();
  // The item card's period: the company's last 30 days (report review item أ).
  const [from, setFrom] = useState(() => businessDaysAgo(30));
  const [to, setTo] = useState(() => businessDaysAgo(0));
  const [tab, setTab] = useState("card");
  const [editingCost, setEditingCost] = useState(null);
  const [editingYield, setEditingYield] = useState(null);

  const fromUtc = from ? new Date(`${from}T00:00:00`).toISOString() : undefined;
  const toUtc = to ? new Date(new Date(`${to}T00:00:00`).getTime() + 86400000).toISOString() : undefined;
  const cardQuery = useItemCard(companyId, branchId, itemId, { locationId, fromUtc, toUtc });
  const pricesQuery = usePurchasePrices(companyId, itemId);
  const setStandardCost = useSetStandardCost(companyId);
  const setYield = useSetYield(companyId);

  const card = cardQuery.data;
  const item = card?.item;
  const prices = pricesQuery.data;
  const money = currencyCode ? ` ${currencyCode}` : "";

  const saveStandardCost = () => {
    const raw = String(editingCost ?? "").trim();
    const value = raw === "" ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      toast.error(t("inventory.phase1.standardCostInvalid"));
      return;
    }
    setStandardCost.mutate(
      { itemId, standardCost: value },
      {
        onSuccess: () => {
          setEditingCost(null);
          toast.success(t("inventory.phase1.saved"));
        },
        onError: (error) => toast.error(inventoryErrorMessage(error?.response?.data?.errors?.[0]?.code, t) || t("inventory.phase1.error")),
      },
    );
  };

  const saveYield = () => {
    const parsed = parseYield(editingYield, { allowsFractional: item?.allowsFractionalQuantity !== false });
    if (parsed.errorKey) {
      toast.error(t(parsed.errorKey));
      return;
    }
    setYield.mutate(
      { itemId, yieldPercent: parsed.value },
      {
        onSuccess: () => {
          setEditingYield(null);
          toast.success(t("inventory.phase1.saved"));
        },
        onError: (error) => toast.error(inventoryErrorMessage(error?.response?.data?.errors?.[0]?.code, t) || t("inventory.phase1.error")),
      },
    );
  };

  const smartButtons = card
    ? [
        { id: "onHand", label: `${t("inventory.stock.col.onHand")} (${item.unitSymbol})`, count: num(card.onHandQuantity, 3), icon: Package },
        { id: "value", label: `${t("inventory.phase1.col.value")}${money}`, count: num(card.stockValue), icon: Coins },
        { id: "average", label: t("inventory.phase1.col.averageCost"), count: num(card.averageUnitCost, 4), icon: ArrowDownUp },
        { id: "moves", label: t("inventory.phase1.moves"), count: card.lines.length, icon: History, onClick: () => setTab("card") },
        { id: "purchases", label: t("inventory.phase1.purchases"), count: prices?.receipts.length ?? "…", icon: ShoppingCart, onClick: () => setTab("prices") },
      ]
    : [];

  const cardColumns = [
    { key: "date", header: t("inventory.phase1.col.date"), render: (line) => new Date(line.createdAtUtc).toLocaleString() },
    { key: "type", header: t("inventory.phase1.col.type"), render: (line) => t(`inventory.type.${line.type}`) },
    { key: "reason", header: t("inventory.phase1.col.reference"), render: (line) => <span className="text-muted">{line.reason || ""}</span> },
    { key: "qty", header: t("inventory.phase1.col.quantity"), type: "number", fractionDigits: 3, value: (line) => line.quantityDelta },
    {
      key: "unitCost",
      header: t("inventory.phase1.col.unitCost"),
      type: "currency",
      fractionDigits: 4,
      value: (line) => line.unitCost,
      render: (line) => (line.hasCost ? num(line.unitCost, 4) : <StatusBadge tone="warning">{t("inventory.phase1.noCost")}</StatusBadge>),
    },
    { key: "valueDelta", header: t("inventory.phase1.col.valueChange"), type: "currency", value: (line) => line.valueDelta ?? 0 },
    { key: "runningQty", header: t("inventory.phase1.col.runningQuantity"), type: "number", fractionDigits: 3, value: (line) => line.runningQuantity },
    { key: "runningValue", header: t("inventory.phase1.col.runningValue"), type: "currency", value: (line) => line.runningValue },
  ];

  const priceColumns = [
    { key: "date", header: t("inventory.phase1.col.date"), render: (row) => new Date(row.receivedAtUtc).toLocaleDateString() },
    { key: "receipt", header: t("inventory.phase1.col.receipt"), render: (row) => <span className="kit-num" dir="ltr">GRN-{row.goodsReceiptNumber}</span> },
    { key: "po", header: t("inventory.phase1.col.purchaseOrder"), render: (row) => <span className="kit-num" dir="ltr">PO-{row.purchaseOrderNumber}</span> },
    { key: "supplier", header: t("inventory.phase1.col.supplier"), render: (row) => row.supplierName },
    { key: "qty", header: t("inventory.phase1.col.quantity"), type: "number", fractionDigits: 3, value: (row) => row.quantity },
    { key: "unitCost", header: t("inventory.phase1.col.unitCost"), type: "currency", fractionDigits: 4, value: (row) => row.unitCost },
    {
      key: "change",
      header: t("inventory.phase1.col.change"),
      render: (row) => (
        <span className={`kit-num ${row.changePercent > 0 ? "text-danger" : row.changePercent < 0 ? "text-success" : "text-muted"}`} dir="ltr">
          {percent(row.changePercent)}
        </span>
      ),
    },
  ];

  const fields = item
    ? [
        { id: "code", label: t("inventory.stock.col.code"), value: item.code, numeric: true },
        { id: "unit", label: t("inventory.stock.col.uom"), value: item.unitSymbol },
        { id: "classification", label: t("inventory.phase1.col.classification"), value: t(`inventory.classification.${item.classification}`) },
        { id: "costed", label: t("inventory.phase1.col.cost"), value: card.isCosted ? t("inventory.phase1.costed") : t("inventory.phase1.costMissing") },
        {
          id: "standardCost",
          label: `${t("inventory.phase1.standardCost")}${money}`,
          value:
            editingCost !== null ? (
              <span className="flex items-center gap-1.5">
                <FieldInput
                  type="number"
                  min="0"
                  step="0.0001"
                  value={editingCost}
                  onChange={(event) => setEditingCost(event.target.value)}
                  aria-label={t("inventory.phase1.standardCost")}
                  className="w-32"
                />
                <Button size="sm" variant="primary" loading={setStandardCost.isPending} onClick={saveStandardCost}>
                  {t("inventory.phase1.save")}
                </Button>
                <Button size="sm" variant="link" onClick={() => setEditingCost(null)}>
                  {t("inventory.phase1.cancel")}
                </Button>
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span className="kit-num" dir="ltr">{num(item.standardCost, 4)}</span>
                {canConfigure && (
                  <Button size="sm" variant="link" onClick={() => setEditingCost(item.standardCost ?? "")}>
                    {t("inventory.phase1.edit")}
                  </Button>
                )}
              </span>
            ),
        },
        {
          id: "yield",
          label: t("inventory.yield.label"),
          value:
            editingYield !== null ? (
              <span className="flex items-center gap-1.5">
                <FieldInput
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={editingYield}
                  onChange={(event) => setEditingYield(event.target.value)}
                  aria-label={t("inventory.yield.label")}
                  className="w-24"
                />
                <span className="text-muted">%</span>
                <Button size="sm" variant="primary" loading={setYield.isPending} onClick={saveYield}>
                  {t("inventory.phase1.save")}
                </Button>
                <Button size="sm" variant="link" onClick={() => setEditingYield(null)}>
                  {t("inventory.phase1.cancel")}
                </Button>
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span className="kit-num" dir="ltr" title={t("inventory.yield.hint")}>{num(item.yieldPercent ?? 100, 2)}%</span>
                {canConfigure && item.allowsFractionalQuantity !== false && (
                  <Button size="sm" variant="link" onClick={() => setEditingYield(String(item.yieldPercent ?? 100))}>
                    {t("inventory.phase1.edit")}
                  </Button>
                )}
                {item.allowsFractionalQuantity === false && <span className="text-xs text-muted">{t("inventory.yield.wholeUnitsNote")}</span>}
              </span>
            ),
        },
        { id: "lastPurchase", label: `${t("inventory.phase1.lastPurchase")}${money}`, numeric: true, value: num(prices?.lastUnitCost, 4) },
      ]
    : [];

  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[
          { label: t("nav.inventory") },
          { label: t("inventory.tabs.stock"), onClick: onBack },
          { label: item ? `${item.code} · ${item.name}` : "…" },
        ]}
      />
      <BlockState status={cardQuery.isLoading ? "loading" : cardQuery.isError ? "error" : "ready"} errorMessage={t("inventory.phase1.loadError")}>
        {card && (
          <div>
            <FormHeader
              actions={
                onAdjust && (
                  <Button size="sm" variant="primary" onClick={() => onAdjust(itemId)}>
                    {t("inventory.stock.adjustStock")}
                  </Button>
                )
              }
              status={<StatusBadge tone={item.status === "Active" ? "success" : "neutral"}>{t(`inventory.phase1.itemStatus.${item.status}`)}</StatusBadge>}
            />
            <FormSheet eyebrow={t("inventory.phase1.item")} title={item.name} smartButtons={<SmartButtons items={smartButtons} />}>
              <FieldGrid fields={fields} />
              <Notebook
                activeTab={tab}
                onTabChange={setTab}
                tabs={[
                  {
                    id: "card",
                    label: t("inventory.phase1.itemCard"),
                    content: (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-end gap-3 text-sm">
                          <label className="flex flex-col gap-1 text-muted">
                            {t("inventory.phase1.from")}
                            <FieldInput type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
                          </label>
                          <label className="flex flex-col gap-1 text-muted">
                            {t("inventory.phase1.to")}
                            <FieldInput type="date" value={to} onChange={(event) => setTo(event.target.value)} />
                          </label>
                          <span className="text-muted">
                            {t("inventory.phase1.opening")}: <span className="kit-num font-bold text-ink" dir="ltr">{num(card.openingQuantity, 3)} · {num(card.openingValue)}</span>
                          </span>
                          <span className="text-muted">
                            {t("inventory.phase1.closing")}: <span className="kit-num font-bold text-ink" dir="ltr">{num(card.closingQuantity, 3)} · {num(card.closingValue)}</span>
                          </span>
                        </div>
                        {card.isTruncated && <div className="text-xs text-warning">{t("inventory.phase1.truncated")}</div>}
                        <ListView
                          columns={cardColumns}
                          rows={card.lines}
                          getRowKey={(line) => `${line.stockTransactionId}`}
                          emptyTitle={t("inventory.phase1.noMovesTitle")}
                          emptyMessage={t("inventory.phase1.noMovesMessage")}
                        />
                      </div>
                    ),
                  },
                  {
                    id: "units",
                    label: t("inventory.units.title"),
                    content: <ItemPurchaseUnits companyId={companyId} itemId={itemId} canConfigure={canConfigure} />,
                  },
                  {
                    id: "prices",
                    label: t("inventory.phase1.purchasePrices"),
                    content: (
                      <div className="space-y-2">
                        {prices && prices.receipts.length > 0 && (
                          <div className="flex flex-wrap gap-4 text-sm text-muted">
                            <span>{t("inventory.phase1.min")}: <b className="kit-num text-ink" dir="ltr">{num(prices.minUnitCost, 4)}</b></span>
                            <span>{t("inventory.phase1.max")}: <b className="kit-num text-ink" dir="ltr">{num(prices.maxUnitCost, 4)}</b></span>
                            <span>{t("inventory.phase1.weightedAverage")}: <b className="kit-num text-ink" dir="ltr">{num(prices.averageUnitCost, 4)}</b></span>
                            <span>{t("inventory.phase1.lastVsStandard")}: <b className="kit-num text-ink" dir="ltr">{percent(prices.lastVersusStandardPercent)}</b></span>
                          </div>
                        )}
                        <ListView
                          columns={priceColumns}
                          rows={prices?.receipts ?? []}
                          getRowKey={(row) => row.goodsReceiptId}
                          status={pricesQuery.isLoading ? "loading" : pricesQuery.isError ? "error" : "ready"}
                          emptyTitle={t("inventory.phase1.noPurchasesTitle")}
                          emptyMessage={t("inventory.phase1.noPurchasesMessage")}
                        />
                      </div>
                    ),
                  },
                ]}
              />
            </FormSheet>
          </div>
        )}
      </BlockState>
    </div>
  );
}
