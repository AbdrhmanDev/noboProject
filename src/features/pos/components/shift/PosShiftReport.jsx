import { useFeature } from "../../../feature-flags/hooks/useFeatures";
import { FEATURE_POS_Z_REPORT } from "../../../feature-flags/constants/featureCodes";
import { LegacyShiftReportDialog } from "./LegacyShiftReportDialog";
import { ShiftReportDialog } from "./ShiftReportDialog";

// The POS "shift report" button (owner decision 2026-12-27): with pos.zReport the new X report (thermal print, browser fallback);
// without it the shift report exactly as before. The Z number is recorded at close either way.
export function PosShiftReport({ shift, companyId, branchId, cashierName, onClose }) {
  const zReportEnabled = useFeature(FEATURE_POS_Z_REPORT).enabled;
  if (zReportEnabled) {
    return <ShiftReportDialog posShiftId={shift.posShiftId} companyId={companyId} branchId={branchId} onClose={onClose} />;
  }
  return <LegacyShiftReportDialog shift={shift} companyId={companyId} branchId={branchId} cashierName={cashierName} onClose={onClose} />;
}
