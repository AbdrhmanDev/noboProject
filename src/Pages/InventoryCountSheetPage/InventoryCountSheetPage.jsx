import { useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, CheckCheck, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../i18n/I18nContext";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useHasPermission } from "../../features/companies/hooks/useCompanies";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { Button, formatNumber } from "../../shared/components/kit";
import { inventoryCountsApi, useCount, useCountLine, useCountMutation } from "../../features/inventory/api/inventoryCountsApi";
import { parseCountedQuantity } from "../../features/inventory/utils/inventoryCounts";
import { ROUTES } from "../../utils/routes";

const qty = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3));
const apiError = (error, t) => {
  const code = error?.response?.data?.errors?.[0]?.code;
  const key = code ? `inventory.counts.errors.${code}` : "";
  const message = key ? t(key) : "";
  return message && message !== key ? message : error?.response?.data?.errors?.[0]?.message || t("inventory.phase1.error");
};

// One line on the counting screen: a big box with the unit beside it. Saved with Enter (then the next empty box) or on leaving it.
function CountRow({ line, blindView, onSave, inputRef, onNext }) {
  const { t } = useI18n();
  const [text, setText] = useState(null);
  const shown = text ?? (line.countedQuantity === null ? "" : String(line.countedQuantity));
  const save = () => {
    if (text === null) return true;
    if (text.trim() === "") return true;
    const value = parseCountedQuantity(text, line.allowsFractionalQuantity);
    if (value === null) {
      toast.error(line.allowsFractionalQuantity ? t("inventory.counts.sheet.invalid") : t("inventory.counts.sheet.wholeOnly", { unit: line.unitName }));
      return false;
    }
    if (value !== line.countedQuantity) onSave(line, value, () => setText(null));
    else setText(null);
    return true;
  };
  const counted = line.countedQuantity !== null;
  return (
    <li className={`rounded-xl border p-3 ${counted ? "border-success bg-success-soft/40" : "border-line bg-surface"}`} data-item={line.inventoryItemId}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-base font-bold text-ink">
            {counted && <Check size={16} className="shrink-0 text-success" aria-label={t("inventory.counts.sheet.counted")} />}
            <span className="truncate">{line.name}</span>
          </div>
          <div className="text-xs text-muted">
            <span dir="ltr">{line.code}</span>
            {line.categoryName ? ` · ${line.categoryName}` : ""}
            {line.barcode ? <span dir="ltr"> · {line.barcode}</span> : null}
          </div>
        </div>
        {!blindView && line.expectedQuantity !== null && (
          <span className="shrink-0 text-xs text-subtle">
            {t("inventory.counts.sheet.system")}: <span className="kit-num" dir="ltr">{qty(line.snapshotQuantity)}</span>
          </span>
        )}
      </div>
      <label className="mt-2 flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          dir="ltr"
          autoComplete="off"
          value={shown}
          placeholder="0"
          aria-label={`${t("inventory.counts.counted")} ${line.name} (${line.unitSymbol})`}
          onChange={(event) => setText(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (save()) onNext(line.inventoryItemId);
            }
          }}
          className="kit-focus h-14 w-full min-w-0 rounded-lg border border-line-strong bg-canvas px-3 text-end text-2xl font-bold text-ink"
        />
        <span className="w-20 shrink-0 text-lg font-bold text-ink">
          {line.unitSymbol}
          <span className="block text-xs font-normal text-muted">{line.unitName}</span>
        </span>
      </label>
    </li>
  );
}

// The storeroom counting screen (phone / tablet): scan or type a code, big boxes, units beside each box, the lines not counted
// first. Only for a count in progress; needs Inventory.Count. A blind count never shows the system quantity here.
export default function InventoryCountSheetPage() {
  const { t } = useI18n();
  const { countId } = useParams();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const countPermission = useHasPermission(currentCompanyId, "Inventory.Count");
  const canCount = Boolean(currentCompanyId) && !countPermission.isLoading && countPermission.hasPermission;
  const query = useCount(currentCompanyId, currentBranchId, countId);
  const document = query.data;
  const countLine = useCountLine(currentCompanyId, currentBranchId, countId);
  const addLine = useCountMutation(currentCompanyId, currentBranchId, (itemId) => inventoryCountsApi.addLine(currentCompanyId, currentBranchId, countId, itemId));
  const ready = useCountMutation(currentCompanyId, currentBranchId, () => inventoryCountsApi.ready(currentCompanyId, currentBranchId, countId));
  const restZero = useCountMutation(currentCompanyId, currentBranchId, () => inventoryCountsApi.countRestAsZero(currentCompanyId, currentBranchId, countId));
  const [scan, setScan] = useState("");
  const [filter, setFilter] = useState("todo");
  const inputs = useRef(new Map());
  const backTo = `${ROUTES.INVENTORY}?tab=counts&count=${countId}`;

  const lines = useMemo(() => {
    const all = document?.lines ?? [];
    const text = scan.trim().toLowerCase();
    return all.filter((line) => {
      if (filter === "todo" && line.countedQuantity !== null) return false;
      if (filter === "done" && line.countedQuantity === null) return false;
      return !text || `${line.code} ${line.name} ${line.barcode || ""}`.toLowerCase().includes(text);
    });
  }, [document, scan, filter]);

  const focusItem = (itemId) => {
    const element = inputs.current.get(itemId);
    if (element) {
      element.scrollIntoView?.({ block: "center", behavior: "smooth" });
      element.focus();
      element.select?.();
    }
  };
  const focusNext = (itemId) => {
    const order = lines.map((line) => line.inventoryItemId);
    const next = order[order.indexOf(itemId) + 1];
    if (next) focusItem(next);
  };
  const save = (line, value, done) =>
    countLine.mutate(
      { inventoryItemId: line.inventoryItemId, countedQuantity: value },
      { onSuccess: done, onError: (error) => toast.error(apiError(error, t)) },
    );

  // Enter in the scan box: exact code / barcode on the count -> its box; else ask the server; an item not on the count is added.
  const submitScan = async () => {
    const text = scan.trim();
    if (!text || !document) return;
    const local = document.lines.find((line) => line.barcode === text || line.code.toLowerCase() === text.toLowerCase());
    if (local) {
      setFilter("all");
      setScan("");
      window.setTimeout(() => focusItem(local.inventoryItemId), 0);
      return;
    }
    try {
      const itemId = await inventoryCountsApi.findItem(currentCompanyId, currentBranchId, text);
      if (!itemId) {
        toast.error(t("inventory.counts.sheet.notFound", { text }));
        return;
      }
      if (!window.confirm(t("inventory.counts.sheet.addConfirm", { text }))) return;
      addLine.mutate(itemId, {
        onSuccess: () => {
          setFilter("all");
          setScan("");
          window.setTimeout(() => focusItem(itemId), 50);
        },
        onError: (error) => toast.error(apiError(error, t)),
      });
    } catch (error) {
      toast.error(apiError(error, t));
    }
  };

  if (!currentCompanyId || !currentBranchId) return <EmptyState title={t("inventory.gate.companyRequired.title")} message={t("inventory.gate.companyRequired.message")} />;
  if (countPermission.isLoading || query.isLoading) return <LoadingState label={t("inventory.gate.checkingPermissions")} />;
  if (!canCount) return <ErrorState title={t("inventory.gate.permissionRequired.title")} message={t("inventory.counts.sheet.permission")} />;
  if (!document) return <ErrorState title={t("inventory.phase1.loadError")} message="" />;

  const progress = document.lineCount ? Math.round((document.countedCount / document.lineCount) * 100) : 0;
  const blindView = !document.showsSystemQuantities;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-10 space-y-2 border-b border-line bg-surface px-4 py-3 shadow-[var(--shadow-surface)]">
        <div className="flex items-center gap-3">
          <Link to={backTo} className="kit-focus rounded-lg p-1.5 text-muted hover:bg-hover" aria-label={t("inventory.counts.sheet.back")}>
            <ArrowLeft size={20} className="rtl:rotate-180" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="text-lg font-bold">
              <span dir="ltr">CNT-{document.number}</span>
              {document.isBlind && <span className="ms-2 rounded-full bg-raised px-2 py-0.5 text-xs font-bold text-muted">{t("inventory.counts.blind")}</span>}
            </div>
            <div className="text-xs text-muted">
              {t("inventory.counts.sheet.progress", { counted: document.countedCount, total: document.lineCount })}
            </div>
          </div>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-success transition-all" style={{ width: `${progress}%` }} />
        </div>
        {document.status === "InProgress" && (
          <>
            <label className="flex items-center gap-2 rounded-lg border border-line-strong bg-canvas px-3">
              <ScanLine size={20} className="shrink-0 text-muted" />
              <input
                type="search"
                autoComplete="off"
                enterKeyHint="search"
                value={scan}
                onChange={(event) => setScan(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    submitScan();
                  }
                }}
                placeholder={t("inventory.counts.sheet.scanPlaceholder")}
                aria-label={t("inventory.counts.sheet.scanPlaceholder")}
                className="h-12 w-full bg-transparent text-base outline-none"
              />
            </label>
            <div className="flex gap-1" role="group" aria-label={t("inventory.counts.sheet.filter")}>
              {["todo", "done", "all"].map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold ${filter === id ? "bg-accent-soft text-accent" : "bg-raised text-muted"}`}
                >
                  {t(`inventory.counts.sheet.filters.${id}`)}
                </button>
              ))}
            </div>
          </>
        )}
      </header>

      {document.status !== "InProgress" ? (
        <div className="p-4">
          <EmptyState title={t(`inventory.counts.status.${document.status}`)} message={t("inventory.counts.sheet.notCounting")} />
        </div>
      ) : (
        <main className="space-y-2 p-4 pb-32">
          {lines.length === 0 ? (
            <EmptyState title={filter === "todo" ? t("inventory.counts.sheet.allCounted") : t("inventory.counts.noLines")} message="" />
          ) : (
            <ul className="space-y-2">
              {lines.map((line) => (
                <CountRow
                  key={`${line.inventoryItemId}-${line.countedQuantity ?? "x"}`}
                  line={line}
                  blindView={blindView}
                  onSave={save}
                  onNext={focusNext}
                  inputRef={(element) => (element ? inputs.current.set(line.inventoryItemId, element) : inputs.current.delete(line.inventoryItemId))}
                />
              ))}
            </ul>
          )}
        </main>
      )}

      {document.status === "InProgress" && (
        <footer className="fixed inset-x-0 bottom-0 flex gap-2 border-t border-line bg-surface p-3">
          <Button
            size="md"
            variant="link"
            disabled={document.uncountedCount === 0}
            loading={restZero.isPending}
            onClick={() =>
              window.confirm(t("inventory.counts.restZeroConfirm", { count: document.uncountedCount })) &&
              restZero.mutate(undefined, { onError: (error) => toast.error(apiError(error, t)) })
            }
          >
            {t("inventory.counts.restZero")}
          </Button>
          <Button
            size="md"
            variant="primary"
            icon={<CheckCheck size={16} />}
            disabled={document.countedCount === 0}
            loading={ready.isPending}
            onClick={() =>
              window.confirm(t("inventory.counts.sheet.readyConfirm", { count: document.uncountedCount })) &&
              ready.mutate(undefined, { onSuccess: () => toast.success(t("inventory.counts.readyToast")), onError: (error) => toast.error(apiError(error, t)) })
            }
          >
            {t("inventory.counts.ready")}
          </Button>
        </footer>
      )}
    </div>
  );
}
