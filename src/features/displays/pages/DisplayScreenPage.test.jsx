import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ content: vi.fn(), counters: vi.fn(), startPairing: vi.fn(), pollPairing: vi.fn(), image: vi.fn() }));

vi.mock("../api/displaysApi", async (importOriginal) => ({ ...(await importOriginal()), displayDeviceApi: api }));
vi.mock("../../../app/config/env", () => ({ env: { apiBaseUrl: "http://api.test" } }));

import DisplayScreenPage, { CACHE_KEY, CREDENTIAL_KEY } from "./DisplayScreenPage";
import { DisplayHttpError } from "../api/displaysApi";

const content = {
  displayId: "d1", name: "Hall", orientation: "Landscape", secondLanguage: null, counterMinimum: 10, contentVersion: 3,
  timeZone: "Asia/Riyadh", currencyCode: "SAR", serverTimeUtc: new Date().toISOString(),
  slides: [{ slideId: "s1", type: "Promo", durationSeconds: 10, title: "Combo deal", titleAlt: null, subtitle: null, subtitleAlt: null, price: 29, imageUrl: null, productVariantId: null, showCounter: false, windows: [] }],
};

beforeEach(() => {
  localStorage.clear();
  Object.values(api).forEach((fn) => fn.mockReset());
  api.startPairing.mockResolvedValue({ pairingId: "p1", code: "ABC234", secret: "s3cret", expiresAtUtc: new Date().toISOString() });
  api.pollPairing.mockResolvedValue({ status: "Pending", displayId: null });
});
afterEach(cleanup);

describe("the TV page", () => {
  it("with no credential it shows a pairing code", async () => {
    render(<DisplayScreenPage />);
    await waitFor(() => expect(screen.getByTestId("display-pairing").textContent).toContain("ABC234"));
    expect(api.content).not.toHaveBeenCalled();
  });

  it("paired: shows its content, keeps it for offline use", async () => {
    localStorage.setItem(CREDENTIAL_KEY, "cred");
    api.content.mockResolvedValue({ content, etag: '"e1"' });
    api.counters.mockResolvedValue({ products: [], bestSellers: [] });
    render(<DisplayScreenPage />);
    await waitFor(() => expect(screen.getByText("Combo deal")).toBeTruthy());
    expect(api.content).toHaveBeenCalledWith("cred", null);
    expect(JSON.parse(localStorage.getItem(CACHE_KEY)).etag).toBe('"e1"');
    expect(screen.queryByTestId("display-offline")).toBeNull();
  });

  it("offline: keeps showing the last content with the small offline dot", async () => {
    localStorage.setItem(CREDENTIAL_KEY, "cred");
    localStorage.setItem(CACHE_KEY, JSON.stringify({ content, counters: null, etag: '"e1"' }));
    api.content.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<DisplayScreenPage />);
    expect(screen.getByText("Combo deal")).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("display-offline")).toBeTruthy());
    expect(screen.getByText("Combo deal")).toBeTruthy();
  });

  it("revoked (401): forgets the credential and its content, back to pairing", async () => {
    localStorage.setItem(CREDENTIAL_KEY, "cred");
    localStorage.setItem(CACHE_KEY, JSON.stringify({ content, counters: null, etag: null }));
    api.content.mockRejectedValue(new DisplayHttpError(401, "DisplayScreen.AuthenticationInvalid"));
    render(<DisplayScreenPage />);
    await waitFor(() => expect(screen.getByTestId("display-pairing")).toBeTruthy());
    expect(localStorage.getItem(CREDENTIAL_KEY)).toBeNull();
    expect(localStorage.getItem(CACHE_KEY)).toBeNull();
  });
});
