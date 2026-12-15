import "../styles/display-stage.css";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ImageLoader, SCREEN_TEXT } from "./displayContext";
import { activeSlides, counterFor, formatPrice } from "../utils/displayRules";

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

const STAGE = { Landscape: { width: 1920, height: 1080 }, Portrait: { width: 1080, height: 1920 } };

// The 1920x1080 (or 1080x1920) design, scaled to whatever box holds it: the TV's whole screen, or the admin preview.
export function DisplayStage({ orientation = "Landscape", children }) {
  const boxRef = useRef(null);
  const [scale, setScale] = useState(0);
  const size = STAGE[orientation] ?? STAGE.Landscape;
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const fit = () => setScale(Math.min(box.clientWidth / size.width, box.clientHeight / size.height) || 0);
    fit();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [size.width, size.height]);
  return (
    <div ref={boxRef} className="dsp-box">
      <div
        className={`dsp-stage dsp-${orientation.toLowerCase()}`}
        style={{ width: size.width, height: size.height, transform: `translate(-50%, -50%) scale(${scale})` }}
        dir="rtl"
        lang="ar"
      >
        {children}
      </div>
    </div>
  );
}

function Alt({ text, className }) {
  return text ? <div className={`dsp-alt ${className ?? ""}`} lang="en" dir="ltr">{text}</div> : null;
}

function Counter({ count, alt }) {
  if (count === null || count === undefined) return null;
  return (
    <div className="dsp-counter" data-counter={count}>
      <div>{SCREEN_TEXT.ar.ordered(count)}</div>
      {alt && <Alt text={SCREEN_TEXT.en.ordered(count)} />}
    </div>
  );
}

function ProductSlide({ slide, counters, currencyCode, alt }) {
  const image = useImage(slide.imageUrl);
  const price = formatPrice(slide.price, currencyCode);
  const count = slide.type === "Spotlight" ? counterFor(slide, counters) : null;
  return (
    <div className={`dsp-slide dsp-product ${image ? "" : "dsp-noimage"}`} data-slide-type={slide.type}>
      {image && (
        <div className="dsp-media">
          <img src={image} alt="" />
        </div>
      )}
      <div className="dsp-text">
        {slide.title && <h1 className="dsp-title">{slide.title}</h1>}
        {alt && <Alt text={slide.titleAlt} className="dsp-title-alt" />}
        {slide.subtitle && <p className="dsp-subtitle">{slide.subtitle}</p>}
        {alt && <Alt text={slide.subtitleAlt} />}
        {price && <div className="dsp-price" dir="ltr">{price}</div>}
        <Counter count={count} alt={alt} />
      </div>
    </div>
  );
}

function BestSellersSlide({ slide, counters, alt }) {
  const rows = counters?.bestSellers ?? [];
  return (
    <div className="dsp-slide dsp-best" data-slide-type="BestSellers">
      <h1 className="dsp-title">{slide.title || SCREEN_TEXT.ar.bestSellers}</h1>
      {alt && <Alt text={slide.titleAlt || SCREEN_TEXT.en.bestSellers} className="dsp-title-alt" />}
      <ol className="dsp-ranks">
        {rows.map((row) => (
          <li key={row.productVariantId}>
            <span className="dsp-rank">{row.rank}</span>
            <span className="dsp-rank-name">{row.name}</span>
            {slide.showCounter && row.count !== null && (
              <span className="dsp-rank-count" data-counter={row.count}>
                <span dir="ltr">{row.count}</span> {SCREEN_TEXT.ar.times}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function DisplaySlide({ slide, counters, currencyCode, secondLanguage }) {
  const alt = Boolean(secondLanguage);
  if (slide.type === "BestSellers") return <BestSellersSlide slide={slide} counters={counters} alt={alt} />;
  return <ProductSlide slide={slide} counters={counters} currencyCode={currencyCode} alt={alt} />;
}

// Rotates the slides that are scheduled now (company time), each for its own duration, with a cross-fade. Nothing to click.
// A best-sellers slide with no sales yet is skipped rather than shown empty.
export function DisplayPlayer({ content, counters, now = () => new Date() }) {
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const slides = activeSlides(content, now()).filter((slide) => slide.type !== "BestSellers" || (counters?.bestSellers?.length ?? 0) > 0);
  const current = slides.length ? slides[index % slides.length] : null;

  useEffect(() => {
    if (!current) {
      // Nothing scheduled: look again in a minute (a window may open).
      const timer = setTimeout(() => setTick((value) => value + 1), 60_000);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setIndex((value) => value + 1), Math.max(5, current.durationSeconds) * 1000);
    return () => clearTimeout(timer);
  }, [current, index, tick]);

  if (!content) return null;
  return (
    <DisplayStage orientation={content.orientation}>
      {current ? (
        <div key={`${current.slideId}:${index}`} className="dsp-fade">
          <DisplaySlide slide={current} counters={counters} currencyCode={content.currencyCode} secondLanguage={content.secondLanguage} />
        </div>
      ) : (
        <div className="dsp-slide dsp-empty">{SCREEN_TEXT.ar.empty}</div>
      )}
    </DisplayStage>
  );
}
