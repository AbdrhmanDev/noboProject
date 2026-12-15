import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const kitchen = vi.hoisted(() => ({
  kpis: { tickets: 3, onTimeRate: 0.5, p50TotalSeconds: 4500, late: 1 },
  previousKpis: { tickets: 2, onTimeRate: 0.4, p50TotalSeconds: 3000, late: 0 },
  insights: [],
}));

vi.mock("../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "ar" }) }));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal()),
  useQueries: ({ queries }) => queries.map(() => ({ data: kitchen })),
}));

import { KitchenBlock } from "./KitchenBlock";

afterEach(cleanup);

const span = { from: "2026-12-15", to: "2026-12-15" };
const pairs = () =>
  Object.fromEntries(
    [...document.querySelectorAll("[data-figure]")].map((figure) => [figure.dataset.figure, figure.querySelector("[data-figure-value]").textContent]),
  );

describe("KitchenBlock figures", () => {
  for (const dir of ["rtl", "ltr"]) {
    it(`each value sits under its own label (${dir})`, () => {
      document.documentElement.setAttribute("dir", dir);
      render(
        <MemoryRouter>
          <div dir={dir}>
            <KitchenBlock companyId="c1" branches={[{ branchId: "b1", name: "Main" }]} span={span} height={200} />
          </div>
        </MemoryRouter>,
      );
      // Label -> the value in the SAME figure box (label, value and change are one box, one start edge).
      expect(pairs()).toEqual({
        "dash.kitchen.tickets": "3",
        "dash.kitchen.onTime": "50%",
        "dash.kitchen.median": "75",
        "dash.kitchen.late": "1",
      });
      for (const figure of document.querySelectorAll("[data-figure]")) {
        const [label, value] = figure.children;
        expect(label.textContent).toBe(figure.dataset.figure);
        expect(value.contains(figure.querySelector("[data-figure-value]"))).toBe(true);
        // No BLOCK inside a figure may carry dir="ltr": it would align to the left in RTL, under the next label.
        expect(figure.querySelectorAll("div[dir='ltr']")).toHaveLength(0);
        expect(figure.querySelector("[data-figure-value]").tagName).toBe("SPAN");
      }
      document.documentElement.removeAttribute("dir");
    });
  }
});
