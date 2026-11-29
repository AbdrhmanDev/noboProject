// Phase 2c: the message for a refund-by-lines error code (falls back to the server message).
export function lineRefundErrorText(t, error) {
  const code = error?.code;
  if (code) {
    const key = `pos.lineRefund.error.${code}`;
    const text = t(key);
    if (text && text !== key) return text;
  }
  return error?.message || t("pos.lineRefund.error.generic");
}
