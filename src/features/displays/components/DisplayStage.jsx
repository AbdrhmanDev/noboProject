import "../styles/display-stage.css";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ImageLoader, SCREEN_TEXT, fallbackTone, prefersReducedMotion } from "./displayContext";
import { activeSlides, counterFor, formatPrice } from "../utils/displayRules";

// ---------------------------------------------------------------------------------------------------------------------------
// The promo screen: a 1920x1080 design scaled to its box (the TV or the admin preview), dark, with NOBO accents, full-bleed food
// photos under gradients, strong price badges and calm motion (slow zoom, staggered entrance, cross-fade). Nothing to click.
// ---------------------------------------------------------------------------------------------------------------------------

// An image link as something an <img> can show: an object URL for our own /api/ routes (loaded with the credential), the link
// itself for an external image.
function useImage(url) {
  const load = useContext(ImageLoader);
  const needsLoad = Boolean(url && url.startsWith("/api/") && load);
  const [loaded, setLoaded] = useState({ url: null, src: null });
  useEffect(() => {
    if (!needsLoad) return undefined;
    let alive = true;
    let objectUrl = null;
    load(url)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (alive) setLoaded({ url, src: objectUrl });
        else URL.revokeObjectURL(objectUrl);
      })
      .catch(() => alive && setLoaded({ url, src: null }));
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, load, needsLoad]);
  if (!url) return null;
  if (!needsLoad) return url;
  return loaded.url === url ? loaded.src : null;
}

/** Counts up to `value` once when it appears (about 1.2 s, easing out); shows the value at once for reduced motion. */
export function CountUp({ value }) {
  const reduced = prefersReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduced) return undefined;
    let frame = 0;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / 1200);
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <span className="dsp-num" dir="ltr" data-counter={value}>{reduced ? value : shown}</span>;
}

export function FlameIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dsp-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#d6145f" />
          <stop offset="1" stopColor="#ffe000" />
        </linearGradient>
      </defs>
      <path
        fill="url(#dsp-flame)"
        d="M12 1.5C12.8 5 10.6 7 9 8.9 7.3 10.9 5.5 12.9 5.5 15.6a6.5 6.5 0 0 0 13 0c0-3.3-1.7-5.6-3.4-7.4.2 2-.5 3.4-1.7 4 .3-3.9-.3-7.4-1.4-10.7Z"
      />
      <path fill="rgba(255,255,255,0.35)" d="M12 21a3.2 3.2 0 0 1-3.2-3.2c0-1.9 1.4-3 2.4-4.4.2 1 .8 1.6 1.6 1.9-.1-.9 0-1.8.5-2.6 1 1.3 1.9 2.6 1.9 4.6A3.2 3.2 0 0 1 12 21Z" />
    </svg>
  );
}

/**
 * A product photo with a slow zoom, or, without one, a designed tile in a NOBO colour with the name's first letter
 * (`brand`: a NOBO backdrop with no letter, for a promo that has no image at all).
 */
function Media({ url, name, className = "", zoom = true, duration = 10, brand = false }) {
  const src = useImage(url);
  if (!src && brand) {
    return (
      <div className={`dsp-brand ${className}`} data-fallback="brand">
        <svg className="dsp-brand-shapes" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <circle cx="1650" cy="160" r="420" className="dsp-brand-pink" />
          <circle cx="220" cy="980" r="520" className="dsp-brand-blue" />
          <circle cx="1240" cy="900" r="120" className="dsp-brand-yellow" />
          <circle cx="420" cy="180" r="60" className="dsp-brand-green" />
        </svg>
      </div>
    );
  }
  if (!src) {
    const initial = (name ?? "").trim().charAt(0) || "N";
    return (
      <div className={`dsp-fallback dsp-tone-${fallbackTone(name)} ${className}`} data-fallback="true">
        <svg className="dsp-fallback-pattern" viewBox="0 0 400 400" aria-hidden="true">
          <circle cx="330" cy="70" r="120" />
          <circle cx="60" cy="350" r="90" />
          <circle cx="250" cy="300" r="40" />
        </svg>
        <span className="dsp-fallback-initial">{initial}</span>
      </div>
    );
  }
  return (
    <div className={`dsp-photo ${className}`}>
      <img src={src} alt="" className={zoom ? "dsp-kenburns" : ""} style={{ "--dsp-dur": `${duration + 2}s` }} />
    </div>
  );
}

function Alt({ text, className = "" }) {
  return text ? <div className={`dsp-alt ${className}`} lang="en" dir="ltr">{text}</div> : null;
}

/** The price: free text wins; else the number with the currency. "Instead of" is struck through, with what it saves. */
function PriceBadge({ price, priceText, currencyCode, insteadOf, alt, size = "lg" }) {
  const shown = priceText || formatPrice(price, currencyCode);
  if (!shown) return null;
  const saves = !priceText && insteadOf && price !== null && price !== undefined ? insteadOf - price : null;
  return (
    <div className="dsp-pricebox dsp-in" style={{ "--i": 3 }}>
      <div className={`dsp-price dsp-price-${size}`} dir={priceText ? undefined : "ltr"} data-price>{shown}</div>
      {saves > 0 && (
        <div className="dsp-instead" data-instead-of={insteadOf}>
          <span>{SCREEN_TEXT.ar.insteadOf}</span> <s dir="ltr">{formatPrice(insteadOf, currencyCode)}</s>
          <span className="dsp-save">
            {SCREEN_TEXT.ar.save} <span dir="ltr">{formatPrice(saves, currencyCode)}</span>
          </span>
          {alt && <Alt text={`${SCREEN_TEXT.en.insteadOf} ${formatPrice(insteadOf, currencyCode)}`} />}
        </div>
      )}
    </div>
  );
}

function OrderedPill({ count, alt }) {
  if (count === null || count === undefined) return null;
  return (
    <div className="dsp-ordered dsp-in" style={{ "--i": 4 }}>
      <FlameIcon className="dsp-ordered-icon" />
      <div>
        <div className="dsp-ordered-line">
          اتطلب <CountUp value={count} /> مرة النهارده
        </div>
        {alt && <Alt text={SCREEN_TEXT.en.ordered(count)} />}
      </div>
    </div>
  );
}

// Promo and spotlight: the photo fills the screen, a gradient from the text side keeps the words readable.
function HeroSlide({ slide, counters, currencyCode, alt }) {
  const spotlight = slide.type === "Spotlight";
  const count = spotlight ? counterFor(slide, counters) : null;
  const noImage = !slide.imageUrl;
  return (
    <div className={`dsp-slide dsp-hero ${noImage ? "dsp-hero-plain" : ""}`} data-slide-type={slide.type}>
      <Media url={slide.imageUrl} name={slide.title} className="dsp-fill" duration={slide.durationSeconds} brand={!spotlight} />
      <div className="dsp-shade" />
      <div className="dsp-copy">
        {!spotlight && <div className="dsp-tag dsp-tag-pink dsp-in" style={{ "--i": 0 }}>{SCREEN_TEXT.ar.offer}</div>}
        {slide.title && <h1 className="dsp-title dsp-in" style={{ "--i": 1 }}>{slide.title}</h1>}
        {alt && <Alt text={slide.titleAlt} className="dsp-title-alt dsp-in" />}
        {slide.subtitle && <p className="dsp-subtitle dsp-in" style={{ "--i": 2 }}>{slide.subtitle}</p>}
        {alt && <Alt text={slide.subtitleAlt} className="dsp-in" />}
        <PriceBadge price={slide.price} priceText={slide.priceText} currencyCode={currencyCode} alt={alt} />
        <OrderedPill count={count} alt={alt} />
      </div>
    </div>
  );
}

function ComboSlide({ slide, currencyCode, alt }) {
  const items = slide.components ?? [];
  return (
    <div className="dsp-slide dsp-combo" data-slide-type="Combo">
      <div className="dsp-glow" />
      <div className={`dsp-plates dsp-plates-${items.length}`}>
        {items.map((item, index) => (
          <div key={item.productVariantId} className="dsp-plate-wrap dsp-in" style={{ "--i": index }}>
            <Media url={item.imageUrl} name={item.name} className="dsp-plate" duration={slide.durationSeconds} />
            <div className="dsp-plate-name">{item.name}</div>
            {index < items.length - 1 && <span className="dsp-plus" aria-hidden="true">+</span>}
          </div>
        ))}
      </div>
      <div className="dsp-combo-copy">
        <div className="dsp-tag dsp-tag-yellow dsp-in" style={{ "--i": 0 }}>{SCREEN_TEXT.ar.combo}</div>
        {slide.title && <h1 className="dsp-title dsp-in" style={{ "--i": 1 }}>{slide.title}</h1>}
        {alt && <Alt text={slide.titleAlt} className="dsp-title-alt dsp-in" />}
        {slide.subtitle && <p className="dsp-subtitle dsp-in" style={{ "--i": 2 }}>{slide.subtitle}</p>}
        <PriceBadge price={slide.price} priceText={slide.priceText} currencyCode={currencyCode} insteadOf={slide.insteadOf} alt={alt} size="xl" />
      </div>
    </div>
  );
}

// #1 is the hero (half the screen), #2 and #3 image cards, #4 and #5 rows with thumbnails. Fewer products: the layout closes up.
function BestSellersSlide({ slide, counters, currencyCode, alt }) {
  const rows = counters?.bestSellers ?? [];
  const [first, ...rest] = rows;
  const cards = rest.slice(0, 2);
  const list = rest.slice(2, 4);
  const showCount = (row) => slide.showCounter && row.count !== null && row.count !== undefined;
  return (
    <div className="dsp-slide dsp-best" data-slide-type="BestSellers">
      <header className="dsp-best-head dsp-in" style={{ "--i": 0 }}>
        <FlameIcon className="dsp-best-flame" />
        <div>
          <h1 className="dsp-best-title">{slide.title || SCREEN_TEXT.ar.bestSellers}</h1>
          {alt && <Alt text={slide.titleAlt || SCREEN_TEXT.en.bestSellers} />}
        </div>
      </header>
      <div className={`dsp-best-body ${rest.length ? "" : "dsp-best-solo"}`}>
        {first && (
          <article className="dsp-best-hero dsp-in" style={{ "--i": 1 }} data-rank="1">
            <Media url={first.imageUrl} name={first.name} className="dsp-fill" duration={slide.durationSeconds} />
            <div className="dsp-shade dsp-shade-bottom" />
            <div className="dsp-rank-badge">#1</div>
            <div className="dsp-best-hero-copy">
              <div className="dsp-best-hero-name">{first.name}</div>
              <div className="dsp-best-hero-meta">
                {first.price !== null && first.price !== undefined && <span className="dsp-price dsp-price-md" dir="ltr">{formatPrice(first.price, currencyCode)}</span>}
                {showCount(first) && (
                  <span className="dsp-best-count">
                    <FlameIcon className="dsp-inline-flame" /> <CountUp value={first.count} /> {SCREEN_TEXT.ar.times}
                  </span>
                )}
              </div>
            </div>
          </article>
        )}
        {rest.length > 0 && (
          <div className="dsp-best-side">
            <div className="dsp-best-cards">
              {cards.map((row, index) => (
                <article key={row.productVariantId} className="dsp-best-card dsp-in" style={{ "--i": 2 + index }} data-rank={row.rank}>
                  <Media url={row.imageUrl} name={row.name} className="dsp-best-card-photo" duration={slide.durationSeconds} />
                  <div className="dsp-rank-chip">#{row.rank}</div>
                  <div className="dsp-best-card-name">{row.name}</div>
                  {showCount(row) && (
                    <div className="dsp-best-card-count">
                      <span dir="ltr">{row.count}</span> {SCREEN_TEXT.ar.times}
                    </div>
                  )}
                </article>
              ))}
            </div>
            {list.length > 0 && (
              <ol className="dsp-best-list">
                {list.map((row, index) => (
                  <li key={row.productVariantId} className="dsp-in" style={{ "--i": 4 + index }} data-rank={row.rank}>
                    <span className="dsp-rank-chip dsp-rank-chip-sm">#{row.rank}</span>
                    <Media url={row.imageUrl} name={row.name} className="dsp-thumb" zoom={false} />
                    <span className="dsp-best-row-name">{row.name}</span>
                    {showCount(row) && (
                      <span className="dsp-best-row-count">
                        <span dir="ltr">{row.count}</span> {SCREEN_TEXT.ar.times}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function DisplaySlide({ slide, counters, currencyCode, secondLanguage }) {
  const alt = Boolean(secondLanguage);
  if (slide.type === "BestSellers") return <BestSellersSlide slide={slide} counters={counters} currencyCode={currencyCode} alt={alt} />;
  if (slide.type === "Combo") return <ComboSlide slide={slide} currencyCode={currencyCode} alt={alt} />;
  return <HeroSlide slide={slide} counters={counters} currencyCode={currencyCode} alt={alt} />;
}

const STAGE = { width: 1920, height: 1080 };

// The 1920x1080 design, scaled to whatever box holds it: the TV's whole screen, or the admin preview. (Landscape only for now.)
export function DisplayStage({ children }) {
  const boxRef = useRef(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const fit = () => setScale(Math.min(box.clientWidth / STAGE.width, box.clientHeight / STAGE.height) || 0);
    fit();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={boxRef} className="dsp-box">
      <div className="dsp-stage" style={{ width: STAGE.width, height: STAGE.height, transform: `translate(-50%, -50%) scale(${scale})` }} dir="rtl" lang="ar">
        {children}
      </div>
    </div>
  );
}

const FADE_MS = 900;

// Rotates the slides scheduled now (company time), each for its own duration. The outgoing slide stays under the incoming one
// while it fades in (a cross-fade, never a cut). A best-sellers slide with no sales yet is skipped rather than shown empty.
export function DisplayPlayer({ content, counters, now = () => new Date() }) {
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const [previous, setPrevious] = useState(null);
  const slides = activeSlides(content, now()).filter((slide) => slide.type !== "BestSellers" || (counters?.bestSellers?.length ?? 0) > 0);
  const current = slides.length ? slides[index % slides.length] : null;
  const currentKey = current ? `${current.slideId}:${index}` : null;

  useEffect(() => {
    if (!current) {
      const timer = setTimeout(() => setTick((value) => value + 1), 60_000); // a window may open
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      setPrevious({ slide: current, key: currentKey });
      setIndex((value) => value + 1);
    }, Math.max(5, current.durationSeconds) * 1000);
    return () => clearTimeout(timer);
  }, [current, currentKey, tick]);

  useEffect(() => {
    if (!previous) return undefined;
    const timer = setTimeout(() => setPrevious(null), FADE_MS);
    return () => clearTimeout(timer);
  }, [previous]);

  if (!content) return null;
  const layer = (slide, key, leaving) => (
    <div key={key} className={`dsp-layer ${leaving ? "dsp-leaving" : "dsp-entering"}`} aria-hidden={leaving || undefined}>
      <DisplaySlide slide={slide} counters={counters} currencyCode={content.currencyCode} secondLanguage={content.secondLanguage} />
    </div>
  );
  return (
    <DisplayStage>
      {previous && previous.key !== currentKey && layer(previous.slide, previous.key, true)}
      {current ? layer(current, currentKey, false) : <div className="dsp-slide dsp-empty">{SCREEN_TEXT.ar.empty}</div>}
    </DisplayStage>
  );
}
