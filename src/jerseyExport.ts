// Download the jersey order sheet (.xlsx) and open the share sheet, so the
// Equipment Manager can email it, save it to Files or open it in Excel.

import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { API_BASE, ApiError, currentToken } from "./api/client";
import { jerseyExportPath } from "./api/endpoints";
import type { JerseyStatus } from "./api/types";
import { exportFilename } from "./jerseys";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function shareJerseySheet(status: JerseyStatus): Promise<void> {
  const token = currentToken();
  if (!token) throw new ApiError(401, { detail: "You're signed out." });
  const dest = new File(Paths.cache, exportFilename());
  const file = await File.downloadFileAsync(`${API_BASE}${jerseyExportPath(status)}`, dest, {
    headers: { Authorization: `Token ${token}` },
    idempotent: true,
  });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing isn't available on this device.");
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: XLSX,
    UTI: "org.openxmlformats.spreadsheetml.sheet",
    dialogTitle: "Jersey order sheet",
  });
}
