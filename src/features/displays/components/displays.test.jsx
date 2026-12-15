import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "ar" }),
}));

import { SlideEditor } from "./SlideEditor";
import { DisplaySlide } from "./DisplayStage";
import { newDraft, priceWarning, toInput } from "../utils/slideDraft";
import { getSalesDisplaysNavItems } from "../../../components/sidebar/navGroups";

afterEach(cleanup);

const products = [
  { productVariantId: "burger", name: "Burger", posPrice: 25, byWeight: false, hasImage: true },
  { productVariantId: "meat", name: "Minced meat", posPrice: 60, byWeight: true, hasImage: false },
];

function Editor({ draft, onChange = () => {} }) {
  return <SlideEditor draft={draft} onChange={onChange} products={products} currencyCode="SAR" customImagesAvailable={false} onUpload={() => {}} onDeleteImage={() => {}} />;
}

describe("price warning", () => {
  it("appears when the slide's price differs from the POS price, naming both, and goes away when they match", () => {
    const draft = { ...newDraft("Promo"), productVariantId: "burger", titleAr: "عرض البرجر", priceOverride: "19.99" };
    const { rerender } = render(<Editor draft={draft} />);
    const warning = screen.getByTestId("price-warning");
    expect(warning.getAttribute("role")).toBe("alert");
    expect(warning.textContent).toContain("displays.slide.priceWarning");
    expect(warning.textContent).toContain("25.00 SAR"); // what the cashier charges
    expect(warning.textContent).toContain("19.99 SAR"); // what the screen shows

    rerender(<Editor draft={{ ...draft, priceOverride: "25.00" }} />);
    expect(screen.queryByTestId("price-warning")).toBeNull();
    rerender(<Editor draft={{ ...draft, priceOverride: "" }} />);
    expect(screen.queryByTestId("price-warning")).toBeNull();
  });

  it("no product linked: nothing to compare with", () => {
    expect(priceWarning({ ...newDraft("Promo"), priceOverride: "10" }, null)).toBeNull();
    expect(priceWarning({ ...newDraft("Promo"), priceOverride: "24.999" }, products[0])).toBeNull(); // 25.00 at 2 decimals
  });

  it("typing a price updates the draft; a weighed spotlight explains there is no counter", () => {
    const onChange = vi.fn();
    render(<Editor draft={{ ...newDraft("Spotlight"), productVariantId: "meat" }} onChange={onChange} />);
    expect(screen.getByText("displays.slide.byWeight")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("displays.slide.price"), { target: { value: "55a" } });
    expect(onChange.mock.calls[0][0].priceOverride).toBe("55");
    expect(toInput({ ...newDraft("Promo"), titleAr: " x ", priceOverride: "" })).toMatchObject({ titleAr: "x", priceOverride: null, imageSource: "None" });
  });
});

describe("the slide on the screen", () => {
  const spotlight = { slideId: "s1", type: "Spotlight", title: "Burger", titleAlt: "Burger", price: 25, productVariantId: "burger", showCounter: true, imageUrl: null, windows: [] };

  it("shows the counter only when the server sent one, with the second-language line when set", () => {
    const { container, rerender } = render(<DisplaySlide slide={spotlight} counters={{ products: [{ productVariantId: "burger", count: 37 }] }} currencyCode="SAR" secondLanguage="en" />);
    expect(container.querySelector("[data-counter]").getAttribute("data-counter")).toBe("37");
    expect(container.textContent).toContain("اتطلب 37 مرة النهارده");
    expect(container.textContent).toContain("Ordered 37 times today");
    expect(container.textContent).toContain("25.00 SAR");

    rerender(<DisplaySlide slide={spotlight} counters={{ products: [] }} currencyCode="SAR" secondLanguage={null} />);
    expect(container.querySelector("[data-counter]")).toBeNull();
    expect(container.textContent).not.toContain("Ordered");
  });

  it("best sellers: ranks, and a count only where there is one", () => {
    const counters = { products: [], bestSellers: [{ rank: 1, productVariantId: "a", name: "Burger", count: 40 }, { rank: 2, productVariantId: "b", name: "Fries", count: null }] };
    const { container } = render(<DisplaySlide slide={{ slideId: "b", type: "BestSellers", title: null, showCounter: true, windows: [] }} counters={counters} currencyCode="SAR" />);
    expect([...container.querySelectorAll("li")].map((row) => row.textContent)).toEqual(["1Burger40 مرة", "2Fries"]);
  });
});

describe("sidebar entry", () => {
  const access = (permissions, features) => ({
    hasCompany: true,
    hasPermission: (permission) => permissions.includes(permission),
    featureOn: (code) => features.includes(code),
  });
  it("needs Displays.Manage AND the sales.displays flag", () => {
    expect(getSalesDisplaysNavItems(access(["Displays.Manage"], ["sales.displays"]))[0].visible).toBe(true);
    expect(getSalesDisplaysNavItems(access(["Displays.Manage"], []))[0].visible).toBe(false);
    expect(getSalesDisplaysNavItems(access([], ["sales.displays"]))[0].visible).toBe(false);
  });
});
