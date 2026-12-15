import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Copy, Link2, Monitor, Plus, Save, Trash2, Unlink } from "lucide-react";
import AppLayout from "../../../components/AppLayout";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { BlockState, Button, ControlPanel, StatusBadge } from "../../../shared/components/kit";
import { ROUTES } from "../../../utils/routes";
import { displaysAdminApi } from "../api/displaysApi";
import { DisplayPlayer } from "../components/DisplayStage";
import { ImageLoaderProvider } from "../components/displayContext";
import { SlideEditor } from "../components/SlideEditor";
import { fromAdmin, move, newDraft, toInput } from "../utils/slideDraft";

const field = "kit-frame min-h-9 w-full border border-line bg-surface px-2 text-sm text-ink";
const PREVIEW_MS = 60_000;
const errorText = (error, t) => error?.response?.data?.errors?.[0]?.message || error?.message || t("displays.error.generic");

function useDisplayQueries(companyId, branchId, displayId) {
  const keys = {
    list: ["displays", companyId, branchId],
    slides: ["displays", companyId, branchId, displayId, "slides"],
    preview: ["displays", companyId, branchId, displayId, "preview"],
    products: ["displays", companyId, branchId, "products"],
  };
  const enabled = Boolean(companyId && branchId);
  return {
    keys,
    list: useQuery({ queryKey: keys.list, queryFn: () => displaysAdminApi.list(companyId, branchId), enabled, refetchInterval: PREVIEW_MS }),
    products: useQuery({ queryKey: keys.products, queryFn: () => displaysAdminApi.products(companyId, branchId), enabled, staleTime: 60_000 }),
    slides: useQuery({ queryKey: keys.slides, queryFn: () => displaysAdminApi.slides(companyId, branchId, displayId), enabled: enabled && Boolean(displayId) }),
    preview: useQuery({
      queryKey: keys.preview,
      queryFn: () => displaysAdminApi.preview(companyId, branchId, displayId),
      enabled: enabled && Boolean(displayId),
      refetchInterval: PREVIEW_MS,
    }),
  };
}

function SettingsPanel({ display, onSave, onPair, onRevoke, busy }) {
  const { t } = useI18n();
  // Remounted (key) whenever the saved display changes, so the form starts from it.
  const [form, setForm] = useState(display);
  const [code, setCode] = useState("");
  return (
    <section className="kit-frame kit-surface flex flex-col gap-3 border border-line p-3" aria-label={t("displays.settings")}>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-bold text-muted sm:col-span-2">
          {t("displays.name")}
          <input className={field} value={form.name} maxLength={100} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-muted">
          {t("displays.orientation")}
          <select className={field} value={form.orientation} onChange={(event) => setForm({ ...form, orientation: event.target.value })}>
            <option value="Landscape">{t("displays.orientation.Landscape")}</option>
            <option value="Portrait">{t("displays.orientation.Portrait")}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-muted">
          {t("displays.counterMinimum")}
          <input className={field} type="number" min={1} value={form.counterMinimum} onChange={(event) => setForm({ ...form, counterMinimum: Number(event.target.value) })} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold text-muted">
          {t("displays.secondLanguage")}
          <select className={field} value={form.secondLanguage ?? ""} onChange={(event) => setForm({ ...form, secondLanguage: event.target.value || null })}>
            <option value="">{t("displays.secondLanguage.none")}</option>
            <option value="en">English</option>
          </select>
        </label>
        <div className="flex items-end">
          <Button variant="secondary" size="sm" icon={<Save size={14} />} loading={busy} onClick={() => onSave(form)}>
            {t("displays.saveSettings")}
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
        <label className="flex flex-col gap-1 text-xs font-bold text-muted">
          {t("displays.pairCode")}
          <input className={`${field} w-40 uppercase tracking-widest`} dir="ltr" value={code} maxLength={8} onChange={(event) => setCode(event.target.value)} placeholder="ABC123" />
        </label>
        <Button size="sm" icon={<Link2 size={14} />} disabled={code.trim().length < 6} loading={busy} onClick={() => onPair(code).then(() => setCode(""))}>
          {t("displays.pair")}
        </Button>
        {display.status === "Active" && (
          <Button variant="danger" size="sm" icon={<Unlink size={14} />} loading={busy} onClick={onRevoke}>
            {t("displays.revoke")}
          </Button>
        )}
        <span className="text-xs text-subtle">{t("displays.pairHint", { url: `${window.location.origin}${window.location.pathname}#/display` })}</span>
      </div>
    </section>
  );
}

function SlidesPanel({ companyId, branchId, display, displays, queries, onChanged }) {
  const { t } = useI18n();
  const data = queries.slides.data;
  const products = queries.products.data?.products ?? [];
  // Remounted (key) for every saved version of the slides, so the draft list starts from what is saved.
  const [drafts, setDrafts] = useState(() => (data?.slides ?? []).map(fromAdmin));
  const [openKey, setOpenKey] = useState(null);
  const [copyFrom, setCopyFrom] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (work, success) => {
    setBusy(true);
    try {
      await work();
      if (success) toast.success(success);
      onChanged();
    } catch (error) {
      toast.error(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };
  const save = () => run(() => displaysAdminApi.replaceSlides(companyId, branchId, display.displayId, data.contentVersion, drafts.map(toInput)), t("displays.toast.saved"));
  const add = (type) => {
    const draft = newDraft(type);
    setDrafts((list) => [...list, draft]);
    setOpenKey(draft.key);
  };
  const update = (key, next) => setDrafts((list) => list.map((draft) => (draft.key === key ? next : draft)));
  const productName = (draft) => products.find((item) => item.productVariantId === draft.productVariantId)?.name;
  const status = queries.slides.isError ? "error" : !data ? "loading" : "ready";

  return (
    <section className="kit-frame kit-surface flex min-h-0 flex-col border border-line" aria-label={t("displays.slides")}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        <h2 className="text-sm font-bold text-ink">{t("displays.slides")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => add("Promo")}>{t("displays.type.Promo")}</Button>
          <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => add("Spotlight")}>{t("displays.type.Spotlight")}</Button>
          <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => add("BestSellers")}>{t("displays.type.BestSellers")}</Button>
          <Button size="sm" icon={<Save size={14} />} loading={busy} disabled={!data} onClick={save}>{t("displays.saveSlides")}</Button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <BlockState status={status} errorMessage={t("displays.error.generic")}>
          {drafts.length === 0 && <p className="py-4 text-center text-sm text-subtle">{t("displays.noSlides")}</p>}
          <ol className="flex flex-col gap-2">
            {drafts.map((draft, index) => (
              <li key={draft.key} className="kit-frame border border-line" data-slide-key={draft.key}>
                <div className="flex items-center gap-2 px-2 py-1.5 text-sm">
                  <input type="checkbox" checked={draft.enabled} aria-label={t("displays.slide.enabled")} onChange={(event) => update(draft.key, { ...draft, enabled: event.target.checked })} />
                  <button type="button" className="min-w-0 flex-1 truncate text-start font-bold text-ink" onClick={() => setOpenKey(openKey === draft.key ? null : draft.key)}>
                    {t(`displays.type.${draft.type}`)} · {draft.titleAr || productName(draft) || t("displays.slide.untitled")}
                  </button>
                  {data?.slides.find((slide) => slide.slideId === draft.slideId)?.warnings.map((warning) => (
                    <StatusBadge key={warning} tone="warning">{t(`displays.warning.${warning}`)}</StatusBadge>
                  ))}
                  <Button variant="link" size="sm" icon={<ArrowUp size={14} />} aria-label={t("displays.moveUp")} onClick={() => setDrafts((list) => move(list, index, -1))} />
                  <Button variant="link" size="sm" icon={<ArrowDown size={14} />} aria-label={t("displays.moveDown")} onClick={() => setDrafts((list) => move(list, index, 1))} />
                  <Button variant="link" size="sm" icon={<Trash2 size={14} />} aria-label={t("displays.deleteSlide")} onClick={() => setDrafts((list) => list.filter((item) => item.key !== draft.key))} />
                </div>
                {openKey === draft.key && (
                  <div className="border-t border-line p-3">
                    <SlideEditor
                      draft={draft}
                      onChange={(next) => update(draft.key, next)}
                      products={products}
                      currencyCode={queries.products.data?.currencyCode ?? data?.currencyCode}
                      customImagesAvailable={Boolean(data?.customImagesAvailable)}
                      busy={busy}
                      onUpload={(file) => run(() => displaysAdminApi.uploadImage(companyId, branchId, display.displayId, draft.slideId, file), t("displays.toast.imageSaved"))}
                      onDeleteImage={() => run(() => displaysAdminApi.deleteImage(companyId, branchId, display.displayId, draft.slideId))}
                    />
                  </div>
                )}
              </li>
            ))}
          </ol>
        </BlockState>
      </div>
      {displays.length > 1 && (
        <footer className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2 text-sm">
          <select className={`${field} w-auto`} value={copyFrom} onChange={(event) => setCopyFrom(event.target.value)} aria-label={t("displays.copyFrom")}>
            <option value="">{t("displays.copyFrom")}</option>
            {displays.filter((item) => item.displayId !== display.displayId).map((item) => (
              <option key={item.displayId} value={item.displayId}>{item.name}</option>
            ))}
          </select>
          <Button variant="secondary" size="sm" icon={<Copy size={14} />} disabled={!copyFrom} loading={busy}
            onClick={() => window.confirm(t("displays.copyConfirm")) && run(() => displaysAdminApi.copySlides(companyId, branchId, display.displayId, copyFrom), t("displays.toast.copied"))}>
            {t("displays.copy")}
          </Button>
        </footer>
      )}
    </section>
  );
}

// Sales > Promo displays: the branch's TV screens, pairing / revoking, the slides of the selected screen and a live preview that is
// the TV's own player fed by the same payload. Behind Displays.Manage + the sales.displays flag (route gate and every API call).
export default function DisplaysAdminPage({ onLogout }) {
  const { t } = useI18n();
  const { currentCompanyId: companyId } = useCompany();
  const { currentBranchId: branchId } = useBranch();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState(null);
  const listQuery = useDisplayQueries(companyId, branchId, null).list;
  const displays = useMemo(() => listQuery.data ?? [], [listQuery.data]);
  const display = displays.find((item) => item.displayId === selectedId) ?? displays[0] ?? null;
  const queries = useDisplayQueries(companyId, branchId, display?.displayId ?? null);
  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: ["displays", companyId, branchId] }), [queryClient, companyId, branchId]);
  const loadImage = useCallback((path) => displaysAdminApi.imageBlob(path), []);

  const action = useMutation({
    mutationFn: (work) => work(),
    onSuccess: () => refresh(),
    onError: (error) => toast.error(errorText(error, t)),
  });
  const create = () => {
    const name = window.prompt(t("displays.newName"));
    if (name?.trim()) action.mutate(async () => setSelectedId((await displaysAdminApi.create(companyId, branchId, name.trim())).displayId));
  };

  return (
    <AppLayout onLogout={onLogout} kit>
      <div className="flex flex-col gap-3">
        <ControlPanel
          breadcrumbs={[{ label: t("nav.sales"), href: `#${ROUTES.SALES}` }, { label: t("displays.title") }]}
          actions={<Button size="sm" icon={<Plus size={14} />} onClick={create} loading={action.isPending}>{t("displays.new")}</Button>}
        />
        <div className="grid gap-3 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="kit-frame kit-surface border border-line p-2" aria-label={t("displays.title")}>
            <BlockState status={listQuery.isError ? "error" : listQuery.data ? (displays.length ? "ready" : "empty") : "loading"} emptyMessage={t("displays.empty")} errorMessage={errorText(listQuery.error, t)}>
              <ul className="flex flex-col gap-1">
                {displays.map((item) => (
                  <li key={item.displayId}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.displayId)}
                      aria-current={item.displayId === display?.displayId}
                      className={`flex w-full items-center gap-2 rounded px-2 py-2 text-start text-sm ${item.displayId === display?.displayId ? "bg-hover font-bold" : "hover:bg-hover"}`}
                    >
                      <Monitor size={16} className="shrink-0 text-muted" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      <span className={`h-2 w-2 rounded-full ${item.online ? "bg-success" : "bg-line"}`} title={t(item.online ? "displays.online" : "displays.offline")} />
                      <StatusBadge tone={item.status === "Active" ? "success" : item.status === "Revoked" ? "danger" : "neutral"}>{t(`displays.status.${item.status}`)}</StatusBadge>
                    </button>
                  </li>
                ))}
              </ul>
            </BlockState>
          </aside>
          {display && (
            <div className="flex min-w-0 flex-col gap-3">
              <SettingsPanel
                key={`${display.displayId}:${display.contentVersion}:${display.status}`}
                display={display}
                busy={action.isPending}
                onSave={(form) => action.mutate(() => displaysAdminApi.update(companyId, branchId, display.displayId, {
                  name: form.name, orientation: form.orientation, counterMinimum: form.counterMinimum, secondLanguage: form.secondLanguage,
                }))}
                onPair={(code) => action.mutateAsync(() => displaysAdminApi.pair(companyId, branchId, display.displayId, code)).then(() => toast.success(t("displays.toast.paired")))}
                onRevoke={() => window.confirm(t("displays.revokeConfirm")) && action.mutate(() => displaysAdminApi.revoke(companyId, branchId, display.displayId))}
              />
              <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <SlidesPanel key={`${display.displayId}:${queries.slides.data?.contentVersion ?? "loading"}`} companyId={companyId} branchId={branchId} display={display} displays={displays} queries={queries} onChanged={refresh} />
                <section className="kit-frame kit-surface flex flex-col border border-line" aria-label={t("displays.preview")}>
                  <header className="border-b border-line px-3 py-2 text-sm font-bold text-ink">{t("displays.preview")}</header>
                  <div className="p-3">
                    <div className={display.orientation === "Portrait" ? "mx-auto aspect-[9/16] max-h-[560px]" : "aspect-video w-full"} data-testid="display-preview">
                      <BlockState status={queries.preview.isError ? "error" : queries.preview.data ? "ready" : "loading"} errorMessage={t("displays.error.generic")}>
                        <ImageLoaderProvider value={loadImage}>
                          <DisplayPlayer content={queries.preview.data?.content} counters={queries.preview.data?.counters} />
                        </ImageLoaderProvider>
                      </BlockState>
                    </div>
                    <p className="mt-2 text-xs text-subtle">{t("displays.previewHint")}</p>
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
