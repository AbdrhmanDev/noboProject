import { Link } from "react-router-dom";
import { ROUTES } from "../../../utils/routes";

// Report review item هـ (owner 2026-12-29): an order number in a report opens the order. Without an order id it is plain text.
export function OrderLink({ salesOrderId, children, className = "" }) {
  if (!salesOrderId) return <bdi className={className}>{children}</bdi>;
  return (
    <Link
      to={ROUTES.SALES_ORDER_DETAILS.replace(":orderId", salesOrderId)}
      className={`kit-focus rounded text-accent hover:underline ${className}`}
      onClick={(event) => event.stopPropagation()}
      data-testid="order-link"
    >
      <bdi>{children}</bdi>
    </Link>
  );
}
