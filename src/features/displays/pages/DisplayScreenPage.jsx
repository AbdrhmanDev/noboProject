import "../styles/display-stage.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { DisplayHttpError, displayDeviceApi } from "../api/displaysApi";
import { DisplayPlayer, DisplayStage } from "../components/DisplayStage";
import { ImageLoaderProvider } from "../components/displayContext";
import { msUntilDailyReload } from "../utils/displayRules";

// The TV (/#/display). It never signs in as a person: with no credential it shows a pairing code the manager types in Sales >
// Promo displays; once paired it polls its content and counters every minute, keeps the last ones for offline use (a small red
// dot shows it is offline), caches images, reloads itself at 05:00 company time and asks the screen to stay awake.

export const CREDENTIAL_KEY = "nobo.display.credential";
export const CACHE_KEY = "nobo.display.cache";
const IMAGE_CACHE = "nobo-display-images";
const POLL_MS = 60_000;
const PAIR_POLL_MS = 3_000;
const FEATURE_RETRY_MS = 5 * 60_000;

const storage = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      if (value === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
    } catch {
      /* private mode / blocked storage: the screen still works, it just forgets on reload */
    }
  },
};

function readCache() {
  try {
    return JSON.parse(storage.get(CACHE_KEY) ?? "null") ?? {};
  } catch {
    return {};
  }
}

// Network first; when it fails (offline), the copy kept from the last time.
async function loadImage(credential, path) {
  const cache = typeof caches !== "undefined" ? await caches.open(IMAGE_CACHE).catch(() => null) : null;
  try {
    const blob = await displayDeviceApi.image(credential, path);
    await cache?.put(path, new Response(blob)).catch(() => {});
    return blob;
  } catch (error) {
    const kept = await cache?.match(path);
    if (kept) return kept.blob();
    throw error;
  }
}

function Pairing({ onPaired }) {
  const [code, setCode] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    let timer = null;
    const start = async () => {
      try {
        const started = await displayDeviceApi.startPairing();
        if (!alive) return;
        setCode(started.code);
        setError(false);
        const poll = async () => {
          try {
            const status = await displayDeviceApi.pollPairing(started.pairingId, started.secret);
            if (!alive) return;
            if (status.status === "Paired") return onPaired(started.secret);
            if (status.status === "Expired") return start();
          } catch {
            /* a missed poll is retried */
          }
          timer = setTimeout(poll, PAIR_POLL_MS);
        };
        timer = setTimeout(poll, PAIR_POLL_MS);
      } catch {
        if (!alive) return;
        setError(true);
        timer = setTimeout(start, POLL_MS); // offline or rate limited: ask again in a minute
      }
    };
    start();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [onPaired]);

  return (
    <DisplayStage>
      <div className="dsp-pairing" data-testid="display-pairing">
        <div className="dsp-pairing-hint">اكتب الكود ده في نوبو: المبيعات ← شاشات العرض ← ربط</div>
        <div className="dsp-pairing-code" dir="ltr">{code ?? "······"}</div>
        <div className="dsp-pairing-hint" lang="en" dir="ltr">Enter this code in NOBO: Sales → Promo displays → Pair</div>
        {error && <div className="dsp-pairing-hint">مفيش اتصال، هنحاول تاني بعد دقيقة</div>}
      </div>
    </DisplayStage>
  );
}

export default function DisplayScreenPage() {
  const [credential, setCredential] = useState(() => storage.get(CREDENTIAL_KEY));
  const [cache, setCache] = useState(readCache);
  const [offline, setOffline] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const offsetRef = useRef(0);

  const paired = useCallback((secret) => {
    storage.set(CREDENTIAL_KEY, secret);
    storage.set(CACHE_KEY, null);
    setCache({});
    setCredential(secret);
  }, []);

  const unpaired = useCallback(() => {
    storage.set(CREDENTIAL_KEY, null);
    storage.set(CACHE_KEY, null);
    setCache({});
    setCredential(null);
  }, []);

  // Content + counters every minute; the last good answer is kept (and stored) for offline use.
  useEffect(() => {
    if (!credential) return undefined;
    let alive = true;
    let timer = null;
    const refresh = async () => {
      let next = POLL_MS;
      try {
        const current = readCache();
        const fresh = await displayDeviceApi.content(credential, current.etag ?? null);
        const counters = await displayDeviceApi.counters(credential);
        const updated = { ...current, counters, ...(fresh ? { content: fresh.content, etag: fresh.etag } : {}) };
        const serverTime = fresh?.content.serverTimeUtc ?? null;
        if (serverTime) offsetRef.current = Date.parse(serverTime) - Date.now();
        storage.set(CACHE_KEY, JSON.stringify(updated));
        if (alive) {
          setCache(updated);
          setOffline(false);
          setDisabled(false);
        }
      } catch (error) {
        if (error instanceof DisplayHttpError && error.status === 401) {
          if (alive) unpaired();
          return;
        }
        if (error instanceof DisplayHttpError && error.code === "Feature.NotEnabled") {
          if (alive) setDisabled(true);
          next = FEATURE_RETRY_MS;
        } else if (alive) {
          setOffline(true);
        }
      }
      if (alive) timer = setTimeout(refresh, next);
    };
    refresh();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [credential, unpaired]);

  // Reload once a day at 05:00 company time (picks up a new app version and clears any long-running state).
  const timeZone = cache.content?.timeZone ?? "Asia/Riyadh";
  useEffect(() => {
    const timer = setTimeout(() => window.location.reload(), msUntilDailyReload(timeZone, new Date(Date.now() + offsetRef.current)));
    return () => clearTimeout(timer);
  }, [timeZone]);

  // Keep the TV awake while the page is shown (best effort; not every browser has it).
  useEffect(() => {
    let lock = null;
    const acquire = async () => {
      try {
        if (document.visibilityState === "visible" && navigator.wakeLock) lock = await navigator.wakeLock.request("screen");
      } catch {
        /* not allowed here: the kiosk setup turns sleep off instead */
      }
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      document.removeEventListener("visibilitychange", acquire);
      lock?.release?.().catch?.(() => {});
    };
  }, []);

  const loader = useCallback((path) => loadImage(credential, path), [credential]);
  const now = useCallback(() => new Date(Date.now() + offsetRef.current), []);

  return (
    <div className="dsp-screen" data-testid="display-screen">
      {!credential ? (
        <Pairing onPaired={paired} />
      ) : disabled && !cache.content ? (
        <DisplayStage>
          <div className="dsp-slide dsp-empty">الشاشة غير مفعّلة حاليًا</div>
        </DisplayStage>
      ) : cache.content ? (
        <ImageLoaderProvider value={loader}>
          <DisplayPlayer content={cache.content} counters={cache.counters} now={now} />
        </ImageLoaderProvider>
      ) : (
        <DisplayStage>
          <div className="dsp-slide dsp-empty">…</div>
        </DisplayStage>
      )}
      {credential && (offline || disabled) && <span className="dsp-offline" role="status" aria-label="offline" data-testid="display-offline" />}
    </div>
  );
}
