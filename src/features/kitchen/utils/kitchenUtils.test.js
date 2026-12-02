import { describe, expect, it, vi, afterEach } from "vitest";
import { columnLayout, fitCard, packBoard } from "./packBoard";
import { shortOrderNumber, variantSuffix } from "./kitchenText";
import { ticketCountdown } from "./countdown";
import { LATE_REPEAT_MS, MUTE_MS, initialAlarmState, nextLateAlarm } from "./alarmSchedule";

// KDS Phase 2: the board packs real (measured) card heights into columns and pages so nothing ever
// scrolls; the card trims redundant variant names; the timer counts down and turns late; the late
// alarm rings once, repeats every 2 minutes, respects the 5-minute mute.

const columnHeights = (page) => page.map((column) => column.reduce((sum, card, i) => sum + card.height + (i ? 8 : 0), 0));

describe("packBoard", () => {
  const keys = (pages) => pages.map((page) => page.map((column) => column.map((card) => card.key)));
  // every ticket on an earlier page is older than every ticket on a later page, and each page holds a
  // contiguous run of the oldest-first list
  const expectOrderPreserved = (pages, entries) => {
    const flat = pages.map((page) => page.flat().map((card) => card.key));
    expect(flat.flat().slice().sort()).toEqual(entries.map((entry) => entry.key).slice().sort());   // none lost
    let next = 0;
    for (const pageKeys of flat) {
      const expected = entries.slice(next, next + pageKeys.length).map((entry) => entry.key);
      expect(pageKeys.slice().sort()).toEqual(expected.slice().sort());
      next += pageKeys.length;
    }
  };

  it("3 tickets on 3 columns: one card per column, oldest in the first column (rightmost in RTL)", () => {
    const entries = [200, 120, 260].map((height, i) => ({ key: `t${i}`, height }));
    expect(keys(packBoard(entries, { columns: 3, columnHeight: 600, gap: 8 }))).toEqual([[["t0"], ["t1"], ["t2"]]]);
  });

  it("puts each card into the currently shortest column (ties: the first)", () => {
    const entries = [100, 300, 100, 100, 50].map((height, i) => ({ key: `t${i}`, height }));
    // t0 -> c0 (100); t1 -> c1 (300); t2 -> c0 (200); t3 -> c0 (300); tie 300/300 -> c0; t4 -> c0 (350)
    expect(keys(packBoard(entries, { columns: 2, columnHeight: 400, gap: 0 }))).toEqual([[["t0", "t2", "t3", "t4"], ["t1"]]]);
    expectOrderPreserved(packBoard(entries, { columns: 2, columnHeight: 400, gap: 0 }), entries);
  });

  it("ends a page when the next card fits in no column", () => {
    const entries = [300, 300, 300, 100].map((height, i) => ({ key: `t${i}`, height }));
    const pages = packBoard(entries, { columns: 2, columnHeight: 400, gap: 8 });
    expect(keys(pages)).toEqual([[["t0"], ["t1"]], [["t2"], ["t3"]]]);
    pages.forEach((page) => columnHeights(page).forEach((h) => expect(h).toBeLessThanOrEqual(400)));
  });

  it("never lets a column overflow, whatever the sizes", () => {
    const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const next = random(42);
    for (let run = 0; run < 50; run++) {
      const entries = Array.from({ length: 30 }, (_, i) => {
        const items = Array.from({ length: 1 + Math.floor(next() * 12) }, () => 30 + Math.floor(next() * 30));
        return { key: `k${i}`, height: 120 + items.reduce((a, b) => a + b, 0), itemHeights: items, moreHeight: 24 };
      });
      const columnHeight = 300 + Math.floor(next() * 500);
      const pages = packBoard(entries, { columns: 1 + Math.floor(next() * 6), columnHeight, gap: 8 });
      pages.forEach((page) => columnHeights(page).forEach((h) => expect(h).toBeLessThanOrEqual(columnHeight)));
      expectOrderPreserved(pages, entries);   // order kept, none lost
    }
  });

  it("cuts a card taller than a column to the items that fit plus '+N more'", () => {
    const entry = { key: "big", height: 100 + 10 * 40, itemHeights: Array(10).fill(40), moreHeight: 20 };
    expect(fitCard(entry, 300)).toEqual({ height: 280, shown: 4, hidden: 6 });   // 100 fixed + 20 more + 4 x 40
    expect(fitCard({ key: "s", height: 180, itemHeights: [40, 40], moreHeight: 20 }, 300)).toEqual({ height: 180, shown: 2, hidden: 0 });
  });

  it("counts the columns from the screen width (min ~240px)", () => {
    expect(columnLayout(1896, 240, 10).columns).toBe(7);
    expect(columnLayout(1342, 240, 10).columns).toBe(5);
    expect(columnLayout(200, 240, 10)).toEqual({ columns: 1, columnWidth: 200 });
  });
});

describe("variantSuffix / shortOrderNumber", () => {
  it("shows the variant only when it adds information", () => {
    expect(variantSuffix("DEMO-Orange-Juice", "DEMO-Orange-Juice")).toBeNull();
    expect(variantSuffix("DEMO-Orange-Juice", "DEMO-Orange-Juice-Large")).toBe("Large");
    expect(variantSuffix("Burger", "Large Burger")).toBe("Large");
    expect(variantSuffix("Burger", "burger")).toBeNull();
    expect(variantSuffix("برجر لحم", "عادي")).toBe("عادي");
    expect(variantSuffix("برجر لحم", "برجر لحم دبل")).toBe("دبل");
    expect(variantSuffix("Cola", "")).toBeNull();
    expect(variantSuffix("Cola", "Standard")).toBeNull();   // a placeholder adds nothing
  });

  it("drops the ORD- prefix", () => {
    expect(shortOrderNumber("ORD-100241")).toBe("100241");
    expect(shortOrderNumber(null)).toBeNull();
  });
});

describe("ticketCountdown", () => {
  const created = "2026-12-02T12:00:00Z";
  const at = (iso) => Date.parse(iso);
  it("counts down from the station target, then +mm:ss when late", () => {
    expect(ticketCountdown(created, 15, at("2026-12-02T12:00:00Z"))).toMatchObject({ late: false, label: "15:00" });
    expect(ticketCountdown(created, 15, at("2026-12-02T12:14:30Z"))).toMatchObject({ late: false, label: "00:30" });
    expect(ticketCountdown(created, 15, at("2026-12-02T12:15:00Z"))).toMatchObject({ late: false, label: "00:00" });
    expect(ticketCountdown(created, 15, at("2026-12-02T12:15:01Z"))).toMatchObject({ late: true, label: "+00:01" });
    expect(ticketCountdown(created, 15, at("2026-12-02T13:20:05Z"))).toMatchObject({ late: true, label: "+1:05:05" });
    expect(ticketCountdown(created, 1, at("2026-12-02T12:02:00Z")).late).toBe(true);
  });
});

describe("late alarm schedule", () => {
  afterEach(() => vi.useRealTimers());

  it("rings once when a ticket turns late, repeats every 2 minutes, stops when none is late", () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse("2026-12-02T12:00:00Z"));
    let state = initialAlarmState;
    const rings = [];
    const tick = (lateIds, extra = {}) => {
      const result = nextLateAlarm(state, { lateIds, now: Date.now(), ...extra });
      state = result.state;
      if (result.ring) rings.push(Date.now());
      vi.advanceTimersByTime(1000);
    };

    tick([]);                       // nothing late
    tick(["a"]);                    // a crosses -> ring
    for (let i = 0; i < 60; i++) tick(["a"]);   // a minute later: no ring
    tick(["a", "b"]);               // b crosses -> ring
    expect(rings).toHaveLength(2);
    vi.advanceTimersByTime(LATE_REPEAT_MS);
    tick(["a", "b"]);               // 2 minutes after the last ring -> repeat
    expect(rings).toHaveLength(3);
    tick([]);                       // all ready
    vi.advanceTimersByTime(LATE_REPEAT_MS * 2);
    tick([]);
    expect(rings).toHaveLength(3);
  });

  it("stays silent while muted and repeats again after the mute ends", () => {
    let state = initialAlarmState;
    const start = Date.parse("2026-12-02T12:00:00Z");
    const mutedUntil = start + MUTE_MS;
    let result = nextLateAlarm(state, { lateIds: ["a"], now: start, mutedUntil });
    expect(result.ring).toBe(false);
    state = result.state;
    result = nextLateAlarm(state, { lateIds: ["a"], now: start + LATE_REPEAT_MS, mutedUntil });
    expect(result.ring).toBe(false);   // still muted
    state = result.state;
    result = nextLateAlarm(state, { lateIds: ["a"], now: mutedUntil + 1, mutedUntil });
    expect(result.ring).toBe(true);    // mute over, still late -> repeat
  });

  it("rings once for a cancellation the kitchen had seen", () => {
    const result = nextLateAlarm(initialAlarmState, { lateIds: [], newEvents: 1, now: 1 });
    expect(result.ring).toBe(true);
  });
});
