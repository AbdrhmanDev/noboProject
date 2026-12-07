# Back-office kit (`shared/components/kit`)

The building blocks of NOBO's back-office screens: control panel, list view, form view (status bar,
smart buttons, field grid, notebook, totals), activity log. The structure follows the classic ERP layout;
the code, CSS and icons are our own (lucide-react), nothing is copied from another product.

Preview: `/#/_ui-kit` (platform owner only, not in the sidebar) shows every component in every state.

## Rules

- Colours come only from `src/styles/tokens.css` (semantic `bg-surface`, `text-ink`, `border-line` ... and
  the brand `-strong` shades for filled buttons). No hex values here, so light and dark both work.
- Font: the app font (Harmattan). Do not set a font family in a kit component.
- Do not put a kit screen inside `.odoo-root`: that class swaps the tokens for another palette.
  Note: `AppLayout` puts `odoo-root` on the `<main>` of every back-office page today, so a page that moves
  to the kit needs a way out of it first (decide in step 2; the preview page sits outside `AppLayout` for
  this reason).
- Direction: logical classes only (`ms-`, `pe-`, `text-start`, `text-end`). Numbers, money and document
  numbers go in `.kit-num` with `dir="ltr"`; `ListView` does it for `number` / `currency` columns.
- Import from the index: `import { ListView, ControlPanel } from "shared/components/kit"`.

## Who owns the state

| State | Owner |
| --- | --- |
| sort, group by, selected rows, page number, search text, facets | the page (it usually asks the server) |
| open / closed group, open dropdown | the component |
| open notebook tab | the component, or the page if it passes `activeTab` + `onTabChange` |

A page that already holds all its rows can use `useListState` (sort, group, page, select in the browser).
The same helpers are exported for other cases: `sortRows`, `groupRows`, `sumBy`, `pageRange`, `nextSort`.

## Components

| Component | Main props |
| --- | --- |
| `Button` | `variant` primary / secondary / link / danger, `size` sm / md, `loading`, `disabled`, `icon` |
| `ControlPanel` | `breadcrumbs`, `actions`, `search`, `views`, `pager` (each part optional) |
| `SearchBar` | `value`, `onChange`, `facets`, `onRemoveFacet`, `filters` / `groupBy` / `favorites` |
| `ViewSwitcher` | `views`, `current`, `onChange` |
| `Pager` | `page` (1-based), `pageSize`, `total`, `onPageChange` |
| `ListView` | `columns`, `rows` or `groups`, `getRowKey`, `sort` + `onSortChange`, `selectedKeys` + `onSelectionChange`, `onRowClick`, `status`, `showTotals` |
| `FormHeader` | `actions`, `status` |
| `FormSheet` | `title`, `eyebrow`, `smartButtons`, `children` |
| `StatusBar` | `stages`, `current`, `onStageClick?`, `exception?` |
| `SmartButtons` | `items [{ id, label, count, icon?, onClick? }]` |
| `FieldGrid` / `FieldInput` | `fields [{ id, label, value, editor?, numeric?, wide? }]`, `mode` read / edit |
| `Notebook` | `tabs [{ id, label, content, disabled? }]`, `defaultTab?`, `activeTab?` + `onTabChange?` |
| `TotalsSummary` | `rows`, `total` |
| `ActivityLog` | `events [{ id, who, at, text }]` |
| `StatusBadge` + `statusTone(status)` | the existing pill badge, and one shared status -> colour table |

## Pages that do not scroll (list pages)

On a list page the page itself stays put and only the list body scrolls, with its column headers in view:

- render the page with `<AppLayout kit fill>`;
- wrap the page in `FillPage` (nest them freely): everything in it keeps its height ...
- ... except the one `FillBody`, which takes what is left and scrolls. Give the `ListView` in it `fill`.

This applies from 1024px wide and up; below that the page scrolls normally.

## Keyboard and screen readers

- Everything clickable is a real `<button>` (or `<a>` for a breadcrumb with `href`).
- List rows: Tab reaches a row; Enter opens it, Space selects it, Up / Down move between rows. Sortable
  headers carry `aria-sort`; the select-all box shows the mixed state.
- Notebook: `tablist` / `tab` / `tabpanel`; Left / Right (mirrored in RTL), Home, End.
- Status bar: an ordered list, the current stage has `aria-current="step"`; other stages are buttons only
  when `onStageClick` is given.
- Search dropdown: `aria-expanded`, Escape closes it and returns the focus.

## MIGRATION: the older `shared/components/odoo`

`shared/components/odoo` (ControlPanel, ListView, StatusBar, StatusPill, `odoo.css`) is the first version
of these components. It stays untouched until its pages move to the kit, in steps 3 and 5 of the UI
refresh. The 11 files that still import it:

- `src/components/AppLayout.jsx` (imports `odoo.css` only)
- `src/features/catalog/components/ProductsListView.jsx`
- `src/features/inventory/components/InventoryOverviewPanel.jsx`
- `src/features/inventory/components/StockPanel.jsx`
- `src/features/sales/components/orders/SalesOrdersKanban.jsx`
- `src/features/sales/components/orders/SalesOrdersListView.jsx`
- `src/features/sales/opportunities/components/OpportunitiesView.jsx`
- `src/Pages/PurchaseOrderDetailsPage/PurchaseOrderDetailsPage.jsx`
- `src/Pages/PurchasesPage/PurchasesPage.jsx`
- `src/Pages/SalesOrderDetailsPage/SalesOrderDetailsPage.jsx`
- `src/Pages/SuppliersPage/SuppliersPage.jsx`

When none of them imports it any more: delete `shared/components/odoo/` (with `odoo.css`), the
`odoo-root` class on the pages' `<main>`, and the `odoo.*` translation keys.

What changes for a page that moves:

| Old (`odoo/`) | Kit |
| --- | --- |
| `breadcrumbs: string[]` | `[{ label, href?, onClick? }]` -- earlier crumbs are real links |
| `search: { value, onChange, placeholder }`, `facets`, `filters`, `groupBy` as separate props | all inside `search` (`SearchBarProps`) |
| `facets: [{ id, label, onRemove }]` | `[{ id, kind, label }]` + one `onRemoveFacet(id)` |
| `filters: [{ id, label, active, onToggle }]` | `{ options: [{ id, label, active }], onToggle(id) }` |
| `views: { current, options: [{ id, label, icon }], onChange }` | `{ views: ["list", "kanban"], current, onChange }` |
| `pager: { start, end, total, onPrev, onNext }` | `{ page, pageSize, total, onPageChange }` |
| `columns: [{ key, header, render, align, sum(rows) }]` | `[{ key, header, type, value, render?, sortable?, total? }]` |
| `emptyLabel` | `emptyTitle` / `emptyMessage` (the shared `EmptyState`) |
| `StatusBar { stages, current, exception }` | the same, plus `onStageClick?` |
| `StatusPill` | `StatusBadge` |
