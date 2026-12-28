import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { businessDate } from "../../../shared/utils/businessDay";
import { ItemLinks } from "../../inventory/components/ItemLinks";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { useHasPermission } from "../../companies/hooks/useCompanies";
import { useInventorySettings } from "../../inventory/api/inventoryPhase0Api";
import { BlockState, Button, ChartCard, FieldInput, FillBody, KpiTile, chartColors, formatNumber } from "../../../shared/components/kit";
import { useAvt, useAvtMutations } from "../api/inventoryAnalyticsApi";
import { CHECK_STEPS, avtCsvColumns, parsePercent } from "../utils/avt";
import { CsvButton } from "../../../shared/components/CsvButton";

const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink";
const money = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const pct = (value) => (value === null || value === undefined ? "—" : `${formatNumber(Number(value), 1)}%`);
const qty = (value) => formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3);
const day = (iso) => (iso ? iso.slice(0, 10) : "");

// A tolerance cell: the item's / category's own value, or empty = inherited (shown as the placeholder). Saved on blur or Enter. Keyed
// on its value by the caller, so a saved value starts it afresh.
function ToleranceInput({ value, inherited, label, onSave, disabled }) {
  const { t } = useI18n();
  const [text, setText] = useState(value == null ? "" : String(value));
  const save = () => {
    const parsed = parsePercent(text);
    if (parsed === undefined) {
      toast.error(t("inventoryAnalytics.avt.error.tolerance"));
      setText(value == null ? "" : String(value));
      return;
    }
    if (parsed !== (value ?? null)) onSave(parsed);
  };
  return (
    <FieldInput
      className="h-7 w-16 text-end"
      inputMode="decimal"
      value={text}
      placeholder={inherited == null ? "" : `${formatNumber(Number(inherited), 2)}`}
      aria-label={label}
      disabled={disabled}
      title={t("inventoryAnalytics.avt.toleranceHint")}
      onChange={(event) => setText(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
    />
  );
}

function LeaksChart({ lines }) {
  const { t } = useI18n();
  const rows = lines.map((line) => ({ name: line.name, value: Number(line.afterToleranceValue), quantity: line.afterToleranceQuantity, unit: line.unitSymbol }));
  const axis = { stroke: chartColors.axis, tick: { fontSize: 10, fill: chartColors.axis }, axisLine: false, tickLine: false };
  return (
    <div className="h-full w-full" dir="ltr" data-testid="avt-leaks">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tickFormatter={(value) => formatNumber(value, 0)} {...axis} />
          <YAxis type="category" dataKey="name" width={96} {...axis} />
          <Tooltip
            cursor={{ fill: chartColors.grid, opacity: 0.4 }}
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <div className="kit-frame kit-raised border border-line px-2 py-1 text-xs shadow-lg" dir="auto">
                  <div className="font-bold text-ink">{payload[0].payload.name}</div>
                  <div className="text-muted">{t("inventoryAnalytics.avt.col.afterValue")}: <span className="kit-num text-ink" dir="ltr">{money(payload[0].payload.value)}</span></div>
                  <div className="text-muted">{t("inventoryAnalytics.avt.col.afterQuantity")}: <span className="kit-num text-ink" dir="ltr">{qty(payload[0].payload.quantity)} {payload[0].payload.unit}</span></div>
                </div>
              ) : null
            }
          />
          <Bar dataKey="value" fill={chartColors.negative} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChecksCard({ checks }) {
  const { t } = useI18n();
  return (
    <ChartCard title={t("inventoryAnalytics.avt.checks.title")} height="fill">
      <ol className="space-y-3 text-sm" data-testid="avt-checks">
        {CHECK_STEPS.map((step, index) => (
          <li key={step}>
            <div className="mb-1 font-bold text-ink">{index + 1}. {t(`inventoryAnalytics.avt.step.${step}`)}</div>
            <ul className="space-y-1">
              {checks.filter((check) => check.step === step).map((check) => (
                <li key={check.key} className="flex gap-2" data-check={check.key}>
                  {check.count > 0
                    ? <AlertTriangle size={14} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                    : <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />}
                  <div className="min-w-0">
                    <div className="text-ink">
                      {t(`inventoryAnalytics.avt.check.${check.key}`, { count: check.count })}
                      {check.value != null && check.count > 0 && <span className="kit-num text-muted" dir="ltr"> · {money(check.value)}</span>}
                    </div>
                    {check.examples.length > 0 && <div className="truncate text-xs text-muted" dir="auto">{check.examples.join("، ")}</div>}
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </ChartCard>
  );
}

function SettingsCard({ companyId, settings, mutations }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(null);
  const current = draft ?? {
    tolerance: String(settings?.defaultVarianceTolerancePercent ?? 2),
    target: String(settings?.targetFoodCostPercent ?? 35),
    alert: String(settings?.priceAlertPercent ?? 10),
  };
  const field = (key, label) => (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      <FieldInput className="h-8 w-24 text-end" inputMode="decimal" value={current[key]} aria-label={label}
        onChange={(event) => setDraft({ ...current, [key]: event.target.value })} />
    </label>
  );
  const save = () => {
    const body = { defaultVarianceTolerancePercent: parsePercent(current.tolerance), targetFoodCostPercent: parsePercent(current.target), priceAlertPercent: parsePercent(current.alert) };
    if (Object.values(body).some((value) => value === undefined || value === null)) return toast.error(t("inventoryAnalytics.avt.error.settings"));
    mutations.settings.mutate(body, {
      onSuccess: () => { setDraft(null); toast.success(t("inventoryAnalytics.avt.settings.saved")); },
      onError: () => toast.error(t("inventoryAnalytics.avt.error.settings")),
    });
  };
  if (!companyId) return null;
  return (
    <section className="kit-frame kit-surface border border-line px-3 py-2" data-testid="avt-settings">
      <h2 className="mb-2 text-sm font-bold text-ink">{t("inventoryAnalytics.avt.settings.title")}</h2>
      <div className="flex flex-wrap items-end gap-3">
        {field("tolerance", t("inventoryAnalytics.avt.settings.tolerance"))}
        {field("target", t("inventoryAnalytics.avt.settings.target"))}
        {field("alert", t("inventoryAnalytics.avt.settings.priceAlert"))}
        <Button size="sm" onClick={save} disabled={mutations.settings.isPending}>{t("inventoryAnalytics.avt.settings.save")}</Button>
      </div>
    </section>
  );
}

/**
 * Inventory Phase 4.1 -- actual vs theoretical food cost between two posted counts. The gap three ways, by category, the top leaks after
 * tolerance, the guided check in the order to look (recipe and price data -> counts -> physical loss), and every item with its tolerance.
 * With Inventory.Configure: tolerances (item, category) and the analytics settings are edited here.
 */
export function AvtView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [countId, setCountId] = useState(null);
  const [flaggedOnly, setFlaggedOnly] = useState(true);
  const canConfigure = useHasPermission(currentCompanyId, "Inventory.Configure").hasPermission;
  const settings = useInventorySettings(currentCompanyId, canConfigure).data;
  const mutations = useAvtMutations(currentCompanyId);
  const query = useAvt(currentCompanyId, currentBranchId, countId);
  const data = query.data;
  const status = query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const overTarget = data?.actualPercent != null && Number(data.actualPercent) > Number(data.targetFoodCostPercent);
  const lines = (data?.lines ?? []).filter((line) => !flaggedOnly || line.isFlagged);
  // Item ب: an item's movements between the previous count and this one (company days) at the counted location.
  const countPeriod = data?.fromUtc ? { from: businessDate(new Date(data.fromUtc)), to: businessDate(new Date(data.toUtc)) } : undefined;
  const countLocation = data?.counts?.find((count) => count.countId === data.countId)?.inventoryLocationId;
  const companyTolerance = settings?.defaultVarianceTolerancePercent ?? 2;
  const fail = () => toast.error(t("inventoryAnalytics.avt.error.tolerance"));
  const numeric = "py-1 text-end kit-num";

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {data?.counts?.length > 0 && (
          <select className={SELECT} value={countId ?? data.countId ?? ""} aria-label={t("inventoryAnalytics.avt.count")} onChange={(event) => setCountId(event.target.value)}>
            {data.counts.map((count) => (
              <option key={count.countId} value={count.countId}>{t("inventoryAnalytics.avt.countOption", { number: count.number, date: day(count.postedAtUtc) })}</option>
            ))}
          </select>
        )}
        {data?.fromUtc && <span className="text-xs text-muted" dir="auto">{t("inventoryAnalytics.avt.window", { from: day(data.fromUtc), to: day(data.toUtc) })}</span>}
      </div>

      {overTarget && (
        <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink" data-testid="avt-over-target">
          <AlertTriangle size={15} className="text-danger" aria-hidden="true" />
          {t("inventoryAnalytics.avt.overTarget", { actual: pct(data.actualPercent), target: pct(data.targetFoodCostPercent) })}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <KpiTile label={t("inventoryAnalytics.avt.kpi.theoretical")} value={pct(data?.theoreticalPercent)} status={status} />
        <KpiTile label={t("inventoryAnalytics.avt.kpi.actual")} value={pct(data?.actualPercent)} status={status} />
        <KpiTile label={t("inventoryAnalytics.avt.kpi.points")} value={data?.gapPoints == null ? "—" : `${formatNumber(Number(data.gapPoints), 2)}`} status={status} />
        <KpiTile label={t("inventoryAnalytics.avt.kpi.gap")} value={money(data?.gapValue)} title={pct(data?.gapPercentOfTheoretical)} status={status} />
        <KpiTile label={t("inventoryAnalytics.avt.kpi.after")} value={money(data?.afterToleranceValue)} status={status} />
        <KpiTile label={t("inventoryAnalytics.avt.kpi.target")} value={pct(data?.targetFoodCostPercent)} status={status} />
      </div>

      <FillBody>
        <BlockState status={status} errorMessage={query.error?.message} rows={6}>
          {data && !data.countId ? (
            <div className="rounded-md border border-line bg-surface px-4 py-6 text-center text-sm text-muted" data-testid="avt-no-count">
              <b className="block text-ink">{t("inventoryAnalytics.avt.empty.noCount.title")}</b>
              {t("inventoryAnalytics.avt.empty.noCount.message")}
            </div>
          ) : data && data.lines.length === 0 ? (
            <div className="rounded-md border border-line bg-surface px-4 py-6 text-center text-sm text-muted" data-testid="avt-no-lines">
              <b className="block text-ink">{t("inventoryAnalytics.avt.empty.noLines.title")}</b>
              {t("inventoryAnalytics.avt.empty.noLines.message")}
            </div>
          ) : data ? (
            <div className="grid gap-3 lg:grid-cols-3">
              <div className="lg:col-span-2" style={{ height: 320 }}>
                <ChartCard title={t("inventoryAnalytics.avt.leaks.title")} height="fill" status={data.topLeaks.length ? "ready" : "empty"}
                  emptyMessage={t("inventoryAnalytics.avt.leaks.none")}>
                  <LeaksChart lines={data.topLeaks} />
                </ChartCard>
              </div>
              <div style={{ minHeight: 320 }}><ChecksCard checks={data.checks} /></div>

              <section className="kit-frame kit-surface border border-line px-3 py-2 lg:col-span-3">
                <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.avt.categories.title")}</h2>
                <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.avt.categories.title")}>
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.avt.col.category")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.theoretical")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.actual")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.gap")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.afterValue")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.theoreticalPercent")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.actualPercent")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.tolerance")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.categories.map((category) => (
                      <tr key={category.categoryId ?? "none"} className="border-b border-line last:border-b-0" data-category={category.categoryName ?? ""}>
                        <td className="py-1 text-ink">{category.categoryName ?? t("inventoryAnalytics.menu.noCategory")}</td>
                        <td className={numeric} dir="ltr">{money(category.theoreticalValue)}</td>
                        <td className={numeric} dir="ltr">{money(category.actualValue)}</td>
                        <td className={numeric} dir="ltr">{money(category.gapValue)}</td>
                        <td className={`${numeric} ${Number(category.afterToleranceValue) > 0 ? "text-danger" : ""}`} dir="ltr">{money(category.afterToleranceValue)}</td>
                        <td className={numeric} dir="ltr">{pct(category.theoreticalPercent)}</td>
                        <td className={numeric} dir="ltr">{pct(category.actualPercent)}</td>
                        <td className="py-1 text-end">
                          {canConfigure && category.categoryId ? (
                            <ToleranceInput key={`${category.categoryId}:${category.categoryTolerancePercent}`} value={category.categoryTolerancePercent} inherited={companyTolerance}
                              label={`${t("inventoryAnalytics.avt.col.tolerance")} ${category.categoryName}`} disabled={mutations.categoryTolerance.isPending}
                              onSave={(percent) => mutations.categoryTolerance.mutate({ categoryId: category.categoryId, percent }, { onError: fail })} />
                          ) : (
                            <span className="kit-num" dir="ltr">{category.categoryTolerancePercent == null ? "—" : pct(category.categoryTolerancePercent)}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="kit-frame kit-surface border border-line px-3 py-2 lg:col-span-3">
                <header className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-ink">{t("inventoryAnalytics.avt.items.title")}</h2>
                  <span className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                      <input type="checkbox" checked={flaggedOnly} onChange={(event) => setFlaggedOnly(event.target.checked)} />
                      {t("inventoryAnalytics.avt.items.flaggedOnly")}
                    </label>
                    <CsvButton fileName={`avt-count-${data.countId ?? ""}`} columns={avtCsvColumns(t)} rows={lines} />
                  </span>
                </header>
                <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.avt.items.title")}>
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.avt.col.item")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.theoreticalQuantity")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.actualQuantity")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.gapQuantity")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.tolerance")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.afterQuantity")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.afterValue")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line) => (
                      <tr key={line.inventoryItemId} className="border-b border-line last:border-b-0" data-item={line.code}>
                        <td className="py-1 text-ink"><ItemLinks itemId={line.inventoryItemId} locationId={countLocation} period={countPeriod}>{line.name}</ItemLinks> <span className="text-xs text-muted">{line.categoryName ?? ""}</span></td>
                        <td className={numeric} dir="ltr">{qty(line.theoreticalQuantity)} {line.unitSymbol}</td>
                        <td className={numeric} dir="ltr">{qty(line.actualQuantity)}</td>
                        <td className={numeric} dir="ltr">{qty(line.gapQuantity)}</td>
                        <td className="py-1 text-end">
                          {canConfigure ? (
                            <ToleranceInput key={`${line.inventoryItemId}:${line.toleranceSource}:${line.tolerancePercent}`}
                              value={line.toleranceSource === "Item" ? line.tolerancePercent : null}
                              inherited={line.toleranceSource === "Item" ? null : line.tolerancePercent}
                              label={`${t("inventoryAnalytics.avt.col.tolerance")} ${line.name}`} disabled={mutations.itemTolerance.isPending}
                              onSave={(percent) => mutations.itemTolerance.mutate({ itemId: line.inventoryItemId, percent }, { onError: fail })} />
                          ) : (
                            <span className="kit-num" dir="ltr" title={t(`inventoryAnalytics.avt.source.${line.toleranceSource}`)}>{pct(line.tolerancePercent)}</span>
                          )}
                        </td>
                        <td className={numeric} dir="ltr">{qty(line.afterToleranceQuantity)}</td>
                        <td className={`${numeric} ${Number(line.afterToleranceValue) > 0 ? "text-danger" : ""}`} dir="ltr">{money(line.afterToleranceValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {lines.length === 0 && <p className="py-3 text-center text-sm text-muted">{t("inventoryAnalytics.avt.items.noneFlagged")}</p>}
              </section>

              {canConfigure && (
                <div className="lg:col-span-3"><SettingsCard companyId={currentCompanyId} settings={settings} mutations={mutations} /></div>
              )}
            </div>
          ) : null}
        </BlockState>
      </FillBody>
    </>
  );
}
