import { AlertTriangle, ImageUp, OctagonAlert, Plus, Trash2 } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { Button } from "../../../shared/components/kit";
import { DAY_BITS, formatPrice, toggleDay } from "../utils/displayRules";
import { COMBO_MAX, COMBO_MIN, comboInsteadOf, comboPriceNotInPos, priceWarning } from "../utils/slideDraft";

const field = "kit-frame min-h-9 w-full border border-line bg-surface px-2 text-sm text-ink";
const label = "flex flex-col gap-1 text-xs font-bold text-muted";

function Windows({ windows, onChange }) {
  const { t } = useI18n();
  const update = (index, patch) => onChange(windows.map((window, at) => (at === index ? { ...window, ...patch } : window)));
  return (
    <div className="flex flex-col gap-2" data-testid="slide-windows">
      <div className="text-xs font-bold text-muted">{t("displays.slide.schedule")}</div>
      {windows.length === 0 && <div className="text-xs text-subtle">{t("displays.slide.alwaysOn")}</div>}
      {windows.map((window, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2 text-xs">
          {DAY_BITS.map((day) => (
            <label key={day} className="flex items-center gap-1">
              <input type="checkbox" checked={(window.days & (1 << day)) !== 0} onChange={() => update(index, { days: toggleDay(window.days, day) })} />
              {t(`displays.day.${day}`)}
            </label>
          ))}
          <input type="time" className={`${field} w-28`} value={window.start} onChange={(event) => update(index, { start: event.target.value })} aria-label={t("displays.slide.from")} />
          <span>→</span>
          <input type="time" className={`${field} w-28`} value={window.end} onChange={(event) => update(index, { end: event.target.value })} aria-label={t("displays.slide.to")} />
          <Button variant="link" size="sm" icon={<Trash2 size={14} />} onClick={() => onChange(windows.filter((_, at) => at !== index))}>
            {t("displays.slide.removeWindow")}
          </Button>
        </div>
      ))}
      <div>
        <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => onChange([...windows, { days: 127, start: "12:00", end: "15:00" }])}>
          {t("displays.slide.addWindow")}
        </Button>
      </div>
      {windows.some((window) => window.end <= window.start) && <div className="text-xs text-subtle">{t("displays.slide.pastMidnight")}</div>}
    </div>
  );
}

// A combo's 2-4 products: their images make the slide, their POS prices make the "instead of" total.
function ComboItems({ draft, set, products, currencyCode }) {
  const { t } = useI18n();
  const ids = draft.componentVariantIds ?? [];
  const update = (index, value) => set({ componentVariantIds: ids.map((id, at) => (at === index ? value : id)) });
  return (
    <div className="flex flex-col gap-2" data-testid="combo-items">
      <div className="text-xs font-bold text-muted">{t("displays.combo.items", { min: COMBO_MIN, max: COMBO_MAX })}</div>
      {ids.map((id, index) => (
        <div key={index} className="flex items-center gap-2">
          <select className={field} value={id} aria-label={t("displays.combo.item", { n: index + 1 })} onChange={(event) => update(index, event.target.value)}>
            <option value="">{t("displays.slide.noProduct")}</option>
            {products.filter((item) => !item.byWeight).map((item) => (
              <option key={item.productVariantId} value={item.productVariantId}>
                {item.name} — {formatPrice(item.posPrice, currencyCode)}
              </option>
            ))}
          </select>
          {ids.length > COMBO_MIN && (
            <Button variant="link" size="sm" icon={<Trash2 size={14} />} aria-label={t("displays.combo.removeItem")} onClick={() => set({ componentVariantIds: ids.filter((_, at) => at !== index) })} />
          )}
        </div>
      ))}
      {ids.length < COMBO_MAX && (
        <div>
          <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => set({ componentVariantIds: [...ids, ""] })}>
            {t("displays.combo.addItem")}
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * One slide's form. When the slide's own price differs from what the POS charges for the linked product, a warning says the cashier
 * will charge the POS price and suggests making the offer a real catalog product.
 */
export function SlideEditor({ draft, onChange, products, currencyCode, customImagesAvailable, onUpload, onDeleteImage, busy }) {
  const { t } = useI18n();
  const set = (patch) => onChange({ ...draft, ...patch });
  const product = products.find((item) => item.productVariantId === draft.productVariantId) ?? null;
  const posPrice = priceWarning(draft, product);
  const isBest = draft.type === "BestSellers";
  const isCombo = draft.type === "Combo";
  const comboUnpriced = comboPriceNotInPos(draft);
  const insteadOf = comboInsteadOf(draft, products);
  const usesPriceText = !isBest && draft.type !== "Spotlight" && String(draft.priceText ?? "").trim() !== "";

  return (
    <div className="flex flex-col gap-3" data-testid="slide-editor">
      {!isBest && (
        <label className={label}>
          {t(draft.type === "Spotlight" ? "displays.slide.productRequired" : isCombo ? "displays.combo.product" : "displays.slide.productOptional")}
          <select className={field} value={draft.productVariantId ?? ""} onChange={(event) => set({ productVariantId: event.target.value || null })}>
            <option value="">{t("displays.slide.noProduct")}</option>
            {products.map((item) => (
              <option key={item.productVariantId} value={item.productVariantId}>
                {item.name} — {formatPrice(item.posPrice, currencyCode)}
              </option>
            ))}
          </select>
        </label>
      )}
      {product?.byWeight && draft.type === "Spotlight" && <div className="text-xs text-subtle">{t("displays.slide.byWeight")}</div>}
      {isCombo && <ComboItems draft={draft} set={set} products={products} currencyCode={currencyCode} />}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          {t("displays.slide.titleAr")}
          <input className={field} value={draft.titleAr} maxLength={80} onChange={(event) => set({ titleAr: event.target.value })} placeholder={product?.name ?? ""} />
        </label>
        <label className={label}>
          {t("displays.slide.titleAlt")}
          <input className={field} dir="ltr" value={draft.titleAlt} maxLength={80} onChange={(event) => set({ titleAlt: event.target.value })} />
        </label>
        {!isBest && (
          <>
            <label className={label}>
              {t("displays.slide.subtitleAr")}
              <input className={field} value={draft.subtitleAr} maxLength={140} onChange={(event) => set({ subtitleAr: event.target.value })} />
            </label>
            <label className={label}>
              {t("displays.slide.subtitleAlt")}
              <input className={field} dir="ltr" value={draft.subtitleAlt} maxLength={140} onChange={(event) => set({ subtitleAlt: event.target.value })} />
            </label>
            <label className={label}>
              {t("displays.slide.price")}
              <input
                className={field}
                dir="ltr"
                inputMode="decimal"
                value={draft.priceOverride}
                onChange={(event) => set({ priceOverride: event.target.value.replace(/[^0-9.]/g, "") })}
                placeholder={product ? formatPrice(product.posPrice, null) : ""}
                aria-describedby={posPrice !== null ? `price-warning-${draft.key}` : undefined}
              />
            </label>
            {draft.type !== "Spotlight" && (
              <label className={label}>
                {t("displays.slide.priceText")}
                <input className={field} value={draft.priceText ?? ""} maxLength={40} onChange={(event) => set({ priceText: event.target.value })} placeholder={t("displays.slide.priceTextHint")} />
              </label>
            )}
          </>
        )}
        <label className={label}>
          {t("displays.slide.duration")}
          <input className={field} type="number" min={5} max={60} value={draft.durationSeconds} onChange={(event) => set({ durationSeconds: event.target.value })} />
        </label>
      </div>

      {comboUnpriced && (
        <div role="alert" data-testid="combo-price-warning" className="kit-frame flex items-start gap-2 border-2 border-danger bg-danger-soft px-3 py-2 text-sm font-bold text-danger">
          <OctagonAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{t("displays.combo.priceWarning")}</span>
        </div>
      )}
      {insteadOf !== null && (
        <div className="text-xs text-muted" data-testid="combo-instead-of">{t("displays.combo.insteadOf", { amount: formatPrice(insteadOf, currencyCode) })}</div>
      )}
      {usesPriceText && !comboUnpriced && (
        <div role="note" data-testid="price-text-notice" className="kit-frame flex items-start gap-2 border border-warning bg-warning-soft px-3 py-2 text-sm text-ink">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
          <span>{t("displays.slide.priceTextNotice", { pos: product ? formatPrice(product.posPrice, currencyCode) : t("displays.slide.posPrice") })}</span>
        </div>
      )}

      {posPrice !== null && (
        <div id={`price-warning-${draft.key}`} role="alert" data-testid="price-warning" className="kit-frame flex items-start gap-2 border border-warning bg-warning-soft px-3 py-2 text-sm text-ink">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
          <span>
            {t("displays.slide.priceWarning", { pos: formatPrice(posPrice, currencyCode), shown: formatPrice(draft.priceOverride, currencyCode) })}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 text-sm">
        {draft.type !== "Promo" && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={draft.showCounter} onChange={(event) => set({ showCounter: event.target.checked })} />
            {t("displays.slide.showCounter")}
          </label>
        )}
        {!isBest && !isCombo && (
          <label className="flex items-center gap-2">
            {t("displays.slide.image")}
            <select className={`${field} w-auto`} value={draft.imageSource} onChange={(event) => set({ imageSource: event.target.value })}>
              <option value="None">{t("displays.image.None")}</option>
              <option value="Product">{t("displays.image.Product")}</option>
              {customImagesAvailable && draft.hasCustomImage && <option value="Custom">{t("displays.image.Custom")}</option>}
            </select>
          </label>
        )}
        {!isBest && !isCombo && customImagesAvailable && (
          draft.slideId ? (
            <span className="flex items-center gap-2">
              <label className="kit-frame inline-flex cursor-pointer items-center gap-1 border border-line px-2 py-1 text-xs font-bold">
                <ImageUp size={14} aria-hidden="true" />
                {t("displays.slide.upload")}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(event) => event.target.files?.[0] && onUpload(event.target.files[0])} />
              </label>
              {draft.hasCustomImage && (
                <Button variant="link" size="sm" onClick={onDeleteImage} disabled={busy}>
                  {t("displays.slide.removeImage")}
                </Button>
              )}
            </span>
          ) : (
            <span className="text-xs text-subtle">{t("displays.slide.saveFirst")}</span>
          )
        )}
      </div>

      <Windows windows={draft.windows} onChange={(windows) => set({ windows })} />
    </div>
  );
}
