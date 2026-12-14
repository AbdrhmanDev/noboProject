import { Component } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";

// Catches an error thrown while rendering its children, so one broken part of the screen does not blank the
// whole app. The user sees `fallback` (never the error text); the details go to the console only.
//   resetKey: when it changes (the route), a caught error is cleared and the children render again. Nothing
//             is remounted while there is no error, so a working page keeps all its state.
//   name:     a label for the console ("page", "sidebar", "app").
// Errors in event handlers and async code never reach a boundary; those keep their own handling.
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, resetKey: props.resetKey };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.resetKey) return { error: null, resetKey: props.resetKey };
    return null;
  }

  componentDidCatch(error, info) {
    console.error(`[NOBO] ${this.props.name || "part of the screen"} failed to render`, error, info?.componentStack);
  }

  render() {
    if (this.state.error) return this.props.fallback ?? null;
    return this.props.children;
  }
}

// The card shown in place of a page that failed: inside the layout, so the sidebar keeps working.
export function PageErrorCard({ fullScreen = false }) {
  const { t } = useI18n();
  const card = (
    <div role="alert" className="mx-auto max-w-lg rounded-xl border border-danger bg-danger-soft p-5 text-center">
      <AlertTriangle size={22} className="mx-auto text-danger" aria-hidden="true" />
      <h2 className="mt-2 text-base font-bold text-ink">{t("errorBoundary.title")}</h2>
      <p className="mt-1 text-sm text-muted">{t("errorBoundary.message")}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-blue-strong)] px-3.5 py-2 text-sm font-bold text-white hover:bg-[var(--brand-blue-strong-hover)]"
      >
        <RotateCw size={15} aria-hidden="true" />
        {t("errorBoundary.reload")}
      </button>
    </div>
  );
  return fullScreen ? <div className="grid min-h-screen place-items-center bg-canvas p-4">{card}</div> : <div className="p-4">{card}</div>;
}
