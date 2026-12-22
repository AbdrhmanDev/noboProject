import { buildNavAccess } from "./navAccess";

// Made-up users for the sidebar's tests and its mock page (dev/sidebar-mock.html). No backend involved.
const ALL_ENTITLEMENTS = ["POS", "POS.REFUNDS", "INVENTORY", "RESTAURANT", "RESTAURANT.KITCHEN", "PROCUREMENT"];
const ALL_PLATFORM_PERMISSIONS = ["Platform.Companies.View", "Platform.Companies.Create", "Platform.Features.Manage", "Platform.Staff.View", "Platform.Registrations.View"];
const ALL_FEATURES = ["zatca.phase2", "kitchen.analytics", "inventory.analytics", "restaurant.reservations", "devices.discovery", "crm", "support.assistant"];

const entitlements = (codes) => ({ entitlements: codes.map((code) => ({ code, enabled: true })) });
const features = (codes, isLoading = false) => ({ isLoading, isEnabled: (code) => codes.includes(code) });

export const MOCK_ROLES = {
  // Platform owner who is also the owner of a company with every app and every flag: the longest menu.
  max: () =>
    buildNavAccess({
      companyId: "company-1",
      permissions: { isOwner: true, permissions: [], salesOrderVisibilityScope: "All" },
      entitlements: entitlements(ALL_ENTITLEMENTS),
      features: features(ALL_FEATURES),
      platform: { isPlatformStaff: true, permissions: ALL_PLATFORM_PERMISSIONS, roles: [{ code: "PLATFORM_OWNER" }] },
    }),
  // Owner of a restaurant company: every app, the default flags a customer has (ZATCA phase 2 selected), no platform access.
  owner: () =>
    buildNavAccess({
      companyId: "company-1",
      permissions: { isOwner: true, permissions: [], salesOrderVisibilityScope: "All" },
      entitlements: entitlements(ALL_ENTITLEMENTS),
      features: features(["zatca.phase2", "restaurant.reservations"]),
      platform: undefined,
    }),
  // Cashier: sells and looks up their own orders, nothing else.
  cashier: () =>
    buildNavAccess({
      companyId: "company-1",
      permissions: { isOwner: false, permissions: ["Pos.View", "SalesOrders.View"], salesOrderVisibilityScope: "Own" },
      entitlements: entitlements(ALL_ENTITLEMENTS),
      features: features(["zatca.phase2"]),
      platform: undefined,
    }),
};

export function mockSidebarData(role = "max", overrides = {}) {
  return {
    access: MOCK_ROLES[role](),
    showRegistration: false,
    badges: { approvals: role === "cashier" ? 0 : 3 },
    user: { email: "owner@noboburger.test", initial: "N" },
    companyName: "NOBO Burger - Riyadh",
    branchName: "RUH-MAIN",
    onSwitchCompany: () => undefined,
    onSwitchBranch: () => undefined,
    onLogout: () => undefined,
    onOpenShortcuts: () => undefined,
    ShortcutHint: null,
    ...overrides,
  };
}
