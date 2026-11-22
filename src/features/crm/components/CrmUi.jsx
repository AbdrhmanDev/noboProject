import { ArrowDown, ArrowUp, Check, CircleAlert, Minus } from "lucide-react";
import AppLayout from "../../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/components/ui";
import { useI18n } from "../../../i18n/I18nContext";
import { PlatformAccessGate } from "../../platform/components/PlatformAccessGate";

// Building blocks shared by the CRM pages. Each status always pairs its colour with an icon and a
// label, so it never depends on colour alone. Touch screens are the main target: tappable things are
// at least 48px tall (min-h-12).
const BADGE_TONES = {
  success: { circle: "bg-success", Icon: Check },
  warning: { circle: "bg-warning", Icon: ArrowDown },
  alert: { circle: "bg-warning", Icon: CircleAlert },
  up: { circle: "bg-warning", Icon: ArrowUp },
  danger: { circle: "bg-danger", Icon: CircleAlert },
  muted: { circle: "bg-subtle", Icon: Minus },
};

export function CrmBadge({ tone, label }) {
  const { circle, Icon } = BADGE_TONES[tone];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-ink">
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-surface ${circle}`}>
        <Icon size={12} strokeWidth={3} />
      </span>
      {label}
    </span>
  );
}

// Page frame. `sample` marks a page whose backend does not exist yet: the badge and the notice stay
// visible so nobody on the team mistakes its contents for real data.
export function CrmPage({ activePath, title, sample = false, requiredPermission, actions, children }) {
  const { t } = useI18n();
  return (
    <AppLayout activePath={activePath}>
      <PlatformAccessGate requiredPermission={requiredPermission}>
        <main className="space-y-4">
          <header className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-black text-ink">{title}</h1>
            {sample && (
              <span className="rounded-full bg-warning-soft px-3 py-1 text-xs font-bold text-warning">
                {t("crm.sampleBadge")}
              </span>
            )}
            {actions && <div className="ms-auto flex flex-wrap items-center gap-2">{actions}</div>}
          </header>
          {sample && <p className="rounded-xl bg-warning-soft px-4 py-2.5 text-sm text-ink">{t("crm.sampleNotice")}</p>}
          {children}
        </main>
      </PlatformAccessGate>
    </AppLayout>
  );
}

export function CrmPanel({ className = "", children }) {
  return <section className={`rounded-2xl bg-surface shadow-[var(--shadow-surface)] ${className}`}>{children}</section>;
}

export function CrmKpis({ items }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((item) => (
        <CrmPanel key={item.label} className="p-4">
          <div className="text-sm font-semibold text-muted">{item.label}</div>
          <div className="mt-1 text-3xl font-black tabular-nums text-ink">{item.value}</div>
          <div className="mt-1 min-h-4 text-xs text-muted">{item.hint}</div>
        </CrmPanel>
      ))}
    </div>
  );
}

export function CrmChips({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={option.value === value}
          style={option.value === value ? { color: "var(--nobo-canvas)" } : undefined}
          className={`min-h-12 whitespace-nowrap rounded-xl px-4 text-sm font-semibold shadow-[var(--shadow-surface)] ${
            option.value === value ? "bg-accent" : "bg-surface text-ink"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function CrmButton({ primary = false, className = "", ...props }) {
  return (
    <button
      type="button"
      {...props}
      style={primary ? { color: "var(--nobo-canvas)" } : undefined}
      className={`min-h-12 whitespace-nowrap rounded-xl px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60 ${
        primary ? "bg-accent" : "bg-inset text-ink"
      } ${className}`}
    />
  );
}

// An action that needs the backend. It stays visible to show the intended flow, but cannot run.
export function CrmSampleButton(props) {
  const { t } = useI18n();
  return <CrmButton {...props} disabled title={t("crm.sampleNotice")} />;
}

export function CrmTable({ columns, children }) {
  return (
    <CrmPanel className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm text-ink">
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th key={column || index} className="whitespace-nowrap px-4 py-3 text-start text-xs font-bold text-muted">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </CrmPanel>
  );
}

export function CrmRow({ children }) {
  return <tr className="border-t border-line">{children}</tr>;
}

export function CrmCell({ className = "", children }) {
  return <td className={`h-14 px-4 py-2 ${className}`}>{children}</td>;
}

export function CrmNameCell({ name, detail }) {
  return (
    <CrmCell>
      <div className="font-extrabold">{name}</div>
      <div className="text-xs text-muted">{detail}</div>
    </CrmCell>
  );
}

export function CrmQueryState({ query, isEmpty, children }) {
  const { t } = useI18n();
  if (query.isLoading) return <LoadingState label={t("crm.loading")} />;
  if (query.isError) {
    return (
      <>
        <ErrorState title={t("crm.error.title")} message={t("crm.error.message")} />
        <CrmButton className="mt-3" onClick={() => query.refetch()}>
          {t("crm.retry")}
        </CrmButton>
      </>
    );
  }
  if (isEmpty) return <EmptyState title={t("crm.empty.title")} message={t("crm.empty.message")} />;
  return children;
}
