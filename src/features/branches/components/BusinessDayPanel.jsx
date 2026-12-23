import { useState } from "react";
import { Clock } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { useBranchBusinessDaySettings, useSaveBranchBusinessDaySettings } from "../hooks/useBranches";

// When the branch's business day starts (short daily order number, owner decision 2026-12-23): the order number restarts at 1 at this
// store-local time. Default 05:00, so a sale after midnight still counts on the evening's day. A change applies to the next order.
const toTime = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const toMinutes = (time) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time || "");
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
};

export function BusinessDayPanel({ companyId, branchId, canManage }) {
  const query = useBranchBusinessDaySettings(companyId, branchId);
  const [saved, setSaved] = useState(false);
  const settings = query.data;
  if (query.isLoading || !settings) return null;
  return <BusinessDayForm key={settings.startMinuteOfDay} companyId={companyId} branchId={branchId} canManage={canManage} settings={settings} saved={saved} onSaved={setSaved} />;
}

function BusinessDayForm({ companyId, branchId, canManage, settings, saved, onSaved }) {
  const { t } = useI18n();
  const save = useSaveBranchBusinessDaySettings(companyId, branchId);
  const [time, setTime] = useState(toTime(settings.startMinuteOfDay));
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    onSaved(false);
    const minutes = toMinutes(time);
    if (minutes === null) {
      setError(t("branches.businessDay.invalid"));
      return;
    }
    try {
      await save.mutateAsync(minutes);
      onSaved(true);
    } catch (saveError) {
      setError(saveError?.message || t("branches.businessDay.error"));
    }
  };

  const disabled = !canManage || save.isPending;
  return (
    <div className="space-y-2 rounded-xl border border-line bg-raised p-3">
      <div className="flex items-center gap-2 text-sm font-bold text-muted">
        <Clock size={15} /> {t("branches.businessDay.title")}
      </div>
      <label className="block text-xs text-subtle">
        {t("branches.businessDay.startsAt")}
        <input
          type="time"
          value={time}
          disabled={disabled}
          onChange={(event) => setTime(event.target.value)}
          className="pos-num mt-1 block h-9 w-32 rounded-lg border border-line bg-canvas px-2 text-sm text-ink outline-none"
          aria-label={t("branches.businessDay.startsAt")}
        />
      </label>
      <p className="text-xs text-subtle">{t("branches.businessDay.hint", { time: toTime(settings.defaultStartMinuteOfDay) })}</p>
      {canManage && (
        <button
          type="button"
          disabled={save.isPending}
          onClick={submit}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {save.isPending ? "..." : t("branches.businessDay.save")}
        </button>
      )}
      {saved && <div className="text-xs text-success">{t("branches.businessDay.saved")}</div>}
      {error && <div className="rounded-xl border border-danger bg-danger-soft p-2 text-xs text-danger">{error}</div>}
    </div>
  );
}
