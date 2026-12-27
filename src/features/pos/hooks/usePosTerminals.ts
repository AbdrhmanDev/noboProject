import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createPosTerminal,
  getPosShiftDetails,
  getPosShifts,
  getPosTerminalDetails,
  getPosTerminals,
  getPosZReport,
  printPosZReport,
  updatePosTerminal,
} from "../api/posApi";
import type {
  CreatePosTerminalRequest,
  PosShiftHistoryFilters,
  PosTerminalFilters,
  UpdatePosTerminalRequest,
} from "../types/pos.types";

export const posQueryKeys = {
  all: ["pos"] as const,
  terminals: (
    companyId: string,
    branchId: string,
    filters: PosTerminalFilters = {},
  ) => ["pos", "terminals", companyId, branchId, filters] as const,
  terminal: (companyId: string, branchId: string, posTerminalId: string) =>
    ["pos", "terminal", companyId, branchId, posTerminalId] as const,
  openShift: (companyId: string, branchId: string, posTerminalId: string) =>
    ["pos", "open-shift", companyId, branchId, posTerminalId] as const,
  shifts: (
    companyId: string,
    branchId: string,
    filters: PosShiftHistoryFilters,
  ) => ["pos", "shifts", companyId, branchId, filters] as const,
  shiftDetails: (companyId: string, branchId: string, posShiftId: string) =>
    ["pos", "shift", companyId, branchId, posShiftId] as const,
  zReport: (companyId: string, branchId: string, posShiftId: string, language: string) =>
    ["pos", "z-report", companyId, branchId, posShiftId, language] as const,
};

export function isTerminalEnterable(status: string) {
  return status === "Active";
}

export function usePosTerminals(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  enabled = true,
  filters: PosTerminalFilters = {},
) {
  return useQuery({
    queryKey: posQueryKeys.terminals(companyId || "", branchId || "", filters),
    queryFn: () =>
      getPosTerminals(companyId as string, branchId as string, filters),
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
  });
}

export function usePosTerminalDetails(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  posTerminalId: string | null | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: posQueryKeys.terminal(
      companyId || "",
      branchId || "",
      posTerminalId || "",
    ),
    queryFn: () =>
      getPosTerminalDetails(
        companyId as string,
        branchId as string,
        posTerminalId as string,
      ),
    enabled: Boolean(companyId) && Boolean(branchId) && Boolean(posTerminalId) && enabled,
  });
}

export function usePosShifts(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  filters: PosShiftHistoryFilters,
  enabled = true,
) {
  return useQuery({
    queryKey: posQueryKeys.shifts(companyId || "", branchId || "", filters),
    queryFn: () => getPosShifts(companyId as string, branchId as string, filters),
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
  });
}

export function usePosShiftDetails(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  posShiftId: string | null | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: posQueryKeys.shiftDetails(
      companyId || "",
      branchId || "",
      posShiftId || "",
    ),
    queryFn: () =>
      getPosShiftDetails(
        companyId as string,
        branchId as string,
        posShiftId as string,
      ),
    enabled: Boolean(companyId) && Boolean(branchId) && Boolean(posShiftId) && enabled,
  });
}

// Z report (owner decisions 2026-12-27): the shift report as the printer gets it. Always fresh: an open shift's X report changes with
// every sale, and a reprint prints its own print time.
export function usePosZReport(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  posShiftId: string | null | undefined,
  language: string,
) {
  return useQuery({
    queryKey: posQueryKeys.zReport(companyId || "", branchId || "", posShiftId || "", language),
    queryFn: () => getPosZReport(companyId as string, branchId as string, posShiftId as string, language),
    enabled: Boolean(companyId) && Boolean(branchId) && Boolean(posShiftId),
    staleTime: 0,
    gcTime: 0,
  });
}

export function usePrintPosZReport(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  posShiftId: string | null | undefined,
) {
  return useMutation({
    mutationFn: (options: { deviceId?: string | null; language: string }) =>
      printPosZReport(companyId as string, branchId as string, posShiftId as string, options),
  });
}

export function useCreatePosTerminal(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreatePosTerminalRequest) =>
      createPosTerminal(companyId as string, branchId as string, payload),
    onSuccess: () => {
      if (!companyId || !branchId) return;

      queryClient.invalidateQueries({
        queryKey: ["pos", "terminals", companyId, branchId],
      });
    },
  });
}

export function useUpdatePosTerminal(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  posTerminalId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdatePosTerminalRequest) =>
      updatePosTerminal(
        companyId as string,
        branchId as string,
        posTerminalId as string,
        payload,
      ),
    onSuccess: () => {
      if (!companyId || !branchId) return;

      queryClient.invalidateQueries({
        queryKey: ["pos", "terminals", companyId, branchId],
      });

      if (posTerminalId) {
        queryClient.invalidateQueries({
          queryKey: posQueryKeys.terminal(companyId, branchId, posTerminalId),
        });
        queryClient.invalidateQueries({
          queryKey: posQueryKeys.openShift(companyId, branchId, posTerminalId),
        });
      }
    },
  });
}
