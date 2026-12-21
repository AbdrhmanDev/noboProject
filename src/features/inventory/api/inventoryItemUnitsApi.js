import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";

// Inventory Phase 3: an item's purchase units (a carton = 24 cans). Read with Inventory.View, Purchases.Manage or Inventory.Count;
// changed with Inventory.Configure.
const base = (companyId, itemId) => `/api/companies/${companyId}/inventory/items/${itemId}/units`;

export const inventoryItemUnitsApi = {
  list: async (companyId, itemId) => (await httpClient.get(base(companyId, itemId))).data,
  save: async (companyId, itemId, unitId, body) =>
    (unitId ? await httpClient.put(`${base(companyId, itemId)}/${unitId}`, body) : await httpClient.post(base(companyId, itemId), body)).data,
  setActive: async (companyId, itemId, unitId, active) => (await httpClient.post(`${base(companyId, itemId)}/${unitId}/${active ? "activate" : "deactivate"}`)).data,
  remove: async (companyId, itemId, unitId) => (await httpClient.delete(`${base(companyId, itemId)}/${unitId}`)).data,
};

const key = (companyId, itemId) => ["inventory", companyId || "", "item-units", itemId || ""];

export function useItemUnits(companyId, itemId, enabled = true) {
  return useQuery({
    queryKey: key(companyId, itemId),
    queryFn: () => inventoryItemUnitsApi.list(companyId, itemId),
    enabled: Boolean(companyId && itemId) && enabled,
  });
}

/** The units of several items at once (a purchase order's lines): { [itemId]: unitsResult }. */
export function useItemUnitsFor(companyId, itemIds, enabled = true) {
  const ids = [...new Set((itemIds || []).filter(Boolean))];
  const queries = useQueries({
    queries: ids.map((itemId) => ({
      queryKey: key(companyId, itemId),
      queryFn: () => inventoryItemUnitsApi.list(companyId, itemId),
      enabled: Boolean(companyId) && enabled,
    })),
  });
  const byItem = {};
  ids.forEach((itemId, index) => {
    if (queries[index]?.data) byItem[itemId] = queries[index].data;
  });
  return byItem;
}

export function useItemUnitMutations(companyId, itemId) {
  const queryClient = useQueryClient();
  const onSuccess = (data) => queryClient.setQueryData(key(companyId, itemId), data);
  return {
    save: useMutation({ mutationFn: ({ unitId, body }) => inventoryItemUnitsApi.save(companyId, itemId, unitId, body), onSuccess }),
    setActive: useMutation({ mutationFn: ({ unitId, active }) => inventoryItemUnitsApi.setActive(companyId, itemId, unitId, active), onSuccess }),
    remove: useMutation({ mutationFn: ({ unitId }) => inventoryItemUnitsApi.remove(companyId, itemId, unitId), onSuccess }),
  };
}
