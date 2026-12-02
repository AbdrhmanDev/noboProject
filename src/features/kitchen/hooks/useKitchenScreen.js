import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MUTE_MS, initialAlarmState, nextLateAlarm } from "../utils/alarmSchedule";
import { playLateAlarm } from "../utils/kdsAudio";

const readStorage = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const writeStorage = (key, value) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable: the choice just isn't remembered on this device
  }
};

/**
 * KDS Phase 2: pins this device to one station. The station comes from the URL (?station=CODE, which
 * wins and is remembered) or from what this device chose before (per branch). Unpinning clears both.
 * Returns the pinned station (or null for "all stations").
 */
export function useStationPin(branchId, stations) {
  const [searchParams, setSearchParams] = useSearchParams();
  const storageKey = `nobo.kds.pinnedStation.${branchId || ""}`;
  const urlCode = (searchParams.get("station") || "").trim().toUpperCase();
  const [storedCode, setStoredCode] = useState(() => (readStorage(storageKey) || "").toUpperCase());
  const [storedFor, setStoredFor] = useState(storageKey);
  if (storedFor !== storageKey) {
    setStoredFor(storageKey);
    setStoredCode((readStorage(storageKey) || "").toUpperCase());
  }

  // a station in the URL wins and is remembered on this device
  useEffect(() => {
    if (urlCode) writeStorage(storageKey, urlCode);
  }, [urlCode, storageKey]);

  const code = urlCode || storedCode;
  const pinned = code ? stations.find((station) => station.code?.toUpperCase() === code) ?? null : null;

  const pin = useCallback(
    (station) => {
      const next = station?.code?.toUpperCase() || "";
      writeStorage(storageKey, next || null);
      setStoredCode(next);
      if (searchParams.has("station")) {
        const params = new URLSearchParams(searchParams);
        if (next) params.set("station", next);
        else params.delete("station");
        setSearchParams(params, { replace: true });
      }
    },
    [searchParams, setSearchParams, storageKey],
  );

  return { pinned, pinnedCode: code || null, pin, unpin: () => pin(null) };
}

export function useFullscreen() {
  const [active, setActive] = useState(() => typeof document !== "undefined" && Boolean(document.fullscreenElement));
  useEffect(() => {
    const update = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  const enter = useCallback(() => {
    const element = document.documentElement;
    if (!document.fullscreenElement && element.requestFullscreen) element.requestFullscreen().catch(() => {});
  }, []);
  const exit = useCallback(() => {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }, []);
  return { active, enter, exit, toggle: () => (document.fullscreenElement ? exit() : enter()) };
}

// Mute for 5 minutes; it ends by itself.
export function useKitchenMute(now) {
  const [mutedUntil, setMutedUntil] = useState(0);
  const muted = mutedUntil > now;
  return {
    muted,
    mutedUntil,
    mute: () => setMutedUntil(Date.now() + MUTE_MS),
    unmute: () => setMutedUntil(0),
  };
}

/**
 * The late alarm (three low beeps): once when a ticket crosses its target or a ticket the kitchen had
 * seen is cancelled, then every 2 minutes while anything on this screen is late and not ready.
 * Silent while muted or before the sound is unlocked.
 */
export function useLateAlarm({ lateIds, cancelledIds, now, mutedUntil, soundReady }) {
  const stateRef = useRef(initialAlarmState);
  const seenCancelledRef = useRef(null);
  const lateKey = lateIds.join(",");
  const cancelledKey = cancelledIds.join(",");

  useEffect(() => {
    // cancellations already on screen when the board first loads do not ring
    if (seenCancelledRef.current === null) {
      seenCancelledRef.current = new Set(cancelledIds);
    }
    const newCancelled = cancelledIds.filter((id) => !seenCancelledRef.current.has(id));
    newCancelled.forEach((id) => seenCancelledRef.current.add(id));
    const result = nextLateAlarm(stateRef.current, { lateIds, newEvents: newCancelled.length, now, mutedUntil });
    stateRef.current = result.state;
    if (result.ring && soundReady) playLateAlarm();
    // driven by the board clock (`now`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, lateKey, cancelledKey, mutedUntil, soundReady]);
}
