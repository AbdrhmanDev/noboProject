import { httpClient } from "../../../shared/api/httpClient";
import type {
  ChangeKitchenStationStatusRequest,
  SetKitchenStationBranchDefaultRequest,
  KitchenStationDetails,
  KitchenStationFilters,
  KitchenStationListItem,
  KitchenReadyToday,
  KitchenTicketLifecycleResponse,
  OpenKitchenTicket,
  OperationalKitchenStation,
  ProductVariantKitchenRoute,
  SetProductVariantKitchenRouteRequest,
  SetProductVariantKitchenRouteResponse,
  UpdateKitchenStationRequest,
} from "../types/kitchen.types";

function kitchenBaseUrl(companyId: string, branchId: string) {
  return `/api/companies/${companyId}/branches/${branchId}/kitchen`;
}

function compactParams(filters: object) {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

export async function getOperationalKitchenStations(
  companyId: string,
  branchId: string,
) {
  const response = await httpClient.get<OperationalKitchenStation[]>(
    `${kitchenBaseUrl(companyId, branchId)}/stations`,
  );

  return response.data;
}

export async function getKitchenStations(
  companyId: string,
  branchId: string,
  filters: KitchenStationFilters = {},
) {
  const response = await httpClient.get<KitchenStationListItem[]>(
    `${kitchenBaseUrl(companyId, branchId)}/admin/stations`,
    {
      params: compactParams(filters),
    },
  );

  return response.data;
}

export async function getKitchenStationDetails(
  companyId: string,
  branchId: string,
  kitchenStationId: string,
) {
  const response = await httpClient.get<KitchenStationDetails>(
    `${kitchenBaseUrl(companyId, branchId)}/admin/stations/${kitchenStationId}`,
  );

  return response.data;
}

export async function createKitchenStation(
  companyId: string,
  branchId: string,
  payload: UpdateKitchenStationRequest,
) {
  const response = await httpClient.post<KitchenStationDetails>(
    `${kitchenBaseUrl(companyId, branchId)}/stations`,
    payload,
  );

  return response.data;
}

export async function updateKitchenStation(
  companyId: string,
  branchId: string,
  kitchenStationId: string,
  payload: UpdateKitchenStationRequest,
) {
  const response = await httpClient.put<KitchenStationDetails>(
    `${kitchenBaseUrl(companyId, branchId)}/admin/stations/${kitchenStationId}`,
    payload,
  );

  return response.data;
}

export async function changeKitchenStationStatus(
  companyId: string,
  branchId: string,
  kitchenStationId: string,
  payload: ChangeKitchenStationStatusRequest,
) {
  const response = await httpClient.put<KitchenStationDetails>(
    `${kitchenBaseUrl(companyId, branchId)}/admin/stations/${kitchenStationId}/status`,
    payload,
  );

  return response.data;
}

export async function setKitchenStationBranchDefault(
  companyId: string,
  branchId: string,
  kitchenStationId: string,
  payload: SetKitchenStationBranchDefaultRequest,
) {
  const response = await httpClient.put<KitchenStationDetails>(
    `${kitchenBaseUrl(companyId, branchId)}/admin/stations/${kitchenStationId}/branch-default`,
    payload,
  );

  return response.data;
}

export async function getProductVariantKitchenRoutes(
  companyId: string,
  branchId: string,
  productVariantId: string,
) {
  const response = await httpClient.get<ProductVariantKitchenRoute[]>(
    `${kitchenBaseUrl(companyId, branchId)}/routes/variants/${productVariantId}`,
  );

  return response.data;
}

export async function setProductVariantKitchenRoute(
  companyId: string,
  branchId: string,
  productVariantId: string,
  kitchenStationId: string,
  payload: SetProductVariantKitchenRouteRequest,
) {
  const response = await httpClient.put<SetProductVariantKitchenRouteResponse>(
    `${kitchenBaseUrl(companyId, branchId)}/routes/variants/${productVariantId}/stations/${kitchenStationId}`,
    payload,
  );

  return response.data;
}

export async function getOpenKitchenTickets(
  companyId: string,
  branchId: string,
  kitchenStationId: string,
) {
  const response = await httpClient.get<OpenKitchenTicket[]>(
    `${kitchenBaseUrl(companyId, branchId)}/stations/${kitchenStationId}/tickets/open`,
  );

  return response.data;
}

export async function startKitchenTicketPreparation(
  companyId: string,
  branchId: string,
  kitchenStationId: string,
  kitchenTicketId: string,
) {
  const response = await httpClient.post<KitchenTicketLifecycleResponse>(
    `${kitchenBaseUrl(companyId, branchId)}/stations/${kitchenStationId}/tickets/${kitchenTicketId}/start`,
  );

  return response.data;
}

// KDS Phase 2: tickets that reached Ready today (store-local day), total and per station.
export async function getKitchenReadyToday(companyId: string, branchId: string) {
  const response = await httpClient.get<KitchenReadyToday>(`${kitchenBaseUrl(companyId, branchId)}/ready-today`);
  return response.data;
}

// KDS Phase 1: Ready/Served tickets within the recall window, plus recent cancellations the kitchen had seen.
export async function getRecentKitchenTickets(
  companyId: string,
  branchId: string,
  kitchenStationId: string,
) {
  const response = await httpClient.get<OpenKitchenTicket[]>(
    `${kitchenBaseUrl(companyId, branchId)}/stations/${kitchenStationId}/tickets/recent`,
  );

  return response.data;
}

async function postTicketAction(
  companyId: string,
  branchId: string,
  kitchenStationId: string,
  kitchenTicketId: string,
  action: "accept" | "served" | "recall",
) {
  const response = await httpClient.post<KitchenTicketLifecycleResponse>(
    `${kitchenBaseUrl(companyId, branchId)}/stations/${kitchenStationId}/tickets/${kitchenTicketId}/${action}`,
  );

  return response.data;
}

// New -> Accepted (stations that require the accept step).
export const acceptKitchenTicket = (companyId: string, branchId: string, kitchenStationId: string, kitchenTicketId: string) =>
  postTicketAction(companyId, branchId, kitchenStationId, kitchenTicketId, "accept");

// Ready -> Served (kitchen, or a cashier/waiter with Pos.View).
export const markKitchenTicketServed = (companyId: string, branchId: string, kitchenStationId: string, kitchenTicketId: string) =>
  postTicketAction(companyId, branchId, kitchenStationId, kitchenTicketId, "served");

// Ready/Served -> Preparing within 30 minutes of Ready (kitchen only).
export const recallKitchenTicket = (companyId: string, branchId: string, kitchenStationId: string, kitchenTicketId: string) =>
  postTicketAction(companyId, branchId, kitchenStationId, kitchenTicketId, "recall");

export async function markKitchenTicketReady(
  companyId: string,
  branchId: string,
  kitchenStationId: string,
  kitchenTicketId: string,
) {
  const response = await httpClient.post<KitchenTicketLifecycleResponse>(
    `${kitchenBaseUrl(companyId, branchId)}/stations/${kitchenStationId}/tickets/${kitchenTicketId}/ready`,
  );

  return response.data;
}
