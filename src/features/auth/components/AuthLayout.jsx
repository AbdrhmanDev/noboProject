import "./auth.css";
import { Lightbulb, PieChart, Cloud as CloudIcon, TrendingUp } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import noboLogo from "../../../assets/nobo-logo-dark.png";
import { NoboMarkArt } from "../../../components/NoboMark";
// A still image with a transparent background. The animated NOBO mark is drawn over it inline, in
// a 1000x1000 space matching the square image, and animated (see NoboMark).
import earthGlobe from "../../../assets/earth-globe.webp";

const socialBrands = [
  {
    id: "apple-icon",
    label: "Apple",
    href: "https://www.apple.com",
    color: "#334155",
  },
  {
    id: "microsoft-icon",
    label: "Microsoft",
    href: "https://www.microsoft.com",
    color: "#334155",
  },
  {
    id: "google-icon",
    label: "Google",
    href: "https://www.google.com",
    color: "#334155",
  },
  {
    id: "bluesky-icon",
    label: "Bluesky",
    href: "https://bsky.app/profile/nobo.bsky.social",
    color: "#38bdf8",
  },
];

const pillars = [
  {
    letter: "N",
    name: "INNOVATION",
    color: "#f43f5e",
    Icon: Lightbulb,
    keywords: "AI · Automation · Creativity · Customer Experience",
    titleKey: "login.pillar.innovationTitle",
  },
  {
    letter: "O",
    name: "VALUE",
    color: "#facc15",
    Icon: PieChart,
    keywords: "Finance · Accounting · Profit · Intelligence",
    titleKey: "login.pillar.valueTitle",
  },
  {
    letter: "B",
    name: "TECHNOLOGY",
    color: "#3b82f6",
    Icon: CloudIcon,
    keywords: "Cloud · Data · Security · Integration",
    titleKey: "login.pillar.technologyTitle",
  },
  {
    letter: "O",
    name: "GROWTH",
    color: "#22c55e",
    Icon: TrendingUp,
    keywords: "Operations · Sales · Inventory · Expansion",
    titleKey: "login.pillar.growthTitle",
  },
];

function BrandIcon({ id, size = 12, className = "", color }) {
  return (
    <svg
      width={size}
      height={size}
      className={className}
      fill="none"
      style={color ? { color } : undefined}
      aria-hidden="true"
    >
      <use href={`/icons.svg#${id}`} />
    </svg>
  );
}

export default function AuthLayout({ children }) {
  const { t, dir } = useI18n();

  return (
    <div
      dir={dir}
      className="bg-space min-h-screen w-full relative overflow-hidden text-white"
    >
      <div className="auth-stars absolute inset-0 pointer-events-none" aria-hidden="true" />
      {/* main */}
      <div className="relative z-10 grid xl:grid-cols-[360px_minmax(0,1fr)_460px] gap-6 xl:gap-10 items-center max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 md:pt-12">
        {/* left */}
        <div className="hidden space-y-8 order-2 xl:order-1 xl:self-start max-w-[360px] xl:block">
          <div>
            <img
              src={noboLogo}
              alt="nobo ERP III"
              className="w-full max-w-[260px] object-contain"
            />
            <p className="mt-2 text-lg font-bold text-gray-400">{t("login.smartPlatform")}</p>
          </div>

          <div className="flex flex-col translate-x-6">
            {pillars.map(({ letter, name, color, Icon, keywords, titleKey }, index) => (
              <div key={name}>
                <div className="flex h-[108px] items-center gap-3">
                  <div className="flex w-14 shrink-0 flex-col items-center gap-1" style={{ color }}>
                    <Icon size={38} strokeWidth={2} />
                    <span className="text-4xl font-black leading-none">{letter}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xl font-extrabold tracking-wide" style={{ color }}>{name}</div>
                    <div className="mt-0.5 text-[13px] text-gray-300" dir="ltr">{keywords}</div>
                    <div className="mt-1 text-base font-bold leading-snug text-white">{t(titleKey)}</div>
                  </div>
                </div>
                {index < pillars.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="h-0.5 rounded-full"
                    style={{ background: `linear-gradient(to ${dir === "rtl" ? "left" : "right"}, ${color}, ${pillars[index + 1].color})` }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* logo for screens where the left column is hidden */}
        <div className="order-first flex justify-center xl:hidden">
          <img src={noboLogo} alt="nobo ERP III" className="w-[200px] object-contain sm:w-[240px]" />
        </div>

        {/* center image */}
        <div className="order-1 xl:order-2 flex flex-col items-center justify-center relative mx-auto w-full max-w-md xl:max-w-none">
          <div className="relative z-20 w-full max-w-[640px]">
            <img src={earthGlobe} alt="NOBO" className="block h-auto w-full object-contain" />
            <svg viewBox="0 0 1000 1000" className="absolute inset-0 h-full w-full" aria-hidden="true">
              <g transform="translate(-9 12)">
                <NoboMarkArt />
              </g>
            </svg>
          </div>
        </div>

        {/* right card slot */}
        <div className="order-3 flex items-center justify-center pb-2 xl:pb-0">
          {children}
        </div>
      </div>

      {/* social follow row */}
      <div className="relative z-10 mt-6 flex items-center justify-center gap-2 px-6">
        {socialBrands.map((s) => (
          <a
            key={s.id}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={s.label}
            title={s.label}
            className="glow-badge p-3 flex items-center justify-center text-gray-300 transition-all duration-200 hover:scale-105 hover:text-white hover:border-blue-500/60"
            style={{ color: s.color }}
          >
            <BrandIcon id={s.id} size={16} />
          </a>
        ))}
      </div>

      <div className="relative z-10 text-center text-[11px] text-gray-500 pb-6 mt-6 tracking-widest">
        {t("login.copyright")}
      </div>
    </div>
  );
}
