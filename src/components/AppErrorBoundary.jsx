import { useLocation } from "react-router-dom";
import { ErrorBoundary, PageErrorCard } from "./ErrorBoundary";

// Last line of defence for pages outside AppLayout (login, KDS, 404 ...): a full-screen error card instead of
// a blank app, cleared when the route changes. Pages inside AppLayout are caught earlier, inside the layout.
export function AppErrorBoundary({ children }) {
  const location = useLocation();
  return (
    <ErrorBoundary name="app" resetKey={`${location.pathname}${location.search}`} fallback={<PageErrorCard fullScreen />}>
      {children}
    </ErrorBoundary>
  );
}
