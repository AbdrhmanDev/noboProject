import { FeatureRoute } from "./features/feature-flags/components/FeatureGate";
import {
  FEATURE_ACCOUNTING, FEATURE_DEVICE_DISCOVERY, FEATURE_HR, FEATURE_PROJECTS, FEATURE_REPORTS,
  FEATURE_CRM, FEATURE_RESTAURANT_RESERVATIONS, FEATURE_SUPPORT_ASSISTANT, FEATURE_ZATCA_PHASE2, FEATURE_KITCHEN_ANALYTICS, FEATURE_SALES_DISPLAYS, FEATURE_INVENTORY_ANALYTICS, FEATURE_LOSS_PREVENTION,
} from "./features/feature-flags/constants/featureCodes";
import { lazy, Suspense } from "react";
import { HashRouter, Routes, Route } from "react-router-dom";
import GlobalStyle from "./styles/GlobalStyle";
import { AppProviders } from "./app/providers/AppProviders";
import { ProtectedRoute } from "./features/auth/components/ProtectedRoute";
import { PublicOnlyRoute } from "./features/auth/components/PublicOnlyRoute";
import { RouteAccessGate } from "./features/companies/components/RouteAccessGate";
import { LandingRouteResolver } from "./features/companies/components/LandingRouteResolver";
import {
  ENTITLEMENT_INVENTORY,
  ENTITLEMENT_POS,
  ENTITLEMENT_PROCUREMENT,
  ENTITLEMENT_RESTAURANT,
  ENTITLEMENT_RESTAURANT_KITCHEN,
} from "./features/companies/constants/entitlementCodes";
import {
  CUSTOMERS_VIEW_PERMISSION,
  KITCHEN_VIEW_PERMISSION,
  POS_CONFIGURE_PERMISSION,
  POS_VIEW_PERMISSION,
  RESTAURANT_VIEW_PERMISSION,
  SALES_ORDERS_VIEW_PERMISSION,
} from "./features/authorization/constants/applicationPermissions";
import LoginPage from "./Pages/loginPage/Login";
import RegisterPage from "./Pages/registerPage/Register";
import ConfirmEmailPage from "./Pages/confirmEmailPage/ConfirmEmail";
import ForgotPasswordPage from "./Pages/forgotPasswordPage/ForgotPassword";
import InviteAcceptPage from "./Pages/InviteAcceptPage/InviteAcceptPage";
import Dashboard from "./Pages/DashboardPage/Dashboard";
import POSPage from "./Pages/POSPage/POSPage";
import POSShiftHistoryPage from "./Pages/POSShiftHistoryPage/POSShiftHistoryPage";
import POSTerminalAdminPage from "./Pages/POSTerminalAdminPage/POSTerminalAdminPage";
import CatalogAdminPage from "./Pages/CatalogAdminPage/CatalogAdminPage";
import PaymentMethodsAdminPage from "./Pages/PaymentMethodsAdminPage/PaymentMethodsAdminPage";
import PricingAdminPage from "./Pages/PricingAdminPage/PricingAdminPage";
import TaxAdminPage from "./Pages/TaxAdminPage/TaxAdminPage";
import InvoiceTemplatesAdminPage from "./Pages/InvoiceTemplatesAdminPage/InvoiceTemplatesAdminPage";
import InvoiceTemplateEditorPage from "./Pages/InvoiceTemplateEditorPage/InvoiceTemplateEditorPage";
import BranchesAdminPage from "./Pages/BranchesAdminPage/BranchesAdminPage";
import GenerationUnitsAdminPage from "./Pages/GenerationUnitsAdminPage/GenerationUnitsAdminPage";
import CompanyComplianceSettingsPage from "./Pages/CompanyComplianceSettingsPage/CompanyComplianceSettingsPage";
import ComplianceMonitoringPage from "./Pages/ComplianceMonitoringPage/ComplianceMonitoringPage";
import CompanyProfilePage from "./Pages/CompanyProfilePage/CompanyProfilePage";
import CompanyProfileAmendmentsPage from "./Pages/CompanyProfileAmendmentsPage/CompanyProfileAmendmentsPage";
import CompanyProfileAmendmentDetailsPage from "./Pages/CompanyProfileAmendmentDetailsPage/CompanyProfileAmendmentDetailsPage";
import RestaurantAdminPage from "./Pages/RestaurantAdminPage/RestaurantAdminPage";
import RestaurantFloorPage from "./Pages/RestaurantFloorPage/RestaurantFloorPage";
import RestaurantReservationsPage from "./Pages/RestaurantReservationsPage/RestaurantReservationsPage";
import KitchenPage from "./Pages/KitchenPage/KitchenPage";
import KitchenAdminPage from "./Pages/KitchenAdminPage/KitchenAdminPage";
import KitchenAnalyticsPage from "./Pages/KitchenAnalyticsPage/KitchenAnalyticsPage";
import InventoryAnalyticsPage from "./features/inventory-analytics/pages/InventoryAnalyticsPage";
import LossPreventionPage from "./features/loss-prevention/pages/LossPreventionPage";
import SalesPage from "./Pages/SalesPage/SalesPage";
import SalesOrderDetailsPage from "./Pages/SalesOrderDetailsPage/SalesOrderDetailsPage";
import PurchasesPage from "./Pages/PurchasesPage/PurchasesPage";
import PurchaseOrderEditorPage from "./Pages/PurchaseOrderEditorPage/PurchaseOrderEditorPage";
import PurchaseOrderDetailsPage from "./Pages/PurchaseOrderDetailsPage/PurchaseOrderDetailsPage";
import DeviceOverviewPage from "./Pages/DeviceOverviewPage/DeviceOverviewPage";
import DevicesListPage from "./Pages/DevicesListPage/DevicesListPage";
import DeviceDetailsPage from "./Pages/DeviceDetailsPage/DeviceDetailsPage";
import EdgeAgentsListPage from "./Pages/EdgeAgentsListPage/EdgeAgentsListPage";
import EdgeAgentDetailsPage from "./Pages/EdgeAgentDetailsPage/EdgeAgentDetailsPage";
import DeviceDiscoveryPage from "./Pages/DeviceDiscoveryPage/DeviceDiscoveryPage";
import DevicePrintingPage from "./Pages/DevicePrintingPage/DevicePrintingPage";
import PlatformOverviewPage from "./Pages/PlatformOverviewPage/PlatformOverviewPage";
import PlatformCompaniesPage from "./Pages/PlatformCompaniesPage/PlatformCompaniesPage";
import PlatformCompanyDetailsPage from "./Pages/PlatformCompanyDetailsPage/PlatformCompanyDetailsPage";
import PlatformCompanyEntitlementsPage from "./Pages/PlatformCompanyEntitlementsPage/PlatformCompanyEntitlementsPage";
import PlatformCompanyModulesPage from "./Pages/PlatformCompanyModulesPage/PlatformCompanyModulesPage";
import PlatformFeaturesPage from "./Pages/PlatformFeaturesPage/PlatformFeaturesPage";
import PlatformComplianceMonitoringPage from "./Pages/PlatformComplianceMonitoringPage/PlatformComplianceMonitoringPage";
import PlatformStaffPage from "./Pages/PlatformStaffPage/PlatformStaffPage";
import RegistrationsListPage from "./Pages/RegistrationsListPage/RegistrationsListPage";
import CrmLeadsPage from "./features/crm/pages/CrmLeadsPage";
import CrmDealsPage from "./features/crm/pages/CrmDealsPage";
import CrmRegistrationPipelinePage from "./features/crm/pages/CrmRegistrationPipelinePage";
import CrmOnboardingPage from "./features/crm/pages/CrmOnboardingPage";
import CrmHealthPage from "./features/crm/pages/CrmHealthPage";
import CrmSubscriptionsPage from "./features/crm/pages/CrmSubscriptionsPage";
import CrmUpsellPage from "./features/crm/pages/CrmUpsellPage";
import CrmSupportPage from "./features/crm/pages/CrmSupportPage";
import RegistrationDetailsPage from "./Pages/RegistrationDetailsPage/RegistrationDetailsPage";
import NewRegistrationPage from "./Pages/NewRegistrationPage/NewRegistrationPage";
import SetPasswordPage from "./Pages/SetPasswordPage/SetPasswordPage";
import { AuthenticatedOnlyRoute } from "./features/auth/components/AuthenticatedOnlyRoute";
import InventoryPage from "./Pages/InventoryPage/InventoryPage";
import InventoryAdminPage from "./Pages/InventoryAdminPage/InventoryAdminPage";
import InventoryCountSheetPage from "./Pages/InventoryCountSheetPage/InventoryCountSheetPage";
import CustomersPage from "./Pages/CustomersPage/CustomersPage";
import SuppliersPage from "./Pages/SuppliersPage/SuppliersPage";
import AccountingPage from "./Pages/AccountingPage/AccountingPage";
import ReportsPage from "./Pages/ReportsPage/ReportsPage";
import ProjectsPage from "./Pages/ProjectsPage/ProjectsPage";
import HRPage from "./Pages/HRPage/HRPage";
import SettingsPage from "./Pages/SettingsPage/SettingsPage";
import UsersAccessPage from "./Pages/UsersAccessPage/UsersAccessPage";
import ApprovalPoliciesPage from "./Pages/ApprovalPoliciesPage/ApprovalPoliciesPage";
import ApprovalsPage from "./Pages/ApprovalsPage/ApprovalsPage";
import MorePage from "./Pages/MorePage/MorePage";
import ProfilePage from "./Pages/ProfilePage/ProfilePage";
import SupportAssistantPage from "./features/support/pages/SupportAssistantPage";
import NotFound from "./Pages/NotFound/notFound";
import DisplaysAdminPage from "./features/displays/pages/DisplaysAdminPage";
import DisplayScreenPage from "./features/displays/pages/DisplayScreenPage";
import { ROUTES } from "./utils/routes";
import { PlatformOwnerGate } from "./features/platform/components/PlatformOwnerGate";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { ShortcutProvider } from "./features/shortcuts/ShortcutProvider";
import { ShortcutHelpDialog } from "./features/shortcuts/components/ShortcutHelpDialog";

// Internal preview of the back-office kit: loaded on demand, so it is not in the customers' bundle.
const UiKitPage = lazy(() => import("./Pages/UiKitPage/UiKitPage"));

export default function App() {
  const protectedPage = (page) => <ProtectedRoute>{page}</ProtectedRoute>;
  // Direct-URL protection (Permission-Driven Tenant Application Shell task, sections 1/2): a
  // manually-typed URL must not render an unauthorized page just because sidebar visibility
  // hides it. Backend remains the real security boundary regardless of this gate -- this is UX
  // only. `permission`/`permissions` follow RouteAccessGate/PermissionNavItem's any-of semantics
  // by default (`matchMode: "all"` for the one route that needs every listed permission).
  // `feature`: a feature flag (Platform -> Features) the route also needs; a disabled feature looks like a page that does not exist.
  const accessGatedPage = (page, { feature, ...access }) =>
    protectedPage(<RouteAccessGate {...access}>{feature ? <FeatureRoute code={feature}>{page}</FeatureRoute> : page}</RouteAccessGate>);
  const featurePage = (page, feature) => protectedPage(<FeatureRoute code={feature}>{page}</FeatureRoute>);

  return (
    <AppProviders>
      <HashRouter>
        <ShortcutProvider>
          <div className="nobo-root">
            <GlobalStyle />
            <AppErrorBoundary>
            <Routes>
              <Route path={ROUTES.LOGIN} element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
              <Route path={ROUTES.REGISTER} element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />
              <Route path={ROUTES.CONFIRM_EMAIL} element={<PublicOnlyRoute><ConfirmEmailPage /></PublicOnlyRoute>} />
              {/* Applicant Customer Registration flow: authenticated-only, deliberately NOT wrapped
                  in CompanyGate (see AuthenticatedOnlyRoute's own comment) -- this is exactly the
                  flow for a user who has no company yet. */}
              <Route path={ROUTES.REGISTRATION_NEW} element={<AuthenticatedOnlyRoute><NewRegistrationPage /></AuthenticatedOnlyRoute>} />
              <Route path={ROUTES.FORGOT_PASSWORD} element={<PublicOnlyRoute><ForgotPasswordPage /></PublicOnlyRoute>} />
              <Route path={ROUTES.INVITE_ACCEPT} element={<InviteAcceptPage />} />
              {/* The owner of a support-created company sets their own password (public: the link is the credential). */}
              <Route path={ROUTES.SET_PASSWORD} element={<SetPasswordPage />} />
              <Route
                path={ROUTES.DASHBOARD}
                element={protectedPage(<LandingRouteResolver><Dashboard /></LandingRouteResolver>)}
              />
              <Route path={ROUTES.POS} element={accessGatedPage(<POSPage />, { permission: POS_VIEW_PERMISSION, entitlement: ENTITLEMENT_POS })} />
              <Route path={ROUTES.POS_SHIFT_HISTORY} element={accessGatedPage(<POSShiftHistoryPage />, { permission: POS_VIEW_PERMISSION, entitlement: ENTITLEMENT_POS })} />
              <Route path={ROUTES.POS_TERMINALS_ADMIN} element={accessGatedPage(<POSTerminalAdminPage />, { permission: POS_CONFIGURE_PERMISSION, entitlement: ENTITLEMENT_POS })} />
              <Route path={ROUTES.CATALOG_ADMIN} element={accessGatedPage(<CatalogAdminPage />, { permission: "Catalog.View" })} />
              <Route path={ROUTES.PAYMENT_METHODS_ADMIN} element={accessGatedPage(<PaymentMethodsAdminPage />, { permission: "Payments.Configure" })} />
              <Route path={ROUTES.PRICING_ADMIN} element={accessGatedPage(<PricingAdminPage />, { permission: "Pricing.View" })} />
              <Route path={ROUTES.TAX_ADMIN} element={accessGatedPage(<TaxAdminPage />, { permission: "Tax.View" })} />
              <Route path={ROUTES.INVOICE_TEMPLATES_ADMIN} element={accessGatedPage(<InvoiceTemplatesAdminPage />, { permission: "InvoiceTemplates.View" })} />
              <Route path={ROUTES.INVOICE_TEMPLATE_DETAILS} element={accessGatedPage(<InvoiceTemplateEditorPage />, { permission: "InvoiceTemplates.View" })} />
              <Route path={ROUTES.BRANCHES_ADMIN} element={accessGatedPage(<BranchesAdminPage />, { permission: "Branches.View" })} />
              <Route path={ROUTES.GENERATION_UNITS_ADMIN} element={accessGatedPage(<GenerationUnitsAdminPage />, { permission: "Compliance.Manage", feature: FEATURE_ZATCA_PHASE2 })} />
              <Route path={ROUTES.COMPANY_COMPLIANCE_SETTINGS} element={accessGatedPage(<CompanyComplianceSettingsPage />, { permission: "Compliance.Manage", feature: FEATURE_ZATCA_PHASE2 })} />
              <Route path={ROUTES.COMPLIANCE_MONITORING} element={accessGatedPage(<ComplianceMonitoringPage />, { permission: "Compliance.Manage", feature: FEATURE_ZATCA_PHASE2 })} />
              <Route path={ROUTES.COMPANY_PROFILE} element={accessGatedPage(<CompanyProfilePage />, { permission: "CompanyProfile.View" })} />
              <Route path={ROUTES.COMPANY_PROFILE_AMENDMENTS} element={protectedPage(<CompanyProfileAmendmentsPage />)} />
              <Route path={ROUTES.COMPANY_PROFILE_AMENDMENT_DETAILS} element={protectedPage(<CompanyProfileAmendmentDetailsPage />)} />
              <Route path={ROUTES.RESTAURANT_ADMIN} element={accessGatedPage(<RestaurantAdminPage />, { permission: "Restaurant.Manage", entitlement: ENTITLEMENT_RESTAURANT })} />
              <Route path={ROUTES.RESTAURANT_FLOOR} element={accessGatedPage(<RestaurantFloorPage />, { permission: RESTAURANT_VIEW_PERMISSION, entitlement: ENTITLEMENT_RESTAURANT })} />
              <Route path={ROUTES.RESTAURANT_RESERVATIONS} element={accessGatedPage(<RestaurantReservationsPage />, { feature: FEATURE_RESTAURANT_RESERVATIONS, permission: RESTAURANT_VIEW_PERMISSION, entitlement: ENTITLEMENT_RESTAURANT })} />
              <Route path={ROUTES.KITCHEN} element={accessGatedPage(<KitchenPage />, { permission: KITCHEN_VIEW_PERMISSION, entitlement: ENTITLEMENT_RESTAURANT_KITCHEN })} />
              <Route path={ROUTES.KITCHEN_ADMIN} element={accessGatedPage(<KitchenAdminPage />, { permission: "Kitchen.Manage", entitlement: ENTITLEMENT_RESTAURANT_KITCHEN })} />
              <Route path={ROUTES.KITCHEN_ANALYTICS} element={accessGatedPage(<KitchenAnalyticsPage />, { feature: FEATURE_KITCHEN_ANALYTICS, permission: "Kitchen.Analytics", entitlement: ENTITLEMENT_RESTAURANT_KITCHEN })} />
              <Route path={ROUTES.SALES} element={accessGatedPage(<SalesPage />, { permission: SALES_ORDERS_VIEW_PERMISSION })} />
              <Route path={ROUTES.SALES_DISPLAYS} element={accessGatedPage(<DisplaysAdminPage />, { permission: "Displays.Manage", feature: FEATURE_SALES_DISPLAYS })} />
              <Route path={ROUTES.LOSS_PREVENTION} element={accessGatedPage(<LossPreventionPage />, { permission: "Reports.LossPrevention", feature: FEATURE_LOSS_PREVENTION })} />
              {/* The promo TV: never behind a sign-in (it pairs with a code and uses its own credential). */}
              <Route path={ROUTES.DISPLAY_SCREEN} element={<DisplayScreenPage />} />
              <Route path={ROUTES.SALES_ORDER_DETAILS} element={accessGatedPage(<SalesOrderDetailsPage />, { permission: SALES_ORDERS_VIEW_PERMISSION })} />
              <Route path={ROUTES.PURCHASES} element={accessGatedPage(<PurchasesPage />, { permission: "Purchases.View", entitlement: ENTITLEMENT_PROCUREMENT })} />
              <Route path={ROUTES.PURCHASE_ORDER_NEW} element={accessGatedPage(<PurchaseOrderEditorPage />, { permission: "Purchases.Manage", entitlement: ENTITLEMENT_PROCUREMENT })} />
              <Route path={ROUTES.PURCHASE_ORDER_EDIT} element={accessGatedPage(<PurchaseOrderEditorPage />, { permission: "Purchases.Manage", entitlement: ENTITLEMENT_PROCUREMENT })} />
              <Route path={ROUTES.PURCHASE_ORDER_DETAILS} element={accessGatedPage(<PurchaseOrderDetailsPage />, { permission: "Purchases.View", entitlement: ENTITLEMENT_PROCUREMENT })} />
              <Route path={ROUTES.DEVICES_OVERVIEW} element={accessGatedPage(<DeviceOverviewPage />, { permission: "Devices.View" })} />
              <Route path={ROUTES.DEVICES_LIST} element={accessGatedPage(<DevicesListPage />, { permission: "Devices.View" })} />
              <Route path={ROUTES.DEVICE_DETAILS} element={accessGatedPage(<DeviceDetailsPage />, { permission: "Devices.View" })} />
              <Route path={ROUTES.EDGE_AGENTS} element={accessGatedPage(<EdgeAgentsListPage />, { permission: "EdgeAgents.View" })} />
              <Route path={ROUTES.EDGE_AGENT_DETAILS} element={accessGatedPage(<EdgeAgentDetailsPage />, { permission: "EdgeAgents.View" })} />
              <Route path={ROUTES.DEVICE_DISCOVERY} element={accessGatedPage(<DeviceDiscoveryPage />, { feature: FEATURE_DEVICE_DISCOVERY, permissions: ["Devices.View", "EdgeAgents.View"], matchMode: "all" })} />
              <Route path={ROUTES.DEVICE_PRINTING} element={accessGatedPage(<DevicePrintingPage />, { permission: "Devices.View" })} />
              {/* NOBO Control Plane -- auth-only at the router level; PlatformAccessGate inside
                  each page independently checks platform staff status (section 14). */}
              <Route path={ROUTES.PLATFORM_OVERVIEW} element={protectedPage(<PlatformOverviewPage />)} />
              <Route path={ROUTES.PLATFORM_COMPANIES} element={protectedPage(<PlatformCompaniesPage />)} />
              <Route path={ROUTES.PLATFORM_COMPANY_DETAILS} element={protectedPage(<PlatformCompanyDetailsPage />)} />
              <Route path={ROUTES.PLATFORM_COMPANY_ENTITLEMENTS} element={protectedPage(<PlatformCompanyEntitlementsPage />)} />
              <Route path={ROUTES.PLATFORM_COMPANY_MODULES} element={protectedPage(<PlatformCompanyModulesPage />)} />
              <Route path={ROUTES.PLATFORM_FEATURES} element={protectedPage(<PlatformFeaturesPage />)} />
              <Route path={ROUTES.PLATFORM_COMPLIANCE_MONITORING} element={protectedPage(<PlatformComplianceMonitoringPage />)} />
              <Route path={ROUTES.PLATFORM_STAFF} element={protectedPage(<PlatformStaffPage />)} />
              <Route path={ROUTES.PLATFORM_REGISTRATIONS} element={protectedPage(<RegistrationsListPage />)} />
              <Route path={ROUTES.CRM_LEADS} element={featurePage(<CrmLeadsPage />, FEATURE_CRM)} />
              <Route path={ROUTES.CRM_DEALS} element={featurePage(<CrmDealsPage />, FEATURE_CRM)} />
              <Route path={ROUTES.CRM_REGISTRATION_PIPELINE} element={featurePage(<CrmRegistrationPipelinePage />, FEATURE_CRM)} />
              <Route path={ROUTES.CRM_ONBOARDING} element={featurePage(<CrmOnboardingPage />, FEATURE_CRM)} />
              <Route path={ROUTES.CRM_HEALTH} element={featurePage(<CrmHealthPage />, FEATURE_CRM)} />
              <Route path={ROUTES.CRM_SUBSCRIPTIONS} element={featurePage(<CrmSubscriptionsPage />, FEATURE_CRM)} />
              <Route path={ROUTES.CRM_UPSELL} element={featurePage(<CrmUpsellPage />, FEATURE_CRM)} />
              <Route path={ROUTES.CRM_SUPPORT} element={featurePage(<CrmSupportPage />, FEATURE_CRM)} />
              <Route path={ROUTES.PLATFORM_REGISTRATION_DETAILS} element={protectedPage(<RegistrationDetailsPage />)} />
              <Route path={ROUTES.INVENTORY} element={accessGatedPage(<InventoryPage />, { permissions: ["Inventory.View", "Inventory.Count", "Inventory.RecordWaste", "Inventory.Transfer"], entitlement: ENTITLEMENT_INVENTORY })} />
              <Route path={ROUTES.INVENTORY_COUNT_SHEET} element={accessGatedPage(<InventoryCountSheetPage />, { permission: "Inventory.Count", entitlement: ENTITLEMENT_INVENTORY })} />
              <Route path={ROUTES.INVENTORY_ANALYTICS} element={accessGatedPage(<InventoryAnalyticsPage />, { feature: FEATURE_INVENTORY_ANALYTICS, permission: "Inventory.Analytics", entitlement: ENTITLEMENT_INVENTORY })} />
              <Route path={ROUTES.INVENTORY_ADMIN} element={accessGatedPage(<InventoryAdminPage />, { permission: "Inventory.Configure", entitlement: ENTITLEMENT_INVENTORY })} />
              <Route path={ROUTES.CUSTOMERS} element={accessGatedPage(<CustomersPage />, { permission: CUSTOMERS_VIEW_PERMISSION })} />
              <Route path={ROUTES.SUPPLIERS} element={accessGatedPage(<SuppliersPage />, { permission: "Purchases.View", entitlement: ENTITLEMENT_PROCUREMENT })} />
              <Route path={ROUTES.ACCOUNTING} element={featurePage(<AccountingPage />, FEATURE_ACCOUNTING)} />
              <Route path={ROUTES.REPORTS} element={featurePage(<ReportsPage />, FEATURE_REPORTS)} />
              <Route path={ROUTES.PROJECTS} element={featurePage(<ProjectsPage />, FEATURE_PROJECTS)} />
              <Route path={ROUTES.HR} element={featurePage(<HRPage />, FEATURE_HR)} />
              <Route path={ROUTES.SETTINGS} element={protectedPage(<SettingsPage />)} />
              <Route path={ROUTES.USERS_ACCESS} element={accessGatedPage(<UsersAccessPage />, { permissions: ["Users.View", "Roles.View"] })} />
              <Route path={ROUTES.APPROVAL_POLICIES} element={accessGatedPage(<ApprovalPoliciesPage />, { permission: "Company.Manage" })} />
              <Route path={ROUTES.APPROVALS} element={accessGatedPage(<ApprovalsPage />, { permissions: ["Payments.Refund", "SalesOrders.ApplyDiscount"], entitlement: ENTITLEMENT_POS })} />
              <Route path={ROUTES.MORE} element={protectedPage(<MorePage />)} />
              <Route path={ROUTES.PROFILE} element={protectedPage(<ProfilePage />)} />
              <Route path={ROUTES.SUPPORT_ASSISTANT} element={featurePage(<SupportAssistantPage />, FEATURE_SUPPORT_ASSISTANT)} />
              <Route path={ROUTES.UI_KIT} element={protectedPage(<PlatformOwnerGate><Suspense fallback={null}><UiKitPage /></Suspense></PlatformOwnerGate>)} />
              <Route path={ROUTES.NOT_FOUND} element={<NotFound />} />
            </Routes>
            </AppErrorBoundary>
            <ShortcutHelpDialog />
          </div>
        </ShortcutProvider>
      </HashRouter>
    </AppProviders>
  );
}
