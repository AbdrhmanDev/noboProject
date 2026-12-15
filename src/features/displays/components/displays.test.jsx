import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "ar" }),
}));

import { SlideEditor } from "./SlideEditor";
import { CountUp, DisplaySlide } from "./DisplayStage";
import { prefersReducedMotion } from "./displayContext";
import { comboInsteadOf, comboPriceNotInPos, newDraft, priceWarning, toInput } from "../utils/slideDraft";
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

  const best = (n) =>
    Array.from({ length: n }, (_, index) => ({
      rank: index + 1,
      productVariantId: `p${index + 1}`,
      name: ["Burger", "Fries", "Cola", "Shake", "Wings"][index],
      count: index === 1 ? null : 50 - index * 10,
      imageUrl: index === 0 ? "https://img.test/burger.jpg" : null,
      price: 25 - index,
    }));
  const bestSlide = { slideId: "b", type: "BestSellers", title: null, showCounter: true, windows: [] };

  it("best sellers: #1 is the hero with image, price and count; #2-#3 cards; #4-#5 rows; a count only where there is one", () => {
    const { container } = render(<DisplaySlide slide={bestSlide} counters={{ products: [], bestSellers: best(5) }} currencyCode="SAR" />);
    expect(container.textContent).toContain("الأكثر طلبًا اليوم");
    expect(container.querySelector(".dsp-best-head svg")).toBeTruthy(); // the drawn flame, no emoji
    const hero = container.querySelector(".dsp-best-hero");
    expect(hero.dataset.rank).toBe("1");
    expect(hero.textContent).toContain("#1");
    expect(hero.textContent).toContain("25.00 SAR");
    expect(hero.querySelector("img").getAttribute("src")).toBe("https://img.test/burger.jpg");
    expect(hero.querySelector("[data-counter]").getAttribute("data-counter")).toBe("50");
    expect([...container.querySelectorAll(".dsp-best-card")].map((card) => card.dataset.rank)).toEqual(["2", "3"]);
    expect([...container.querySelectorAll(".dsp-best-list li")].map((row) => row.dataset.rank)).toEqual(["4", "5"]);
    expect(container.querySelector('.dsp-best-card[data-rank="2"]').textContent).not.toContain("مرة"); // no count under the minimum
  });

  it("a product without an image gets the designed fallback (colour + initial), never an empty box", () => {
    const { container } = render(<DisplaySlide slide={bestSlide} counters={{ products: [], bestSellers: best(3) }} currencyCode="SAR" />);
    const fallbacks = [...container.querySelectorAll("[data-fallback]")];
    expect(fallbacks.map((tile) => tile.textContent)).toEqual(["F", "C"]);
    expect(fallbacks.every((tile) => /dsp-tone-(blue|pink|green|yellow)/.test(tile.className))).toBe(true);
    expect(container.querySelectorAll("img:not([src])")).toHaveLength(0);
  });

  it("one best seller: the hero alone", () => {
    const { container } = render(<DisplaySlide slide={bestSlide} counters={{ products: [], bestSellers: best(1) }} currencyCode="SAR" />);
    expect(container.querySelector(".dsp-best-solo")).toBeTruthy();
    expect(container.querySelectorAll(".dsp-best-card")).toHaveLength(0);
  });

  it("combo: its items, the price, and 'instead of' with the saving; a price text replaces both", () => {
    const combo = {
      slideId: "c", type: "Combo", title: "Family box", price: 29, insteadOf: 38, priceText: null, windows: [],
      components: [
        { productVariantId: "a", name: "Burger", imageUrl: null, posPrice: 25 },
        { productVariantId: "b", name: "Fries", imageUrl: null, posPrice: 8 },
        { productVariantId: "c", name: "Cola", imageUrl: null, posPrice: 5 },
      ],
    };
    const { container, rerender } = render(<DisplaySlide slide={combo} currencyCode="SAR" />);
    expect(container.querySelectorAll(".dsp-plate-wrap")).toHaveLength(3);
    expect(container.querySelectorAll(".dsp-plus")).toHaveLength(2);
    expect(container.querySelector("[data-price]").textContent).toBe("29.00 SAR");
    const instead = container.querySelector("[data-instead-of]");
    expect(instead.textContent).toContain("38.00 SAR");
    expect(instead.textContent).toContain("9.00 SAR"); // saves 38 - 29

    rerender(<DisplaySlide slide={{ ...combo, priceText: "2 بـ 50" }} currencyCode="SAR" />);
    expect(container.querySelector("[data-price]").textContent).toBe("2 بـ 50");
    expect(container.querySelector("[data-instead-of]")).toBeNull();
  });

  it("reduced motion (and no matchMedia): the counter shows its value at once", () => {
    expect(prefersReducedMotion()).toBe(true);
    window.matchMedia = vi.fn(() => ({ matches: false }));
    expect(prefersReducedMotion()).toBe(false);
    window.matchMedia = vi.fn(() => ({ matches: true }));
    const { container } = render(<CountUp value={42} />);
    expect(container.textContent).toBe("42");
    delete window.matchMedia;
  });
});

describe("combo and price-text warnings in the editor", () => {
  const items = [
    { productVariantId: "burger", name: "Burger", posPrice: 25, byWeight: false, hasImage: true },
    { productVariantId: "fries", name: "Fries", posPrice: 8, byWeight: false, hasImage: false },
    { productVariantId: "meal", name: "Burger meal", posPrice: 30, byWeight: false, hasImage: false },
  ];
  const ComboEditor = ({ draft }) => (
    <SlideEditor draft={draft} onChange={() => {}} products={items} currencyCode="SAR" customImagesAvailable={false} onUpload={() => {}} onDeleteImage={() => {}} />
  );

  it("a combo with its own price and no catalog product shows the strong red warning; linking the product removes it", () => {
    const draft = { ...newDraft("Combo"), titleAr: "Family box", priceOverride: "29", componentVariantIds: ["burger", "fries"] };
    const { rerender } = render(<ComboEditor draft={draft} />);
    const warning = screen.getByTestId("combo-price-warning");
    expect(warning.getAttribute("role")).toBe("alert");
    expect(warning.className).toContain("border-danger");
    expect(screen.getByTestId("combo-instead-of").textContent).toContain("33.00 SAR");
    expect(comboPriceNotInPos({ ...draft, priceOverride: "", priceText: "عرض خاص" })).toBe(true);

    rerender(<ComboEditor draft={{ ...draft, productVariantId: "meal", priceOverride: "" }} />);
    expect(screen.queryByTestId("combo-price-warning")).toBeNull();
    expect(comboInsteadOf({ ...draft, productVariantId: "meal", priceOverride: "" }, items)).toBe(33); // 25 + 8 > 30
  });

  it("a price as text shows the 'cashier charges the POS price' notice", () => {
    render(<ComboEditor draft={{ ...newDraft("Promo"), productVariantId: "burger", titleAr: "Two burgers", priceText: "2 بـ 45" }} />);
    expect(screen.getByTestId("price-text-notice").textContent).toContain("25.00 SAR");
    expect(toInput({ ...newDraft("Combo"), titleAr: "x", componentVariantIds: ["burger", "", "fries"] }).componentVariantIds).toEqual(["burger", "fries"]);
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
