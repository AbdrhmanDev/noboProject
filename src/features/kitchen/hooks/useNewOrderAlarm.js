import { useEffect, useRef, useState } from "react";

// The alarm rings while a new order is still waiting to be started, for at most this long.
const RING_FOR_MS = 30 * 1000;
const RING_EVERY_MS = 2500;
// A new order keeps its blue frame until it is started, or for this long.
const FRESH_FOR_MS = 2 * 60 * 1000;

// A short two-note bell, made with Web Audio (no sound file to load).
function ring(context) {
  const start = context.currentTime;
  [
    [988, 0],
    [1319, 0.18],
  ].forEach(([frequency, offset]) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.5, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.9);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + 1);
  });
}

/**
 * New-order alarm for the kitchen board. Orders already open when the board first loads are not
 * "new"; any order that shows up after that rings a bell (repeating) until it is started or 30
 * seconds pass, and is reported in `freshIds` (blue frame) until it is started or 2 minutes pass.
 *
 * Browsers only allow sound after the page has been touched once, so the first tap or key press
 * anywhere unlocks it; `soundReady` is false until then (the board shows a hint).
 *
 * `tickets` are the open tickets (with their current status), `isLoaded` is true once the first
 * load finished, `now` is the board's ticking clock (ms).
 */
export function useNewOrderAlarm(tickets, isLoaded, now) {
  const contextRef = useRef(null);
  const [soundReady, setSoundReady] = useState(false);
  // { ids: ids seen so far (null until the first load), arrivals: id -> when it showed up }
  const [seen, setSeen] = useState({ ids: null, arrivals: new Map() });

  // Adjust during render (no effect): record which tickets are new since the last look.
  if (isLoaded) {
    const unseen = tickets.filter((ticket) => !seen.ids?.has(ticket.kitchenTicketId));
    if (seen.ids === null || unseen.length) {
      const arrivals = new Map(seen.arrivals);
      if (seen.ids !== null) unseen.forEach((ticket) => arrivals.set(ticket.kitchenTicketId, now));
      const ids = new Set(seen.ids ?? []);
      tickets.forEach((ticket) => ids.add(ticket.kitchenTicketId));
      setSeen({ ids, arrivals });
    }
  }

  const freshIds = new Set();
  let ringing = false;
  for (const ticket of tickets) {
    const arrivedAt = seen.arrivals.get(ticket.kitchenTicketId);
    if (arrivedAt === undefined || ticket.status !== "New") continue;
    if (now - arrivedAt < FRESH_FOR_MS) freshIds.add(ticket.kitchenTicketId);
    if (now - arrivedAt < RING_FOR_MS) ringing = true;
  }

  // Unlock sound on the first touch / key press anywhere.
  useEffect(() => {
    const unlock = () => {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!contextRef.current) contextRef.current = new AudioContextClass();
      const context = contextRef.current;
      context.resume().then(() => setSoundReady(context.state === "running")).catch(() => {});
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => () => contextRef.current?.close().catch(() => {}), []);

  useEffect(() => {
    if (!ringing || !soundReady || !contextRef.current) return undefined;
    ring(contextRef.current);
    const timer = window.setInterval(() => ring(contextRef.current), RING_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [ringing, soundReady]);

  return { freshIds, soundReady };
}
