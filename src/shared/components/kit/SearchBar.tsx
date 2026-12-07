import "./kit.css";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Filter, Layers, Search, Star, X, type LucideIcon } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";

export type FacetKind = "filter" | "groupBy" | "favorite";
export type Facet = { id: string; kind: FacetKind; label: string };
export type SearchOption = { id: string; label: string; active?: boolean };
export type SearchMenu = {
  /** One list, or several lists shown with a divider between them. */
  options: SearchOption[] | SearchOption[][];
  onToggle: (id: string) => void;
};

export type SearchBarProps = {
  value: string;
  onChange: (value: string) => void;
  /** Enter in the box. */
  onSubmit?: (value: string) => void;
  placeholder?: string;
  /** What is applied now, as removable chips inside the box. */
  facets?: Facet[];
  onRemoveFacet?: (id: string) => void;
  filters?: SearchMenu;
  groupBy?: SearchMenu;
  favorites?: SearchMenu;
};

const FACET_ICONS: Record<FacetKind, LucideIcon> = { filter: Filter, groupBy: Layers, favorite: Star };
// Filter chips are the accent, group-by chips are green, favourites yellow -- told apart by icon too.
const FACET_TONES: Record<FacetKind, string> = {
  filter: "bg-accent-soft text-accent",
  groupBy: "bg-success-soft text-success",
  favorite: "bg-warning-soft text-warning",
};

// Search box with the applied filters / grouping as chips, and one dropdown with up to three columns
// (Filters, Group by, Favorites). Presentational: the page owns the text, the chips and what is active.
export function SearchBar({ value, onChange, onSubmit, placeholder, facets = [], onRemoveFacet, filters, groupBy, favorites }: SearchBarProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const hasMenu = Boolean(filters || groupBy || favorites);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const onRootKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      setOpen(false);
      toggleRef.current?.focus();
    }
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") onSubmit?.(value);
    // Backspace in an empty box removes the last chip.
    if (event.key === "Backspace" && value === "" && facets.length > 0) onRemoveFacet?.(facets[facets.length - 1].id);
  };

  return (
    <div ref={rootRef} className="kit-frame relative min-w-0 flex-1" onKeyDown={onRootKeyDown}>
      <div className="flex min-h-9 items-stretch rounded-md border border-line-strong kit-surface focus-within:border-accent-line">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 px-2 py-1">
          <Search size={15} className="shrink-0 text-subtle" aria-hidden="true" />
          {facets.map((facet) => {
            const Icon = FACET_ICONS[facet.kind];
            return (
              <span
                key={facet.id}
                data-facet={facet.id}
                className={`flex max-w-full items-center gap-1 rounded py-0.5 pe-0.5 ps-1.5 text-xs font-bold ${FACET_TONES[facet.kind]}`}
              >
                <Icon size={12} className="shrink-0" aria-hidden="true" />
                <span className="truncate">{facet.label}</span>
                <button
                  type="button"
                  onClick={() => onRemoveFacet?.(facet.id)}
                  aria-label={t("kit.search.removeFacet", { label: facet.label })}
                  className="kit-focus grid h-4 w-4 shrink-0 place-items-center rounded hover:bg-hover"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            );
          })}
          <input
            type="search"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder={placeholder ?? t("kit.search.placeholder")}
            aria-label={placeholder ?? t("kit.search.placeholder")}
            className="min-w-[7rem] flex-1 bg-transparent py-0.5 text-sm text-ink outline-none placeholder:text-subtle"
          />
        </div>
        {hasMenu && (
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setOpen((current) => !current)}
            aria-expanded={open}
            aria-haspopup="true"
            aria-label={t("kit.search.options")}
            title={t("kit.search.options")}
            className={`kit-focus grid w-8 shrink-0 place-items-center rounded-e-md border-s border-line-strong transition ${
              open ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"
            }`}
          >
            <ChevronDown size={15} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        )}
      </div>

      {open && hasMenu && (
        <div className="absolute inset-x-0 top-full z-40 mt-1 flex flex-wrap gap-x-2 rounded-md border border-line kit-surface p-2 shadow-[var(--shadow-float)]">
          {filters && <MenuColumn icon={Filter} title={t("kit.search.filters")} menu={filters} tone="text-accent" />}
          {groupBy && <MenuColumn icon={Layers} title={t("kit.search.groupBy")} menu={groupBy} tone="text-success" />}
          {favorites && <MenuColumn icon={Star} title={t("kit.search.favorites")} menu={favorites} tone="text-warning" />}
        </div>
      )}
    </div>
  );
}

function MenuColumn({ icon: Icon, title, menu, tone }: { icon: LucideIcon; title: string; menu: SearchMenu; tone: string }) {
  const sections = (Array.isArray(menu.options[0]) ? menu.options : [menu.options]) as SearchOption[][];
  return (
    <div className="min-w-[11rem] flex-1" role="group" aria-label={title}>
      <div className="mb-1 flex items-center gap-1.5 px-2 text-sm font-bold text-ink">
        <Icon size={14} className={tone} aria-hidden="true" />
        {title}
      </div>
      {sections.map((section, index) => (
        <div key={index} className={index > 0 ? "mt-1 border-t border-line pt-1" : ""}>
          {section.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitemcheckbox"
              aria-checked={Boolean(option.active)}
              onClick={() => menu.onToggle(option.id)}
              className={`kit-focus flex w-full items-center gap-1.5 rounded px-2 py-1 text-start text-sm transition hover:bg-hover ${
                option.active ? "font-bold text-ink" : "text-muted"
              }`}
            >
              <Check size={13} className={`shrink-0 ${option.active ? "" : "invisible"}`} aria-hidden="true" />
              <span className="truncate">{option.label}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
