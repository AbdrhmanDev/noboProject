import { useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, PackagePlus, Save, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { ItemLinks } from "./ItemLinks";
import { useI18n } from "../../../i18n/I18nContext";
import { BlockState, Button, ControlPanel, FieldInput, ListView, StatusBadge, TotalsSummary, formatNumber } from "../../../shared/components/kit";
import { useCountOptions } from "../api/inventoryCountsApi";
import { inventoryReorderApi, useReorderMutation, useReorderRules, useReorderSuggestions } from "../api/inventoryReorderApi";
import { reorderCsvColumns, reorderCsvRows, toOrdersInput, toRulesInput, suggestionInUnit } from "../utils/inventoryReorder";
import { CsvButton } from "../../../shared/components/CsvButton";
import { ROUTES } from "../../../utils/routes";

const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink disabled:opacity-50";
const qty = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3));
const num = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const apiError = (error, t) => {
  const code = error?.response?.data?.errors?.[0]?.code;
  const key = code ? `inventory.reorder.errors.${code}` : "";
  const message = key ? t(key) : "";
  return message && message !== key ? message : error?.response?.data?.errors?.[0]?.message || t("inventory.phase1.error");
};

// Reorder: the suggested purchase (the branch's receiving location) and the min / par rules of each location.
export function InventoryReorderView({ companyId, branchId, canConfigure, canPurchase, currencyCode = "" }) {
  const { t } = useI18n();
  const [view, setView] = useState("suggestions");
  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.reorder") }]}
        actions={
          <div className="flex gap-1" role="tablist">
            {["suggestions", "rules"].map((id) => (
              <Button key={id} size="sm" variant={view === id ? "primary" : "secondary"} role="tab" aria-selected={view === id} onClick={() => setView(id)}>
                {t(`inventory.reorder.views.${id}`)}
              </Button>
            ))}
          </div>
        }
      />
      {view === "suggestions" ? (
        <SuggestedPurchase companyId={companyId} branchId={branchId} canPurchase={canPurchase} currencyCode={currencyCode} />
      ) : (
        <ReorderRules companyId={companyId} branchId={branchId} canConfigure={canConfigure} />
      )}
    </div>
  );
}

function SuggestedPurchase({ companyId, branchId, canPurchase, currencyCode }) {
  const { t } = useI18n();
  const query = useReorderSuggestions(companyId, branchId);
  const data = query.data;
  const [quantities, setQuantities] = useState({});
  const [excluded, setExcluded] = useState({});
  const [created, setCreated] = useState([]);
  const create = useReorderMutation(companyId, branchId, (orders) => inventoryReorderApi.createOrders(companyId, branchId, orders));
  const money = currencyCode ? ` (${currencyCode})` : "";

  const submit = () => {
    const input = toOrdersInput(data?.groups ?? [], quantities, excluded);
    if (input.error) return toast.error(t(input.error, { item: input.item }));
    if (!window.confirm(t("inventory.reorder.createConfirm", { count: input.orders.length }))) return;
    create.mutate(input.orders, {
      onSuccess: (orders) => {
        setCreated(orders);
        setQuantities({});
        setExcluded({});
        toast.success(t("inventory.reorder.createdToast", { count: orders.length }));
      },
      onError: (error) => toast.error(apiError(error, t)),
    });
  };

  const columns = (group) => [
    {
      key: "include",
      header: "",
      render: (line) => (
        <input
          type="checkbox"
          checked={!excluded[line.inventoryItemId]}
          disabled={!group.supplierId}
          aria-label={`${t("inventory.reorder.include")} ${line.name}`}
          onChange={(event) => setExcluded({ ...excluded, [line.inventoryItemId]: !event.target.checked })}
        />
      ),
    },
    { key: "item", header: t("inventory.stock.col.item"), render: (line) => <span><span className="text-muted">{line.code}</span> <ItemLinks itemId={line.inventoryItemId}>{line.name}</ItemLinks></span> },
    { key: "onHand", header: t("inventory.reorder.onHand"), render: (line) => <span className="kit-num" dir="ltr">{qty(line.quantityOnHand)} {line.unitSymbol}</span> },
    { key: "minPar", header: t("inventory.reorder.minPar"), render: (line) => <span className="kit-num text-muted" dir="ltr">{qty(line.minQuantity)} / {qty(line.parQuantity)}</span> },
    {
      key: "open",
      header: t("inventory.reorder.open"),
      render: (line) => (
        <span className="kit-num" dir="ltr">
          {qty(line.openPurchaseQuantity)}
          {line.draftPurchaseQuantity > 0 && (
            <span className="ms-1 text-xs text-warning" title={t("inventory.reorder.draftHint")}>
              (+{qty(line.draftPurchaseQuantity)} {t("inventory.reorder.draft")})
            </span>
          )}
        </span>
      ),
    },
    {
      key: "suggested",
      header: t("inventory.reorder.suggested"),
      render: (line) => (
        <span className="flex items-center gap-1">
          <FieldInput
            inputMode="decimal"
            dir="ltr"
            value={quantities[line.inventoryItemId] ?? String(suggestionInUnit(line).quantity)}
            disabled={!group.supplierId || excluded[line.inventoryItemId]}
            aria-label={`${t("inventory.reorder.suggested")} ${line.name}`}
            onChange={(event) => setQuantities({ ...quantities, [line.inventoryItemId]: event.target.value })}
            className="w-24 text-end"
          />
          <span className="text-xs text-subtle">{suggestionInUnit(line).unitName}</span>
          {line.purchaseUnitId && (
            <span className="text-xs text-subtle" dir="ltr">= {qty(line.suggestedQuantity)} {line.unitSymbol}</span>
          )}
          {!line.purchaseUnitId && line.orderMultiple && <span className="text-xs text-subtle">×{qty(line.orderMultiple)}</span>}
        </span>
      ),
    },
    {
      key: "cost",
      header: `${t("inventory.reorder.unitCost")}${money}`,
      render: (line) => (
        <span className="kit-num" dir="ltr">
          {num(suggestionInUnit(line).price)}
          {line.purchaseUnitId && <span className="ms-1 text-xs text-subtle">/ {line.purchaseUnitName}</span>}
          {line.costSource !== "LastPurchase" && (
            <StatusBadge tone={line.costSource === "Missing" ? "danger" : "warning"}>{t(`inventory.reorder.costSource.${line.costSource}`)}</StatusBadge>
          )}
        </span>
      ),
    },
    { key: "value", header: `${t("inventory.reorder.value")}${money}`, type: "currency", value: (line) => line.value },
  ];

  return (
    <BlockState status={query.isLoading ? "loading" : query.isError ? "error" : "ready"} errorMessage={t("inventory.phase1.loadError")}>
      {data && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-sm text-muted">
            {data.receivingLocationName ? t("inventory.reorder.intro", { location: data.receivingLocationName }) : t("inventory.reorder.noReceivingLocation")}
          </p>
          {data.groups.length > 0 && (
            <CsvButton fileName="reorder-suggestions" columns={reorderCsvColumns(t)} rows={reorderCsvRows(data.groups, t("inventory.reorder.noSupplier"))} />
          )}
          </div>
          {created.length > 0 && (
            <div role="status" className="rounded-lg border border-success bg-success-soft px-3 py-2 text-sm text-success">
              {t("inventory.reorder.created")}{" "}
              {created.map((order) => (
                <Link key={order.purchaseOrderId} to={ROUTES.PURCHASE_ORDER_DETAILS.replace(":purchaseOrderId", order.purchaseOrderId)} className="ms-1 font-bold underline">
                  <bdi>PO-{order.number}</bdi>
                </Link>
              ))}
            </div>
          )}
          {data.groups.length === 0 ? (
            <div className="kit-frame border border-line bg-surface p-4 text-sm text-muted">{t("inventory.reorder.nothingBelowMin")}</div>
          ) : (
            data.groups.map((group) => (
              <section key={group.supplierId || "none"} className="space-y-2" aria-label={group.supplierName || t("inventory.reorder.noSupplier")}>
                <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <ClipboardList size={14} aria-hidden="true" />
                  {group.supplierName || t("inventory.reorder.noSupplier")}
                  {group.supplierSuspended && <StatusBadge tone="warning">{t("inventory.reorder.supplierSuspended")}</StatusBadge>}
                </h3>
                {!group.supplierId && <p className="text-xs text-muted">{t("inventory.reorder.noSupplierHint")}</p>}
                <ListView label={group.supplierName || t("inventory.reorder.noSupplier")} columns={columns(group)} rows={group.lines} getRowKey={(line) => line.inventoryItemId} emptyTitle="" emptyMessage="" />
                {group.supplierId && (
                  <div className="flex justify-end">
                    <TotalsSummary rows={[]} total={{ label: t("inventory.reorder.groupTotal"), value: <span className="kit-num" dir="ltr">{num(group.total)} {currencyCode}</span> }} />
                  </div>
                )}
              </section>
            ))
          )}
          {data.groups.some((group) => group.supplierId) && (
            <div className="flex justify-end">
              <Button variant="primary" icon={<PackagePlus size={15} />} loading={create.isPending} disabled={!canPurchase} onClick={submit} title={canPurchase ? "" : t("inventory.reorder.needsPurchases")}>
                {t("inventory.reorder.createOrders")}
              </Button>
            </div>
          )}
          {data.belowMinElsewhere.length > 0 && (
            <section className="kit-frame space-y-2 border border-warning bg-warning-soft p-3" aria-label={t("inventory.reorder.elsewhereTitle")}>
              <h3 className="flex items-center gap-2 text-sm font-bold text-warning">
                <TriangleAlert size={14} aria-hidden="true" />
                {t("inventory.reorder.elsewhereTitle")}
              </h3>
              <p className="text-xs text-muted">{t("inventory.reorder.elsewhereHint")}</p>
              <ul className="space-y-1 text-sm">
                {data.belowMinElsewhere.map((row) => (
                  <li key={`${row.inventoryLocationId}:${row.inventoryItemId}`} className="flex flex-wrap justify-between gap-2">
                    <span>
                      <bdi className="text-muted">{row.locationName}</bdi> · <span className="font-bold">{row.name}</span>
                    </span>
                    <span className="kit-num" dir="ltr">
                      {qty(row.quantityOnHand)} / {qty(row.minQuantity)} {row.unitSymbol}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </BlockState>
  );
}

function ReorderRules({ companyId, branchId, canConfigure }) {
  const { t } = useI18n();
  const optionsQuery = useCountOptions(companyId, branchId);
  const locations = optionsQuery.data?.locations ?? [];
  const [location, setLocation] = useState("");
  const current = location || locations.find((entry) => entry.isDefault)?.inventoryLocationId || locations[0]?.inventoryLocationId || "";
  const rulesQuery = useReorderRules(companyId, branchId, current);
  const [edits, setEdits] = useState({});
  const [search, setSearch] = useState("");
  const save = useReorderMutation(companyId, branchId, (rules) => inventoryReorderApi.saveRules(companyId, branchId, current, rules));
  const rows = (rulesQuery.data ?? []).filter((row) => {
    const text = search.trim().toLowerCase();
    return !text || `${row.code} ${row.name}`.toLowerCase().includes(text);
  });
  const isDefault = locations.find((entry) => entry.inventoryLocationId === current)?.isDefault;
  const set = (itemId, patch) => setEdits({ ...edits, [itemId]: { ...edits[itemId], ...patch } });
  const submit = () => {
    const input = toRulesInput(rulesQuery.data ?? [], edits);
    if (input.error) return toast.error(t(input.error, { item: input.item }));
    save.mutate(input.rules, { onSuccess: () => { setEdits({}); toast.success(t("inventory.phase1.saved")); }, onError: (error) => toast.error(apiError(error, t)) });
  };
  const box = (row, field) => {
    const value = edits[row.inventoryItemId]?.[field] ?? (row[`${field}Quantity`] === null ? "" : String(row[`${field}Quantity`]));
    return (
      <FieldInput
        inputMode="decimal"
        dir="ltr"
        value={value}
        disabled={!canConfigure}
        aria-label={`${t(`inventory.reorder.${field}`)} ${row.name}`}
        onChange={(event) => set(row.inventoryItemId, { [field]: event.target.value })}
        className="w-24 text-end"
      />
    );
  };
  const below = (row) => row.minQuantity !== null && row.quantityOnHand < row.minQuantity;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
          {t("inventory.overview.location")}
          <select className={SELECT} value={current} aria-label={t("inventory.overview.location")} onChange={(event) => { setLocation(event.target.value); setEdits({}); }}>
            {locations.map((entry) => (
              <option key={entry.inventoryLocationId} value={entry.inventoryLocationId}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <FieldInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("inventory.counts.searchItems")} aria-label={t("inventory.counts.searchItems")} className="w-56" />
        {canConfigure && (
          <Button size="sm" variant="primary" icon={<Save size={14} />} loading={save.isPending} disabled={Object.keys(edits).length === 0} onClick={submit}>
            {t("inventory.phase1.save")}
          </Button>
        )}
      </div>
      <p className="text-xs text-muted">{isDefault ? t("inventory.reorder.rulesHintReceiving") : t("inventory.reorder.rulesHintOther")}</p>
      <ListView
        label={t("inventory.reorder.views.rules")}
        columns={[
          { key: "code", header: t("inventory.stock.col.code"), render: (row) => <span className="text-muted">{row.code}</span> },
          { key: "name", header: t("inventory.stock.col.item"), render: (row) => <span className="font-bold">{row.name}</span> },
          { key: "onHand", header: t("inventory.reorder.onHand"), render: (row) => <span className={`kit-num ${below(row) ? "text-danger" : ""}`} dir="ltr">{qty(row.quantityOnHand)} {row.unitSymbol}</span> },
          { key: "min", header: t("inventory.reorder.min"), render: (row) => box(row, "min") },
          { key: "par", header: t("inventory.reorder.par"), render: (row) => box(row, "par") },
        ]}
        rows={rows}
        getRowKey={(row) => row.inventoryItemId}
        getRowClassName={(row) => (below(row) ? "bg-warning-soft" : undefined)}
        status={rulesQuery.isLoading ? "loading" : rulesQuery.isError ? "error" : "ready"}
        emptyTitle={t("inventory.reorder.noItems")}
        emptyMessage=""
      />
    </div>
  );
}
