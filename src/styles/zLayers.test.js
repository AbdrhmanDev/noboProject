import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The stacking order is CSS, which jsdom does not lay out; these checks keep the scale and the sidebar rule
// that uses it from drifting. (The real overlap check -- every flyout item is on top of the POS floating
// button -- was done in the browser.)
const tokens = readFileSync("src/styles/tokens.css", "utf8");
const sidebar = readFileSync("src/styles/sidebar.css", "utf8");
const layer = (name) => Number(tokens.match(new RegExp("--z-" + name + ":[ ]*([0-9]+)"))?.[1]);

describe("z-index scale", () => {
  it("orders: sidebar < POS floating parts < raised sidebar (flyouts) < dialogs < mobile drawer", () => {
    const order = ["sidebar", "pos-fab", "pos-status-bar", "pos-sheet", "sidebar-raised", "modal", "pos-toast", "drawer"].map(layer);
    expect(order.every((value) => Number.isFinite(value))).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // the raised sidebar clears the POS bottom sheet's panel (95) too
    expect(layer("sidebar-raised")).toBeGreaterThan(95);
  });

  it("the sidebar uses the scale, and is raised while a flyout or tooltip shows (not the mobile drawer)", () => {
    expect(sidebar).toMatch(/\.nobo-sidebar \{[^}]*z-index: var\(--z-sidebar\);/);
    const raise = sidebar.match(/\.nobo-sidebar:not\(\.nobo-sidebar-drawer\):has\(([^)]*(?:\([^)]*\))?[^)]*)\)\s*\{\s*z-index: var\(--z-sidebar-raised\);/);
    expect(raise).not.toBeNull();
    expect(raise[1]).toContain(".nobo-sb-flyout");
    expect(raise[1]).toContain(".nobo-sb-item:hover");
  });

  it("the existing POS layers still carry the numbers the scale documents", () => {
    const read = (path) => readFileSync(`src/styles/${path}`, "utf8");
    expect(read("../features/pos/components/order/FloatingOrderButton.jsx")).toContain(`z-[${layer("pos-fab")}]`);
    expect(read("../features/pos/components/order/PosStatusBar.jsx")).toContain(`z-[${layer("pos-status-bar")}]`);
    expect(read("../features/pos/components/order/OrderBottomSheet.jsx")).toContain(`z-[${layer("pos-sheet")}]`);
  });
});
