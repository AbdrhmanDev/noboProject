import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../../../../i18n/I18nContext";

// Page arrows for the product grid (it no longer scrolls). Arabic reading order: the right arrow
// goes back a page, the left (blue) arrow goes forward. Always shown; an arrow is disabled when
// there is no page that way (both disabled when everything fits on one page).
export function CatalogPager({ page, pageCount, onChange }) {
  const { t } = useI18n();

  const button = ({ label, Icon, target, primary }) => {
    const isDisabled = target < 0 || target >= pageCount;
    return (
      <button
        type="button"
        onClick={() => onChange(target)}
        disabled={isDisabled}
        aria-label={label}
        title={label}
        // Inline colour: GlobalStyle's light-theme `button` rule would make the icon dark on blue.
        style={primary && !isDisabled ? { color: "#fff" } : undefined}
        className={`pos-control grid w-11 shrink-0 sm:w-14 place-items-center border transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
          primary && !isDisabled
            ? "border-pos-primary-strong bg-pos-primary-strong shadow-sm"
            : "border-pos-border bg-pos-card text-pos-text"
        }`}
      >
        <Icon size={24} strokeWidth={2.6} />
      </button>
    );
  };

  return (
    <nav aria-label={t("pos.catalog.pages")} dir="rtl" className="flex items-center gap-1.5 sm:gap-2.5">
      {button({ label: t("pos.catalog.prevPage"), Icon: ChevronRight, target: page - 1 })}
      <div className="grid min-w-[48px] justify-items-center gap-1 sm:min-w-[84px]">
        <bdi className="pos-num text-base font-extrabold text-pos-text">
          {page + 1} <span className="font-semibold text-pos-muted">/ {pageCount}</span>
        </bdi>
        {pageCount <= 8 && (
          <span className="hidden gap-1 sm:flex" aria-hidden="true">
            {Array.from({ length: pageCount }, (_, index) => (
              <span
                key={index}
                className={`h-1.5 rounded-full transition-all ${index === page ? "w-[18px] bg-pos-primary-strong" : "w-1.5 bg-pos-border"}`}
              />
            ))}
          </span>
        )}
      </div>
      {button({ label: t("pos.catalog.nextPage"), Icon: ChevronLeft, target: page + 1, primary: true })}
    </nav>
  );
}
