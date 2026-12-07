import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { msToNextMinute } from "./dateLine";

export const FLYOUT_OPEN_DELAY_MS = 150;
export const FLYOUT_CLOSE_DELAY_MS = 220;

// One flyout at a time, with hover intent: a pointer resting on an entry opens it after a short delay; leaving
// starts a short close delay that entering the flyout (or the entry again) cancels, so crossing the few
// pixels between them never closes it. Clicks and the keyboard open at once.
// state: { id, via: "hover" | "click" | "keyboard" } | null
export function useFlyout() {
  const [open, setOpen] = useState(null);
  const openTimer = useRef(null);
  const closeTimer = useRef(null);

  const cancelOpen = useCallback(() => {
    clearTimeout(openTimer.current);
    openTimer.current = null;
  }, []);
  const cancelClose = useCallback(() => {
    clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);

  const show = useCallback(
    (id, via) => {
      cancelOpen();
      cancelClose();
      setOpen({ id, via });
    },
    [cancelOpen, cancelClose],
  );
  const close = useCallback(() => {
    cancelOpen();
    cancelClose();
    setOpen(null);
  }, [cancelOpen, cancelClose]);

  const hoverEntry = useCallback(
    (id) => {
      cancelClose();
      cancelOpen();
      openTimer.current = setTimeout(() => setOpen((current) => (current?.id === id ? current : { id, via: "hover" })), FLYOUT_OPEN_DELAY_MS);
    },
    [cancelOpen, cancelClose],
  );
  const leave = useCallback(() => {
    cancelOpen();
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(null), FLYOUT_CLOSE_DELAY_MS);
  }, [cancelOpen, cancelClose]);
  const hoverPanel = cancelClose;

  // A click opens; a second click on an entry that a click (or the keyboard) opened closes it. A click on an
  // entry that hover already opened keeps it open -- the pointer was on its way to the panel.
  const toggle = useCallback(
    (id, via) => {
      cancelOpen();
      cancelClose();
      setOpen((current) => (current?.id === id && current.via !== "hover" ? null : { id, via }));
    },
    [cancelOpen, cancelClose],
  );

  useEffect(() => () => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  }, []);

  return { open, show, close, toggle, hoverEntry, hoverPanel, leave };
}

// Headings never make the sidebar scroll. Level 0: headings as text. If the entries then do not fit, level 1:
// headings become thin dividers. If they still do not fit, level 2: tighter rows. The level is written on the
// element (data-fit) straight after layout and on every resize, so nothing is painted in a state that scrolls.
export function useFitLevel(ref, deps) {
  const measure = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    for (const level of ["0", "1", "2"]) {
      element.dataset.fit = level;
      if (element.scrollHeight <= element.clientHeight) break;
    }
  }, [ref]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(measure, deps);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, measure]);
}

// The current time, refreshed when the minute changes.
export function useMinuteClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer;
    const tick = () => {
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, msToNextMinute(current) + 50);
    };
    timer = setTimeout(tick, msToNextMinute(new Date()) + 50);
    return () => clearTimeout(timer);
  }, []);
  return now;
}
