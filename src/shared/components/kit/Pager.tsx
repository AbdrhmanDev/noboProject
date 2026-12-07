import "./kit.css";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { pageRange } from "./listUtils";

export type PagerProps = {
  /** 1-based page number. */
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
};

// "1-80 / 200" with previous / next. The page owns the page number; the buttons switch off at both ends.
export function Pager({ page, pageSize, total, onPageChange }: PagerProps) {
  const { t } = useI18n();
  const range = pageRange(page, pageSize, total);

  return (
    <div className="kit-frame flex items-center gap-1.5 text-sm text-muted" role="group" aria-label={t("kit.pager.label")}>
      <span className="kit-num whitespace-nowrap" data-testid="kit-pager-range">
        {total > 0 ? `${range.start}-${range.end} / ${total}` : "0"}
      </span>
      <div className="flex overflow-hidden rounded-md border border-line-strong">
        <button
          type="button"
          onClick={() => onPageChange(range.page - 1)}
          disabled={!range.hasPrevious}
          aria-label={t("kit.pager.previous")}
          className="kit-focus grid h-7 w-7 place-items-center text-muted transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft size={15} className="kit-flip" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(range.page + 1)}
          disabled={!range.hasNext}
          aria-label={t("kit.pager.next")}
          className="kit-focus grid h-7 w-7 place-items-center border-s border-line-strong text-muted transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight size={15} className="kit-flip" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
