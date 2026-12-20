import { useState } from "react";
import { toast } from "sonner";
import { PackageCheck, Recycle, ShieldAlert, Sparkles } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { Button, StatusBadge } from "../../../shared/components/kit";
import {
  CLASSIFICATIONS,
  useInventorySettings,
  useOverrideRefund,
  useRefundDispositions,
  useResaleSuggestions,
  useSetClassification,
  useUpdateInventorySettings,
} from "../api/inventoryPhase0Api";

const errorText = (error, t) => error?.response?.data?.errors?.[0]?.message || error?.message || t("inventory.phase0.error");

/** The item's classification: a badge, or a select for users who may configure inventory. */
export function ClassificationField({ companyId, item, canConfigure }) {
  const { t } = useI18n();
  const setClassification = useSetClassification(companyId);
  const value = item.classification || "Raw";
  if (!canConfigure) return <StatusBadge tone="neutral">{t(`inventory.classification.${value}`)}</StatusBadge>;
  return (
    <label className="flex flex-col gap-1 text-xs font-bold text-muted">
      {t("inventory.classification.label")}
      <select
        value={value}
        disabled={setClassification.isPending}
        data-testid="item-classification"
        onChange={(event) =>
          setClassification.mutate(
            { ids: [item.inventoryItemId], classification: event.target.value },
            { onError: (error) => toast.error(errorText(error, t)) },
          )
        }
        className="kit-frame min-h-9 border border-line bg-surface px-2 text-sm text-ink"
      >
        {CLASSIFICATIONS.map((option) => (
          <option key={option} value={option}>{t(`inventory.classification.${option}`)}</option>
        ))}
      </select>
      <span className="font-normal text-subtle">{t(value === "GoodsForResale" ? "inventory.classification.hintResale" : "inventory.classification.hintPrepared")}</span>
    </label>
  );
}

/** Items that look sold as they are (the only 1:1 component of a product). Applied by the user, one click; never automatic. */
export function ResaleSuggestions({ companyId, canConfigure }) {
  const { t } = useI18n();
  const suggestions = useResaleSuggestions(companyId, canConfigure);
  const setClassification = useSetClassification(companyId);
  const rows = suggestions.data ?? [];
  if (!canConfigure || rows.length === 0) return null;
  const apply = (ids) =>
    setClassification.mutate(
      { ids, classification: "GoodsForResale" },
      {
        onSuccess: (count) => {
          toast.success(t("inventory.suggestions.applied", { count }));
          suggestions.refetch();
        },
        onError: (error) => toast.error(errorText(error, t)),
      },
    );
  return (
    <section className="kit-frame space-y-2 border border-accent-line bg-accent-soft p-3" data-testid="resale-suggestions" aria-label={t("inventory.suggestions.title")}>
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles size={16} className="text-accent" aria-hidden="true" />
        <strong className="text-sm text-ink">{t("inventory.suggestions.title", { count: rows.length })}</strong>
        <span className="text-xs text-muted">{t("inventory.suggestions.hint")}</span>
        <Button size="sm" className="ms-auto" loading={setClassification.isPending} onClick={() => apply(rows.map((row) => row.inventoryItemId))}>
          {t("inventory.suggestions.applyAll")}
        </Button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {rows.map((row) => (
          <li key={row.inventoryItemId} className="kit-frame flex items-center gap-2 border border-line bg-surface px-2 py-1 text-xs">
            <span className="font-bold text-ink">{row.name}</span>
            <span className="text-subtle">← {row.productName}</span>
            <Button variant="link" size="sm" disabled={setClassification.isPending} onClick={() => apply([row.inventoryItemId])}>
              {t("inventory.suggestions.apply")}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Company inventory settings: the negative-stock policy (default Allow). */
export function InventorySettingsPanel({ companyId, canConfigure }) {
  const { t } = useI18n();
  const settings = useInventorySettings(companyId);
  const update = useUpdateInventorySettings(companyId);
  const [choice, setChoice] = useState(null);
  const current = choice ?? settings.data?.negativeStockPolicy ?? "Allow";
  return (
    <section className="kit-frame kit-surface max-w-2xl space-y-3 border border-line p-4" aria-label={t("inventory.settings.title")}>
      <h2 className="text-sm font-bold text-ink">{t("inventory.settings.negativeTitle")}</h2>
      {["Allow", "Block"].map((policy) => (
        <label key={policy} className="kit-frame flex cursor-pointer items-start gap-3 border border-line p-3">
          <input
            type="radio"
            name="negative-stock-policy"
            value={policy}
            checked={current === policy}
            disabled={!canConfigure}
            onChange={() => setChoice(policy)}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-bold text-ink">
              {t(`inventory.settings.${policy}`)}
              {policy === "Allow" && <span className="ms-2 text-xs font-normal text-subtle">{t("inventory.settings.default")}</span>}
            </span>
            <span className="block text-xs text-muted">{t(`inventory.settings.${policy}Hint`)}</span>
          </span>
        </label>
      ))}
      <Button
        size="sm"
        disabled={!canConfigure || current === settings.data?.negativeStockPolicy}
        loading={update.isPending}
        onClick={() =>
          update.mutate(current, {
            onSuccess: () => {
              setChoice(null);
              toast.success(t("inventory.settings.saved"));
            },
            onError: (error) => toast.error(errorText(error, t)),
          })
        }
      >
        {t("inventory.settings.save")}
      </Button>
      {!canConfigure && <p className="text-xs text-subtle">{t("inventory.settings.readOnly")}</p>}
    </section>
  );
}

/** What refunds did to stock: back to stock or waste; a manager (Inventory.AdjustStock) can switch either way. */
export function InventoryRefundsPanel({ companyId, branchId, canAdjust }) {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const list = useRefundDispositions(companyId, branchId, page);
  const override = useOverrideRefund(companyId, branchId);
  const data = list.data;
  const rows = data?.items ?? [];
  const switchTo = (row) => {
    const next = row.disposition === "Restock" ? "Waste" : "Restock";
    if (!window.confirm(t(next === "Restock" ? "inventory.refunds.confirmRestock" : "inventory.refunds.confirmWaste", { qty: row.quantity, item: row.itemName })))
      return;
    override.mutate(
      { dispositionId: row.dispositionId, disposition: next },
      { onSuccess: () => toast.success(t("inventory.refunds.switched")), onError: (error) => toast.error(errorText(error, t)) },
    );
  };
  return (
    <section className="kit-frame kit-surface border border-line" aria-label={t("inventory.refunds.title")}>
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <h2 className="text-sm font-bold text-ink">{t("inventory.refunds.title")}</h2>
        <span className="text-xs text-muted">{t("inventory.refunds.hint")}</span>
      </header>
      {list.isError ? (
        <p role="alert" className="p-4 text-sm text-danger">{errorText(list.error, t)}</p>
      ) : !data ? (
        <p className="p-4 text-sm text-subtle">{t("inventory.overview.loading")}</p>
      ) : rows.length === 0 ? (
        <p className="p-4 text-sm text-subtle" data-testid="refunds-empty">{t("inventory.refunds.empty")}</p>
      ) : (
        <table className="w-full text-sm" data-testid="refunds-table">
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th className="px-3 py-2 text-start">{t("inventory.refunds.col.date")}</th>
              <th className="px-3 py-2 text-start">{t("inventory.refunds.col.document")}</th>
              <th className="px-3 py-2 text-start">{t("inventory.refunds.col.item")}</th>
              <th className="px-3 py-2 text-end">{t("inventory.refunds.col.quantity")}</th>
              <th className="px-3 py-2 text-start">{t("inventory.refunds.col.result")}</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.dispositionId} className="border-b border-line last:border-b-0" data-disposition={row.disposition}>
                <td className="px-3 py-2 text-muted"><span dir="ltr">{new Date(row.createdAtUtc).toLocaleString()}</span></td>
                <td className="px-3 py-2"><span dir="ltr">{row.creditNoteNumber ?? "—"}</span> <span className="text-xs text-subtle" dir="ltr">{row.orderNumber}</span></td>
                <td className="px-3 py-2">{row.itemName} <span className="text-xs text-subtle">{row.itemCode}</span></td>
                <td className="px-3 py-2 text-end"><span dir="ltr">{row.quantity} {row.unitSymbol}</span></td>
                <td className="px-3 py-2">
                  <span className="inline-flex items-center gap-1">
                    {row.disposition === "Restock" ? <PackageCheck size={14} className="text-success" aria-hidden="true" /> : <Recycle size={14} className="text-warning" aria-hidden="true" />}
                    <StatusBadge tone={row.disposition === "Restock" ? "success" : "warning"}>{t(`inventory.refunds.${row.disposition}`)}</StatusBadge>
                    {row.overridden && (
                      <span className="inline-flex items-center gap-1 text-xs text-subtle">
                        <ShieldAlert size={12} aria-hidden="true" /> {t("inventory.refunds.changedByManager")}
                      </span>
                    )}
                  </span>
                </td>
                <td className="px-3 py-2 text-end">
                  {canAdjust && (
                    <Button variant="secondary" size="sm" loading={override.isPending} onClick={() => switchTo(row)}>
                      {t(row.disposition === "Restock" ? "inventory.refunds.toWaste" : "inventory.refunds.toStock")}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data && data.totalPages > 1 && (
        <footer className="flex items-center justify-end gap-2 border-t border-line px-3 py-2 text-xs">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>{t("inventory.refunds.previous")}</Button>
          <span dir="ltr">{page} / {data.totalPages}</span>
          <Button variant="secondary" size="sm" disabled={page >= data.totalPages} onClick={() => setPage((value) => value + 1)}>{t("inventory.refunds.next")}</Button>
        </footer>
      )}
    </section>
  );
}
