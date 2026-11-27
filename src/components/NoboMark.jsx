import { useId } from "react";
import "./nobo-mark.css";

// The animated NOBO mark (four bars, the word, the colour line), drawn in the 1000x1000 space of the
// login globe image so the login page can lay it over the globe, and loaders can crop to it.
const FOOT = 835;
const BARS = [
  { x: 402, height: 150, color: "#f2386b", delay: "0s", duration: "2.3s" },
  { x: 462, height: 130, color: "#ffc53d", delay: "-0.7s", duration: "2.9s" },
  { x: 522, height: 142, color: "#2f7df6", delay: "-1.3s", duration: "2.5s" },
  { x: 582, height: 136, color: "#2ecc71", delay: "-1.9s", duration: "3.2s" },
];
const WORD = [
  { color: "#f2386b", d: "M334 925V868L388 925V868" },
  { color: "#ffc53d", d: "M426 896a34 29 0 1 0 68 0a34 29 0 1 0 -68 0" },
  { color: "#2f7df6", d: "M534 868V925M534 868h27c9 0 15 6 15 14s-6 14-15 14h-27M561 896c10 0 17 6 17 14s-7 15-17 15h-27" },
  { color: "#2ecc71", d: "M614 896a34 29 0 1 0 68 0a34 29 0 1 0 -68 0" },
];

export function NoboMarkArt() {
  // Several marks can be on screen at once (e.g. a few loading panels), so ids must be unique.
  const id = useId().replace(/[^a-zA-Z0-9-]/g, "");
  const glow = `nobo-mark-glow-${id}`;
  const line = `nobo-mark-line-${id}`;

  return (
    <g>
      <defs>
        <filter id={glow} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <linearGradient id={line} x1="0" y1="0" x2="0.5" y2="0" spreadMethod="repeat">
          <stop offset="0" stopColor="#f2386b" />
          <stop offset="0.33" stopColor="#ffc53d" />
          <stop offset="0.66" stopColor="#2f7df6" />
          <stop offset="0.85" stopColor="#2ecc71" />
          <stop offset="1" stopColor="#f2386b" />
          <animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="0.5 0" dur="4s" repeatCount="indefinite" />
        </linearGradient>
      </defs>
      {BARS.map(({ x, height, color, delay, duration }, index) => (
        <g key={x} className="nobo-mark-bar" style={{ transformOrigin: `0 ${FOOT}px`, animationDelay: delay, "--nobo-mark-bar-duration": duration }}>
          <rect x={x - 7} y={FOOT - height - 7} width="38" height={height + 14} rx="19" fill={color} opacity="0.3" filter={`url(#${glow})`} />
          <rect x={x} y={FOOT - height} width="24" height={height} rx="12" fill={color} />
          <rect x={x} y={FOOT - height} width="24" height={height} rx="12" fill="#fff" className="nobo-mark-shine" style={{ animationDelay: `${index * 0.16}s` }} />
        </g>
      ))}
      {WORD.map(({ color, d }, index) => (
        <g key={d} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
          <path d={d} strokeWidth="26" filter={`url(#${glow})`} className="nobo-mark-glow" style={{ animationDelay: `${index * -0.5}s` }} />
          <path d={d} strokeWidth="15" />
          <path d={d} strokeWidth="15" stroke="#fff" className="nobo-mark-shine" style={{ animationDelay: `${0.64 + index * 0.16}s` }} />
        </g>
      ))}
      <rect x="320" y="950" width="376" height="4" rx="2" fill={`url(#${line})`} />
    </g>
  );
}

// The mark on its own, cropped tight, for loading screens and panels.
export function NoboLoader({ className = "", label = "Loading" }) {
  return (
    <svg viewBox="300 650 420 320" className={className} role="img" aria-label={label}>
      <NoboMarkArt />
    </svg>
  );
}
