import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { columnLayout, packBoard } from "../utils/packBoard";

/**
 * KDS Phase 2: the no-scroll layout used by the board and by every kitchen overlay.
 *
 * Each entry is rendered once, invisibly, at the real column width so its true height (and the
 * height of each of its item rows, marked data-kds-item) can be measured; packBoard then lays the
 * entries into columns, top to bottom, column after column, page after page. A column never gets
 * more than its height, so nothing here can scroll: what does not fit goes to the next page, and a
 * card taller than a column shows "+N more" (its details overlay has the rest).
 *
 * entries: [{ key, render({ shown, hidden, measuring }) }] -- `shown` is how many items to show.
 * `signature` changes whenever any entry's content (not its timer) changes, so heights are re-read.
 */
export function KdsPacked({ entries, signature, minColumnWidth = 240, gap = 10, resetKey, className = "", emptyContent = null }) {
  const { t } = useI18n();
  const areaRef = useRef(null);
  const measureRef = useRef(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [measures, setMeasures] = useState({ signature: null, width: 0, byKey: new Map(), moreHeight: 22 });
  const [pageState, setPageState] = useState({ resetKey, page: 0 });
  const page = pageState.resetKey === resetKey ? pageState.page : 0;
  const setPage = (next) => setPageState({ resetKey, page: next });

  const { columns, columnWidth } = columnLayout(area.width, minColumnWidth, gap);

  // the packing area's size (it fills whatever the screen leaves it)
  useLayoutEffect(() => {
    const element = areaRef.current;
    if (!element) return undefined;
    const read = () => {
      const width = Math.floor(element.clientWidth);
      const height = Math.floor(element.clientHeight);
      setArea((current) => (current.width === width && current.height === height ? current : { width, height }));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // real heights, re-read when the content or the column width changes (and when fonts finish
  // loading and the hidden layer resizes)
  useLayoutEffect(() => {
    const layer = measureRef.current;
    if (!layer || !columnWidth) return undefined;
    const read = () => {
      const byKey = new Map();
      for (const node of layer.querySelectorAll(":scope > [data-kds-entry]")) {
        const itemHeights = [...node.querySelectorAll("[data-kds-item]")].map((item) => Math.ceil(item.getBoundingClientRect().height));
        byKey.set(node.dataset.kdsEntry, { height: Math.ceil(node.getBoundingClientRect().height), itemHeights });
      }
      const more = layer.querySelector(":scope > [data-kds-more-sample]");
      const moreHeight = more ? Math.ceil(more.getBoundingClientRect().height) + 4 : 22;
      setMeasures((current) => {
        const same =
          current.signature === signature &&
          current.width === columnWidth &&
          current.moreHeight === moreHeight &&
          current.byKey.size === byKey.size &&
          [...byKey].every(([key, value]) => {
            const old = current.byKey.get(key);
            return old && old.height === value.height && old.itemHeights.join() === value.itemHeights.join();
          });
        return same ? current : { signature, width: columnWidth, byKey, moreHeight };
      });
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(layer);
    return () => observer.disconnect();
  }, [signature, columnWidth]);

  const pages = useMemo(
    () =>
      packBoard(
        entries.map((entry) => {
          const measured = measures.byKey.get(entry.key);
          return {
            key: entry.key,
            // not measured yet (first frame): take a whole column, so nothing can overflow
            height: measured ? measured.height : area.height,
            itemHeights: measured?.itemHeights,
            moreHeight: measures.moreHeight,
          };
        }),
        { columns, columnHeight: Math.max(1, area.height), gap },
      ),
    [entries, measures, columns, area.height, gap],
  );

  const pageCount = pages.length;
  const currentPage = Math.min(page, pageCount - 1);

  const entryByKey = useMemo(() => new Map(entries.map((entry) => [entry.key, entry])), [entries]);
  const measureLayer = useMemo(
    () => (
      <div ref={measureRef} className="kds-measure" style={{ width: columnWidth || minColumnWidth }} aria-hidden="true">
        {entries.map((entry) => (
          <div key={entry.key} data-kds-entry={entry.key}>
            {entry.render({ shown: Infinity, hidden: 0, measuring: true })}
          </div>
        ))}
        <div data-kds-more-sample className="kds-more">+9</div>
      </div>
    ),
    // re-rendered only when the content changes, never for a clock tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature, columnWidth],
  );

  return (
    <div className={`kds-packed ${className}`}>
      <div ref={areaRef} className="kds-packed-area">
        {measureLayer}
        {!entries.length ? (
          emptyContent
        ) : (
          <div className="kds-cols" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap }}>
            {pages[currentPage].map((column, index) => (
              <div key={index} className="kds-col" style={{ gap }}>
                {column.map((placed) => {
                  const entry = entryByKey.get(placed.key);
                  return entry ? <div key={placed.key} className="kds-cell">{entry.render({ shown: placed.shown, hidden: placed.hidden, measuring: false })}</div> : null;
                })}
              </div>
            ))}
          </div>
        )}
      </div>
      {pageCount > 1 && (
        <nav className="kds-pager" aria-label={t("kitchen.pager.navLabel")}>
          <button type="button" className="kds-pg" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 0} aria-label={t("kitchen.pager.previousPage")}>
            <ChevronRight size={18} strokeWidth={3} />
          </button>
          {pages.map((_, index) => (
            <button key={index} type="button" className="kds-pg" onClick={() => setPage(index)} aria-current={index === currentPage ? "page" : undefined}>
              {index + 1}
            </button>
          ))}
          <button type="button" className="kds-pg" onClick={() => setPage(currentPage + 1)} disabled={currentPage >= pageCount - 1} aria-label={t("kitchen.pager.nextPage")}>
            <ChevronLeft size={18} strokeWidth={3} />
          </button>
          <span className="kds-pinfo">{t("kitchen.board.pageOf", { page: currentPage + 1, pages: pageCount })}</span>
        </nav>
      )}
    </div>
  );
}
