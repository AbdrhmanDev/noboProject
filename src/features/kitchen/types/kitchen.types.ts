// KDS Phase 1 added Accepted and Served: New -> (Accepted) -> Preparing -> Ready -> Served.
export type KitchenTicketStatus = "New" | "Accepted" | "Preparing" | "Ready" | "Served" | "Cancelled";

export type OperationalKitchenStation = {
  kitchenStationId: string;
  code: string;
  name: string;
  sortOrder: number;
  status: "Active";
  // KDS Phase 1: the station's workflow settings.
  requireAcceptStep?: boolean;
  targetPrepMinutes?: number;
};

export type OpenKitchenTicketRestaurantTable = {
  restaurantTableId: string;
  code: string;
  name: string | null;
};

export type OpenKitchenTicketUnitOfMeasure = {
  code: string;
  name: string;
  symbol: string;
};

export type OpenKitchenTicketItemModifier = {
  modifierGroupName: string;
  modifierOptionName: string;
};

export type OpenKitchenTicketItem = {
  kitchenTicketItemId: string;
  salesOrderLineId: string;
  lineNumber: number;
  productName: string;
  variantName: string;
  quantity: number;
  salesUnitOfMeasure: OpenKitchenTicketUnitOfMeasure;
  modifiers: OpenKitchenTicketItemModifier[];
  // The line's kitchen note as it was at confirm.
  kitchenNote?: string | null;
  note?: string | null;
};

export type OpenKitchenTicket = {
  kitchenTicketId: string;
  salesOrderId: string;
  status: KitchenTicketStatus;
  createdAtUtc: string;
  startedAtUtc: string | null;
  fulfillmentType: "DineIn" | "Takeaway" | "Delivery" | string;
  restaurantTable: OpenKitchenTicketRestaurantTable | null;
  items: OpenKitchenTicketItem[];
  // KDS Phase 1: ORD-123, the cashier's name and the order's kitchen note as it was at confirm.
  orderNumber?: string | null;
  createdByName?: string | null;
  kitchenNote?: string | null;
  acceptedAtUtc?: string | null;
  recallCount?: number;
  readyAtUtc?: string | null;
  servedAtUtc?: string | null;
  cancelledAtUtc?: string | null;
};

export type KitchenTicketLifecycleResponse = {
  kitchenTicketId: string;
  status: KitchenTicketStatus;
  startedAtUtc: string | null;
  startedByUserId: string | null;
  readyAtUtc: string | null;
  readyByUserId: string | null;
  wasAlreadyInState: boolean;
  acceptedAtUtc?: string | null;
  servedAtUtc?: string | null;
  recalledAtUtc?: string | null;
  recallCount?: number;
};

export type KitchenReadyToday = {
  localDate: string;
  total: number;
  stations: { kitchenStationId: string; count: number }[];
};

export type KitchenStationStatus = "Active" | "Suspended";

export type KitchenStationFilters = {
  status?: KitchenStationStatus | "";
  search?: string;
};

// Shape of a station as the API returns it (also the base of the list / details / update results).
export type KitchenStationBase = {
  kitchenStationId: string;
  branchId: string;
  code: string;
  name: string;
  sortOrder: number;
  status: KitchenStationStatus;
  createdAtUtc: string;
  requireAcceptStep?: boolean;
  targetPrepMinutes?: number;
  // The branch's default station: lines with no kitchen route print/show here.
  isBranchDefault?: boolean;
};

export type KitchenStationListItem = KitchenStationBase & {
  routeCount: number;
};

export type KitchenStationRouteSummary = {
  productVariantKitchenRouteId: string;
  productVariantId: string;
  productName: string;
  variantName: string;
  sku: string | null;
  isEnabled: boolean;
  sortOrder: number;
  createdAtUtc: string;
  updatedAtUtc: string;
};

export type KitchenStationDetails = KitchenStationBase & {
  routes: KitchenStationRouteSummary[];
};

export type UpdateKitchenStationRequest = {
  code: string;
  name: string;
  sortOrder: number;
  // Omit to keep the station's current value.
  requireAcceptStep?: boolean;
  targetPrepMinutes?: number;
};

export type ChangeKitchenStationStatusRequest = {
  status: KitchenStationStatus;
};

export type SetKitchenStationBranchDefaultRequest = {
  isDefault: boolean;
};

export type SetProductVariantKitchenRouteRequest = {
  isEnabled: boolean;
  sortOrder: number;
};

export type SetProductVariantKitchenRouteResponse = {
  productVariantKitchenRouteId: string;
  branchId: string;
  productVariantId: string;
  kitchenStationId: string;
  isEnabled: boolean;
  sortOrder: number;
  createdAtUtc: string;
  updatedAtUtc: string;
  wasCreated: boolean;
};

export type ProductVariantKitchenRoute = {
  productVariantKitchenRouteId: string;
  branchId: string;
  productVariantId: string;
  kitchenStationId: string;
  kitchenStationCode: string;
  kitchenStationName: string;
  kitchenStationStatus: KitchenStationStatus;
  isEnabled: boolean;
  sortOrder: number;
  createdAtUtc: string;
  updatedAtUtc: string;
};
