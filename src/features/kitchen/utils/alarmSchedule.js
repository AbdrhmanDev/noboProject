// KDS Phase 2: when the late alarm rings. Pure, driven by the board's clock, unit-tested with fake time.
//
// - rings once when a ticket newly crosses its target (or a seen ticket is cancelled),
// - then every LATE_REPEAT_MS while any ticket on this screen is still late and not ready,
// - never while muted (mute lasts MUTE_MS and then ends by itself),
// - stops when nothing is late.

export const LATE_REPEAT_MS = 2 * 60 * 1000;
export const MUTE_MS = 5 * 60 * 1000;

export const initialAlarmState = { lateIds: [], lastRungAt: null };

// state: { lateIds, lastRungAt } -- input: { lateIds, newEvents (cancellations), now, mutedUntil }
// returns { state, ring }
export function nextLateAlarm(state, { lateIds, newEvents = 0, now, mutedUntil = 0 }) {
  const previous = new Set(state.lateIds);
  const crossed = lateIds.some((id) => !previous.has(id));
  const muted = mutedUntil > now;
  const repeatDue = lateIds.length > 0 && state.lastRungAt !== null && now - state.lastRungAt >= LATE_REPEAT_MS;
  const ring = !muted && (crossed || newEvents > 0 || repeatDue);
  return {
    ring,
    state: {
      lateIds: [...lateIds],
      lastRungAt: ring ? now : lateIds.length ? state.lastRungAt ?? (crossed ? now : null) : null,
    },
  };
}

export const isMuted = (mutedUntil, now) => mutedUntil > now;
