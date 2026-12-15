import { httpClient } from "../../../shared/api/httpClient";
import { env } from "../../../app/config/env";

// ---- shapes (mirror Nobo.Application.Sales.Displays) ----

export type DisplayWindow = { days: number; start: string; end: string };

export type DisplaySlideContent = {
  slideId: string;
  type: "Promo" | "Spotlight" | "BestSellers" | "Combo";
  durationSeconds: number;
  title: string | null;
  titleAlt: string | null;
  subtitle: string | null;
  subtitleAlt: string | null;
  price: number | null;
  imageUrl: string | null;
  productVariantId: string | null;
  showCounter: boolean;
  windows: DisplayWindow[];
  priceText?: string | null;
  insteadOf?: number | null;
  components?: { productVariantId: string; name: string; imageUrl: string | null; posPrice: number }[] | null;
};

export type DisplayContent = {
  displayId: string;
  name: string;
  orientation: "Landscape" | "Portrait";
  secondLanguage: string | null;
  counterMinimum: number;
  contentVersion: number;
  timeZone: string;
  currencyCode: string | null;
  serverTimeUtc: string;
  slides: DisplaySlideContent[];
};

export type DisplayCounters = {
  date: string;
  asOfUtc: string;
  products: { productVariantId: string; count: number }[];
  bestSellers: { rank: number; productVariantId: string; name: string; count: number | null; imageUrl?: string | null; price?: number | null }[];
};

export type DisplayScreenView = {
  displayId: string;
  branchId: string;
  name: string;
  status: "PendingPairing" | "Active" | "Revoked";
  orientation: "Landscape" | "Portrait";
  counterMinimum: number;
  secondLanguage: string | null;
  pairedAtUtc: string | null;
  revokedAtUtc: string | null;
  lastSeenAtUtc: string | null;
  online: boolean;
  slideCount: number;
  contentVersion: number;
};

export type DisplaySlideAdmin = {
  slideId: string;
  sortOrder: number;
  type: DisplaySlideContent["type"];
  enabled: boolean;
  productVariantId: string | null;
  productName: string | null;
  posPrice: number | null;
  byWeight: boolean;
  titleAr: string | null;
  titleAlt: string | null;
  subtitleAr: string | null;
  subtitleAlt: string | null;
  priceOverride: number | null;
  imageSource: "None" | "Product" | "Custom";
  hasCustomImage: boolean;
  imageUrl: string | null;
  durationSeconds: number;
  showCounter: boolean;
  windows: DisplayWindow[];
  warnings: string[];
  priceText?: string | null;
  components?: { productVariantId: string; name: string | null; posPrice: number | null; sold: boolean }[] | null;
  insteadOf?: number | null;
};

export type DisplaySlides = {
  displayId: string;
  contentVersion: number;
  customImagesAvailable: boolean;
  currencyCode: string | null;
  slides: DisplaySlideAdmin[];
};

export type DisplaySlideInput = {
  slideId: string | null;
  type: DisplaySlideContent["type"];
  enabled: boolean;
  productVariantId: string | null;
  titleAr: string | null;
  titleAlt: string | null;
  subtitleAr: string | null;
  subtitleAlt: string | null;
  priceOverride: number | null;
  imageSource: DisplaySlideAdmin["imageSource"];
  durationSeconds: number;
  showCounter: boolean;
  windows: DisplayWindow[];
  priceText: string | null;
  componentVariantIds: string[];
};

export type DisplayProductOption = { productVariantId: string; name: string; posPrice: number; byWeight: boolean; hasImage: boolean };

export type DisplayProductOptions = { currencyCode: string | null; products: DisplayProductOption[] };

export type DisplayPreview = { content: DisplayContent; counters: DisplayCounters };

// ---- admin (signed-in user) ----

const base = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/displays`;

export const displaysAdminApi = {
  products: async (companyId: string, branchId: string) => (await httpClient.get<DisplayProductOptions>(`${base(companyId, branchId)}/products`)).data,
  list: async (companyId: string, branchId: string) => (await httpClient.get<DisplayScreenView[]>(base(companyId, branchId))).data,
  create: async (companyId: string, branchId: string, name: string) =>
    (await httpClient.post<DisplayScreenView>(base(companyId, branchId), { name })).data,
  update: async (companyId: string, branchId: string, displayId: string, body: { name: string; orientation: string; counterMinimum: number; secondLanguage: string | null }) =>
    (await httpClient.put<DisplayScreenView>(`${base(companyId, branchId)}/${displayId}`, body)).data,
  pair: async (companyId: string, branchId: string, displayId: string, code: string) =>
    (await httpClient.post<DisplayScreenView>(`${base(companyId, branchId)}/${displayId}/pair`, { code })).data,
  revoke: async (companyId: string, branchId: string, displayId: string) =>
    (await httpClient.post<DisplayScreenView>(`${base(companyId, branchId)}/${displayId}/revoke`)).data,
  slides: async (companyId: string, branchId: string, displayId: string) =>
    (await httpClient.get<DisplaySlides>(`${base(companyId, branchId)}/${displayId}/slides`)).data,
  replaceSlides: async (companyId: string, branchId: string, displayId: string, expectedVersion: number, slides: DisplaySlideInput[]) =>
    (await httpClient.put<DisplaySlides>(`${base(companyId, branchId)}/${displayId}/slides`, { expectedVersion, slides })).data,
  copySlides: async (companyId: string, branchId: string, displayId: string, sourceDisplayId: string) =>
    (await httpClient.post<DisplaySlides>(`${base(companyId, branchId)}/${displayId}/slides/copy`, { sourceDisplayId })).data,
  uploadImage: async (companyId: string, branchId: string, displayId: string, slideId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return (await httpClient.post<DisplaySlides>(`${base(companyId, branchId)}/${displayId}/slides/${slideId}/image`, form)).data;
  },
  deleteImage: async (companyId: string, branchId: string, displayId: string, slideId: string) =>
    (await httpClient.delete<DisplaySlides>(`${base(companyId, branchId)}/${displayId}/slides/${slideId}/image`)).data,
  preview: async (companyId: string, branchId: string, displayId: string) =>
    (await httpClient.get<DisplayPreview>(`${base(companyId, branchId)}/${displayId}/preview`)).data,
  // Images behind the user's own session (the preview): read as a blob so the auth header goes with it.
  imageBlob: async (path: string) => (await httpClient.get<Blob>(path, { responseType: "blob" })).data,
};

// ---- the TV (no user session: its own bearer credential, plain fetch, never the app's refresh logic) ----

export class DisplayHttpError extends Error {
  status: number;
  code: string | null;
  constructor(status: number, code: string | null) {
    super(`HTTP ${status}${code ? ` ${code}` : ""}`);
    this.status = status;
    this.code = code;
  }
}

async function deviceFetch(path: string, init: RequestInit = {}, credential?: string | null) {
  const headers = new Headers(init.headers);
  if (credential) headers.set("Authorization", `Bearer ${credential}`);
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`${env.apiBaseUrl}${path}`, { ...init, headers, credentials: "omit", cache: "no-store" });
  if (!response.ok && response.status !== 304) {
    let code: string | null = null;
    try {
      const body = await response.json();
      code = body?.errors?.[0]?.code ?? body?.code ?? null;
    } catch {
      /* no body */
    }
    throw new DisplayHttpError(response.status, code);
  }
  return response;
}

export const displayDeviceApi = {
  startPairing: async () => (await (await deviceFetch("/api/display/pairing", { method: "POST" })).json()) as {
    pairingId: string;
    code: string;
    secret: string;
    expiresAtUtc: string;
  },
  pollPairing: async (pairingId: string, secret: string) =>
    (await (await deviceFetch(`/api/display/pairing/${pairingId}/poll`, { method: "POST", body: JSON.stringify({ secret }) })).json()) as {
      status: "Pending" | "Paired" | "Expired";
      displayId: string | null;
    },
  /** null = unchanged since `etag` (304). */
  content: async (credential: string, etag: string | null) => {
    const response = await deviceFetch("/api/display/content", { headers: etag ? { "If-None-Match": etag } : {} }, credential);
    if (response.status === 304) return null;
    return { content: (await response.json()) as DisplayContent, etag: response.headers.get("ETag") };
  },
  counters: async (credential: string) => (await (await deviceFetch("/api/display/counters", {}, credential)).json()) as DisplayCounters,
  image: async (credential: string, path: string) => (await deviceFetch(path, {}, credential)).blob(),
};
