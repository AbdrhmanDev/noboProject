import "./kit.css";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant = "primary" | "secondary" | "link" | "danger";
export type ButtonSize = "sm" | "md";

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and blocks clicks; the label stays, so the button keeps its width. */
  loading?: boolean;
  /** Icon before the label (a rendered lucide icon). */
  icon?: ReactNode;
  className?: string;
};

// Filled buttons use the brand "-strong" shades: they are the ones that carry white text at AA contrast.
const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-[var(--brand-blue-strong)] text-white hover:bg-[var(--brand-blue-strong-hover)] border border-transparent",
  secondary: "kit-surface text-ink border border-line-strong hover:bg-hover",
  link: "bg-transparent text-accent border border-transparent hover:underline",
  danger: "bg-[var(--brand-pink-strong)] text-white hover:brightness-90 border border-transparent",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5 text-xs gap-1",
  md: "h-9 px-3.5 text-sm gap-1.5",
};

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  disabled = false,
  icon,
  type = "button",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-variant={variant}
      className={`kit-frame kit-focus inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-md font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    >
      {loading ? <Loader2 size={size === "sm" ? 13 : 15} className="kit-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}
