// KDS Phase 2: lays measured cards out as a masonry board -- oldest first, each card into the currently
// SHORTEST column (ties: the first column in reading order, i.e. the rightmost in RTL), so a few tickets
// spread across the top row; nothing ever overflows. Pure (no DOM) so it is unit-tested.
//
// entries: [{ key, height, itemHeights?, moreHeight? }]
//   height       -- the card's full height with every item shown
//   itemHeights  -- the height of each item row (only for cards that may be cut with "+N more")
//   moreHeight   -- the height of the "+N more" row
// options: { columns, columnHeight, gap }
// returns: pages: [[[{ key, height, shown, hidden }]]]  (page -> column -> placed card)
//
// A page ends when the next card does not fit in any column (the shortest column has the most room).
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
  let used = [];

  const newPage = () => {
    page = Array.from({ length: columnCount }, () => []);
    used = Array(columnCount).fill(0);
    pages.push(page);
  };
  // the shortest column; on a tie the first one in reading order
  const shortest = () => used.reduce((best, height, index) => (height < used[best] ? index : best), 0);
  const needed = (column, height) => (page[column].length ? gap : 0) + height;

  for (const entry of entries) {
    const fitted = fitCard(entry, columnHeight);
    if (!page) newPage();
    let column = shortest();
    if (page[column].length && used[column] + needed(column, fitted.height) > columnHeight) {
      newPage();
      column = 0;
    }
    used[column] += needed(column, fitted.height);
    page[column].push({ key: entry.key, ...fitted });
  }

  return pages.length ? pages : [Array.from({ length: columnCount }, () => [])];
}

// How many columns of at least `minWidth` fit in `width`, and how wide each one is.
export function columnLayout(width, minWidth, gap) {
  const columns = Math.max(1, Math.floor((Math.max(0, width) + gap) / (minWidth + gap)));
  const columnWidth = Math.max(0, (width - gap * (columns - 1)) / columns);
  return { columns, columnWidth };
}
