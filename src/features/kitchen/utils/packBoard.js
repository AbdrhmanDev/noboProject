// KDS Phase 2: lays measured cards into columns, top to bottom, then the next column, then the next
// page -- oldest first, nothing ever overflowing. Pure (no DOM) so it is unit-tested.
//
// entries: [{ key, height, itemHeights?, moreHeight? }]
//   height       -- the card's full height with every item shown
//   itemHeights  -- the height of each item row (only for cards that may be cut with "+N more")
//   moreHeight   -- the height of the "+N more" row
// options: { columns, columnHeight, gap }
// returns: pages: [[[{ key, height, shown, hidden }]]]  (page -> column -> placed card)
//
// A card taller than a column keeps as many items as fit plus "+N more" (the rest is in its details
// overlay); a card that still cannot fit (no items fit at all) is shown with zero items, never taller
// than the column.
export function fitCard(entry, columnHeight) {
  const items = entry.itemHeights || [];
  if (entry.height <= columnHeight || !items.length) {
    return { height: Math.min(entry.height, columnHeight), shown: items.length, hidden: 0 };
  }
  const fixed = entry.height - items.reduce((sum, h) => sum + h, 0);
  const more = entry.moreHeight || 0;
  let shown = 0;
  let used = fixed + more;
  while (shown < items.length && used + items[shown] <= columnHeight) {
    used += items[shown];
    shown += 1;
  }
  return { height: Math.min(used, columnHeight), shown, hidden: items.length - shown };
}

export function packBoard(entries, { columns, columnHeight, gap = 0 }) {
  const columnCount = Math.max(1, Math.floor(columns) || 1);
  const pages = [];
  let page = null;
  let columnIndex = 0;
  let used = 0;

  const newPage = () => {
    page = Array.from({ length: columnCount }, () => []);
    pages.push(page);
    columnIndex = 0;
    used = 0;
  };

  for (const entry of entries) {
    const fitted = fitCard(entry, columnHeight);
    if (!page) newPage();
    const needed = (page[columnIndex].length ? gap : 0) + fitted.height;
    if (page[columnIndex].length && used + needed > columnHeight) {
      columnIndex += 1;
      used = 0;
      if (columnIndex >= columnCount) newPage();
    }
    const column = page[columnIndex];
    used += (column.length ? gap : 0) + fitted.height;
    column.push({ key: entry.key, ...fitted });
  }

  return pages.length ? pages : [Array.from({ length: columnCount }, () => [])];
}

// How many columns of at least `minWidth` fit in `width`, and how wide each one is.
export function columnLayout(width, minWidth, gap) {
  const columns = Math.max(1, Math.floor((Math.max(0, width) + gap) / (minWidth + gap)));
  const columnWidth = Math.max(0, (width - gap * (columns - 1)) / columns);
  return { columns, columnWidth };
}
