import { Download } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { Button } from "./kit";
import { csvColumns, downloadCsv } from "../utils/csv";

// Report review item د (owner 2026-12-29): every report exports its table as CSV (columns: see csvColumns in shared/utils/csv).

export function CsvButton({ fileName, columns, rows, label }) {
  const { t } = useI18n();
  return (
    <Button
      size="sm"
      icon={<Download size={14} />}
      disabled={!rows?.length}
      onClick={() => downloadCsv(fileName, csvColumns(columns), rows)}
      data-testid="csv-button"
    >
      {label ?? t("kit.csv")}
    </Button>
  );
}
