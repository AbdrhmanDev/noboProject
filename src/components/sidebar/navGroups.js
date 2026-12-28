import {
  BarChart3, Building2, CalendarClock, ClipboardCheck, ClipboardList, Contact, Cpu, FileText, Flag, Flame, Handshake, HardDrive,
  HeartPulse, LayoutDashboard, LayoutGrid, Layers3, MessagesSquare, Printer, Radar, ReceiptText, Settings, ShieldAlert,
  Ticket, TrendingUp, Truck, Tv, Users, Workflow, Wrench,
} from "lucide-react";
import { ROUTES } from "../../utils/routes";
import {
  ENTITLEMENT_INVENTORY,
  ENTITLEMENT_PROCUREMENT,
  ENTITLEMENT_RESTAURANT,
  ENTITLEMENT_RESTAURANT_KITCHEN,
} from "../../features/companies/constants/entitlementCodes";
import {
  FEATURE_CRM,
  FEATURE_DEVICE_DISCOVERY,
  FEATURE_INVENTORY_ANALYTICS,
  FEATURE_KITCHEN_ANALYTICS,
  FEATURE_LOSS_PREVENTION,
  FEATURE_SALES_DISPLAYS,
  FEATURE_RESTAURANT_RESERVATIONS,
  FEATURE_SUPPORT_ASSISTANT,
} from "../../features/feature-flags/constants/featureCodes";
import {
  PLATFORM_COMPANIES_VIEW,
  PLATFORM_FEATURES_MANAGE,
  PLATFORM_REGISTRATIONS_VIEW,
  PLATFORM_STAFF_VIEW,
} from "../../features/platform/constants/platformPermissions";

// Which pages of each module a user sees. These are the conditions the old per-module nav components
// (KitchenNavGroup, DevicesNavGroup, ...) had, moved here word for word: `access` (see navAccess.js) answers
// the same questions their hooks did. UX only -- every backend endpoint re-checks on its own.

// Kitchen has its own backend boundary (RESTAURANT.KITCHEN), so visibility checks the capability directly
// rather than the RESTAURANT root app.
export function getKitchenNavItems(access) {
  const companyOwnsKitchen = access.hasEntitlement(ENTITLEMENT_RESTAURANT_KITCHEN);
  const canViewOperations = access.hasCompany && companyOwnsKitchen && access.hasPermission("Kitchen.View");
  const canViewConfiguration = access.hasCompany && companyOwnsKitchen && access.hasPermission("Kitchen.Manage");
  // KDS Phase 3: behind the kitchen.analytics flag (Internal) and Kitchen.Analytics
  const canViewAnalytics =
    access.hasCompany && companyOwnsKitchen && access.featureOn(FEATURE_KITCHEN_ANALYTICS) && access.hasPermission("Kitchen.Analytics");

  return [
    { to: ROUTES.KITCHEN, labelKey: "nav.kitchenOperations", icon: Flame, visible: canViewOperations },
    { to: ROUTES.KITCHEN_ANALYTICS, labelKey: "nav.kitchenAnalytics", icon: BarChart3, visible: canViewAnalytics },
    { to: ROUTES.KITCHEN_ADMIN, labelKey: "nav.kitchenConfiguration", icon: Settings, visible: canViewConfiguration },
  ];
}

// Promo displays (TV screens): Displays.Manage + the sales.displays flag. No entitlement: any company that sells can have one.
export function getSalesDisplaysNavItems(access) {
  return [
    {
      to: ROUTES.SALES_DISPLAYS,
      labelKey: "nav.salesDisplays",
      icon: Tv,
      visible: access.hasCompany && access.hasPermission("Displays.Manage") && access.featureOn(FEATURE_SALES_DISPLAYS),
    },
    // Item 8: Owner or Reports.LossPrevention (in no role by default) + the reports.lossPrevention flag.
    {
      to: ROUTES.LOSS_PREVENTION,
      labelKey: "nav.lossPrevention",
      icon: ShieldAlert,
      visible: access.hasCompany && access.hasPermission("Reports.LossPrevention") && access.featureOn(FEATURE_LOSS_PREVENTION),
    },
  ];
}

export function getRestaurantNavItems(access) {
  const companyOwnsRestaurant = access.hasEntitlement(ENTITLEMENT_RESTAURANT);
  const canViewOperations = access.hasCompany && companyOwnsRestaurant && access.hasPermission("Restaurant.View");
  const canViewConfiguration = access.hasCompany && companyOwnsRestaurant && access.hasPermission("Restaurant.Manage");

  return [
    { to: ROUTES.RESTAURANT_FLOOR, labelKey: "nav.restaurantFloor", icon: LayoutGrid, visible: canViewOperations },
    {
      to: ROUTES.RESTAURANT_RESERVATIONS,
      labelKey: "nav.restaurantReservations",
      icon: CalendarClock,
      visible: canViewOperations && access.featureOn(FEATURE_RESTAURANT_RESERVATIONS),
    },
    { to: ROUTES.RESTAURANT_ADMIN, labelKey: "nav.restaurantConfiguration", icon: Settings, visible: canViewConfiguration },
  ];
}

export function getDevicesNavItems(access) {
  const canViewDevices = access.hasCompany && access.hasPermission("Devices.View");
  const canViewEdgeAgents = access.hasCompany && access.hasPermission("EdgeAgents.View");

  return [
    { to: ROUTES.DEVICES_OVERVIEW, labelKey: "nav.devicesOverview", icon: LayoutDashboard, visible: canViewDevices },
    { to: ROUTES.DEVICES_LIST, labelKey: "nav.devicesList", icon: HardDrive, visible: canViewDevices },
    { to: ROUTES.EDGE_AGENTS, labelKey: "nav.edgeAgents", icon: Cpu, visible: canViewEdgeAgents },
    {
      to: ROUTES.DEVICE_DISCOVERY,
      labelKey: "nav.deviceDiscovery",
      icon: Radar,
      visible: canViewDevices && canViewEdgeAgents && access.featureOn(FEATURE_DEVICE_DISCOVERY),
    },
    { to: ROUTES.DEVICE_PRINTING, labelKey: "nav.devicePrinting", icon: Printer, visible: canViewDevices },
  ];
}

export function getInventoryNavItems(access) {
  const companyOwnsInventory = access.hasEntitlement(ENTITLEMENT_INVENTORY);
  const canViewOperations = access.hasCompany && companyOwnsInventory && access.hasPermission("Inventory.View");
  const canViewConfiguration = access.hasCompany && companyOwnsInventory && access.hasPermission("Inventory.Configure");
  // Inventory Phase 4: behind the inventory.analytics flag (Internal) and Inventory.Analytics
  const canViewAnalytics =
    access.hasCompany && companyOwnsInventory && access.featureOn(FEATURE_INVENTORY_ANALYTICS) && access.hasPermission("Inventory.Analytics");

  return [
    { to: ROUTES.INVENTORY, labelKey: "nav.inventoryOperations", icon: Layers3, visible: canViewOperations },
    { to: ROUTES.INVENTORY_ANALYTICS, labelKey: "nav.inventoryAnalytics", icon: BarChart3, visible: canViewAnalytics },
    { to: ROUTES.INVENTORY_ADMIN, labelKey: "nav.inventoryConfiguration", icon: Wrench, visible: canViewConfiguration },
  ];
}

export function getProcurementNavItems(access) {
  const canView = access.hasCompany && access.hasEntitlement(ENTITLEMENT_PROCUREMENT) && access.hasPermission("Purchases.View");

  return [
    { to: ROUTES.PURCHASES, labelKey: "nav.purchaseOrders", icon: FileText, visible: canView },
    { to: ROUTES.SUPPLIERS, labelKey: "nav.suppliers", icon: Truck, visible: canView },
  ];
}

// NOT tenant navigation: the Control Plane does not depend on the current company at all. Visibility is
// platform staff status / permissions only; a normal company user (including a company owner) sees none of it.
export function getPlatformNavItems(access) {
  return [
    // Gated on bare platform staff status, as the old Companies item was -- not a new permission.
    { to: ROUTES.PLATFORM_OVERVIEW, labelKey: "nav.platformOverview", icon: LayoutDashboard, visible: access.isPlatformStaff },
    { to: ROUTES.PLATFORM_STAFF, labelKey: "nav.platformStaff", icon: Users, visible: access.hasPlatformPermission(PLATFORM_STAFF_VIEW) },
    { to: ROUTES.PLATFORM_REGISTRATIONS, labelKey: "nav.platformRegistrations", icon: ClipboardList, visible: access.hasPlatformPermission(PLATFORM_REGISTRATIONS_VIEW) },
    // ZATCA monitoring (M3): per-company ZATCA overview and drill-down
    { to: ROUTES.PLATFORM_COMPLIANCE_MONITORING, labelKey: "nav.platformZatca", icon: ShieldAlert, visible: access.hasPlatformPermission(PLATFORM_COMPANIES_VIEW) },
    { to: ROUTES.PLATFORM_FEATURES, labelKey: "nav.platformFeatures", icon: Flag, visible: access.hasPlatformPermission(PLATFORM_FEATURES_MANAGE) },
  ];
}

// NOBO's own CRM: platform staff only, and (except Customers) behind the crm feature flag. Items run in the
// order of the customer journey.
export function getCrmNavItems(access) {
  const isPlatformStaff = access.isPlatformStaff;
  const canViewRegistrations = access.hasPlatformPermission(PLATFORM_REGISTRATIONS_VIEW);
  const crmOn = access.featureOn(FEATURE_CRM);

  return [
    { to: ROUTES.PLATFORM_COMPANIES, labelKey: "nav.platformCustomers", icon: Building2, visible: isPlatformStaff },
    { to: ROUTES.CRM_LEADS, labelKey: "nav.crmLeads", icon: Contact, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_DEALS, labelKey: "nav.crmDeals", icon: Handshake, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_REGISTRATION_PIPELINE, labelKey: "nav.crmRegistrationPipeline", icon: Workflow, visible: canViewRegistrations && crmOn },
    { to: ROUTES.CRM_ONBOARDING, labelKey: "nav.crmOnboarding", icon: ClipboardCheck, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_HEALTH, labelKey: "nav.crmHealth", icon: HeartPulse, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_SUBSCRIPTIONS, labelKey: "nav.crmSubscriptions", icon: ReceiptText, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_UPSELL, labelKey: "nav.crmUpsell", icon: TrendingUp, visible: isPlatformStaff && crmOn },
  ];
}

// Support: the tickets page (platform staff, crm flag) and the assistant chat (its flag). The keyboard-shortcuts
// help is a button in the sidebar's bottom block, so it is not repeated here.
export function getSupportNavItems(access) {
  return [
    { to: ROUTES.CRM_SUPPORT, labelKey: "nav.supportTickets", icon: Ticket, visible: access.isPlatformStaff && access.featureOn(FEATURE_CRM) },
    { to: ROUTES.SUPPORT_ASSISTANT, labelKey: "nav.supportAssistant", icon: MessagesSquare, visible: access.featureOn(FEATURE_SUPPORT_ASSISTANT) },
  ];
}
