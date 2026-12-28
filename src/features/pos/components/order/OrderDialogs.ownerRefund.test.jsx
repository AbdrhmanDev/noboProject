import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lineRefundErrorText } from "../refund/lineRefundErrors";

// Item 8c: a cash refund above the company's owner amount -- the pending-approval dialog says only the Owner can approve it, and a refund by
// lines refused for that reason gets its own message.
vi.mock("../../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key) => key }),
}));
vi.mock("../../../shortcuts/useShortcuts", () => ({ useShortcutScope: () => {} }));

import { OrderDialogs } from "./OrderDialogs";

const pending = (ownerApprovalRequired) => ({
  approvalRequestId: "0000000000000000000000000000abcd",
  status: "Pending",
  expiresAtUtc: "2026-12-28T20:00:00Z",
  amount: 150,
  currencyCode: "SAR",
  ownerApprovalRequired,
});

const renderPending = (approval) =>
  render(
    <OrderDialogs
      modal="refundApprovalPending"
      setModal={() => {}}
      pendingRefundApproval={approval}
      setPendingRefundApproval={() => {}}
      refundApprovalDetailsQuery={{ data: null }}
      managerPin=""
      setManagerPin={() => {}}
      approveRefundMutation={{ isPending: false }}
      approveRefundRequest={() => {}}
    />,
  );

describe("owner approval of cash refunds (item 8c)", () => {
  afterEach(cleanup);

  it("says only the owner can approve a request above the owner amount", () => {
    renderPending(pending(true));
    expect(screen.getByTestId("refund-owner-only").textContent).toContain("pos.refundApproval.ownerOnly");
  });

  it("says nothing more for an ordinary request", () => {
    renderPending(pending(false));
    expect(screen.queryByTestId("refund-owner-only")).toBeNull();
  });

  it("explains a refund by lines refused for the owner amount", () => {
    const t = (key) => (key === "pos.lineRefund.error.PaymentRefund.OwnerApprovalRequired" ? "owner needed" : key);
    expect(lineRefundErrorText(t, { code: "PaymentRefund.OwnerApprovalRequired", message: "raw" })).toBe("owner needed");
  });
});
