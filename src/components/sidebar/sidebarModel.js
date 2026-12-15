import { Boxes, Building2, FilePlus2, Headset, LifeBuoy, Package, Shield, ShieldCheck } from "lucide-react";
import { ROUTES } from "../../utils/routes";
import { NAV_ITEMS } from "../../utils/navItems";
import { isNavItemVisible } from "./navAccess";
import {
  getCrmNavItems,
  getDevicesNavItems,
  getInventoryNavItems,
  getKitchenNavItems,
  getPlatformNavItems,
  getProcurementNavItems,
  getRestaurantNavItems,
  getSalesDisplaysNavItems,
  getSupportNavItems,
} from "./navGroups";

// The sidebar's shape: titled sections of top-level entries. An entry is either one page, or a set of pages
// shown in a flyout (optionally in titled groups). Which pages a user sees is decided by the same rules as
// before (NAV_ITEMS + navGroups); this file only decides where each page sits.

const navItem = (labelKey) => {
  const item = NAV_ITEMS.find((candidate) => candidate.labelKey === labelKey);
  if (!item) throw new Error(`Unknown nav item: ${labelKey}`);
  return item;
};
const leaf = (labelKey, extra = {}) => (access) => {
  const item = navItem(labelKey);
  return [{ to: item.to, labelKey: item.labelKey, icon: item.icon, shortcutAction: item.shortcutAction, visible: isNavItemVisible(item, access), ...extra }];
};
const leaves = (...labelKeys) => (access) => labelKeys.flatMap((labelKey) => leaf(labelKey)(access));

export const APPROVALS_BADGE = "approvals";

const SECTIONS = [
  {
    id: "home",
    accent: "blue",
    entries: [
      { id: "home", labelKey: "layout.home", icon: navItem("nav.dashboard").icon, groups: [{ id: "home", items: () => [{ to: ROUTES.DASHBOARD, labelKey: "layout.home", icon: navItem("nav.dashboard").icon, visible: true }] }] },
      // The applicant's registration: shown only while its own condition holds (see useSidebarData).
      { id: "registration", labelKey: "nav.myRegistration", icon: FilePlus2, groups: [{ id: "registration", items: (_access, context) => [{ to: ROUTES.REGISTRATION_NEW, labelKey: "nav.myRegistration", icon: FilePlus2, visible: Boolean(context.showRegistration) }] }] },
    ],
  },
  {
    id: "operations",
    titleKey: "nav.section.operations",
    accent: "blue",
    entries: [
      { id: "pos", labelKey: "nav.pos", icon: navItem("nav.pos").icon, shortcutAction: "navigation.pos", groups: [{ id: "pos", items: leaf("nav.pos") }] },
      { id: "kitchen", labelKey: "nav.kitchen", icon: navItem("nav.kitchen").icon, shortcutAction: "navigation.kitchen", groups: [{ id: "kitchen", items: getKitchenNavItems }] },
      { id: "restaurant", labelKey: "nav.restaurant", icon: navItem("nav.restaurant").icon, groups: [{ id: "restaurant", items: getRestaurantNavItems }] },
    ],
  },
  {
    id: "backOffice",
    titleKey: "nav.section.backOffice",
    accent: "green",
    entries: [
      { id: "sales", labelKey: "nav.sales", icon: navItem("nav.sales").icon, groups: [{ id: "sales", items: (access) => [...leaf("nav.sales")(access), ...getSalesDisplaysNavItems(access)] }] },
      {
        id: "stock",
        labelKey: "nav.stockAndPurchases",
        icon: Boxes,
        groups: [
          { id: "inventory", titleKey: "nav.inventory", items: getInventoryNavItems },
          { id: "purchases", titleKey: "nav.purchases", items: getProcurementNavItems },
        ],
      },
      { id: "products", labelKey: "nav.productsAndPricing", icon: Package, groups: [{ id: "products", items: leaves("nav.catalog", "nav.pricing", "nav.tax", "nav.payments") }] },
    ],
  },
  {
    id: "admin",
    titleKey: "nav.section.admin",
    accent: "pink",
    entries: [
      {
        id: "company",
        labelKey: "nav.company",
        icon: Building2,
        groups: [
          {
            id: "company",
            titleKey: "nav.company",
            items: (access) => [
              ...leaves("nav.branches", "nav.companyProfile", "nav.invoiceTemplates", "nav.usersAccess", "nav.approvalPolicies")(access),
              ...leaf("nav.approvals", { badge: APPROVALS_BADGE })(access),
            ],
          },
          { id: "devices", titleKey: "nav.devices", items: getDevicesNavItems },
        ],
      },
      { id: "zatca", labelKey: "nav.zatcaGroup", icon: Shield, groups: [{ id: "zatca", items: leaves("nav.generationUnits", "nav.companyComplianceSettings", "nav.complianceMonitoring") }] },
      { id: "platform", labelKey: "nav.platform", icon: ShieldCheck, groups: [{ id: "platform", items: getPlatformNavItems }] },
    ],
  },
  {
    id: "support",
    titleKey: "nav.section.support",
    accent: "blue",
    entries: [
      { id: "crm", labelKey: "nav.crm", icon: Headset, groups: [{ id: "crm", items: getCrmNavItems }] },
      // With one page left (e.g. only the assistant), the entry shows that page's own name.
      { id: "support", labelKey: "nav.section.support", icon: LifeBuoy, directAsItem: true, groups: [{ id: "support", items: getSupportNavItems }] },
    ],
  },
];

const itemId = (item) => item.to;

// What this user's sidebar holds. An entry with no visible page is dropped; an entry with exactly one goes
// straight to it (`direct`), without a flyout; a section with no entries is dropped with its heading.
// context: { showRegistration, badges: { approvals: number } }
export function buildSidebar(access, context = {}) {
  const badges = context.badges || {};
  return SECTIONS.map((section) => {
    const entries = section.entries
      .map((entry) => {
        const groups = entry.groups
          .map((group) => ({
            id: group.id,
            titleKey: group.titleKey,
            items: group
              .items(access, context)
              .filter((item) => item.visible)
              .map((item) => ({ ...item, id: itemId(item), badgeCount: item.badge ? badges[item.badge] || 0 : 0 })),
          }))
          .filter((group) => group.items.length > 0);
        const items = groups.flatMap((group) => group.items);
        if (items.length === 0) return null;
        // One visible page: the entry goes straight to it. It keeps its own name and icon (the Kitchen entry
        // stays "Kitchen") unless it asks to show the page's instead.
        const direct = items.length === 1 ? items[0] : null;
        const asItem = Boolean(direct && entry.directAsItem);
        return {
          id: entry.id,
          labelKey: asItem ? direct.labelKey : entry.labelKey,
          icon: asItem ? direct.icon : entry.icon,
          shortcutAction: entry.shortcutAction,
          groups,
          items,
          direct,
          badgeCount: items.reduce((sum, item) => sum + item.badgeCount, 0),
        };
      })
      .filter(Boolean);
    return { id: section.id, titleKey: section.titleKey, accent: section.accent, entries };
  }).filter((section) => section.entries.length > 0);
}

export const isEntryActive = (entry, activePath) => entry.items.some((item) => item.to && item.to === activePath);
