import { toast } from "sonner";
import type { AppAlertEntry, ErrorCode } from "../../lib/errors/errorCatalog";
import {
  getCatalogEntry,
  logTechnicalError,
  toAppAlert,
} from "../../lib/errors/errorHandler";

export function showAppAlert(entry: AppAlertEntry, retry?: () => void) {
  toast.error(entry.title, {
    description: entry.message,
    action:
      entry.action?.retry && retry
        ? { label: entry.action.label, onClick: retry }
        : entry.action?.href
          ? {
              label: entry.action.label,
              onClick: () => window.location.assign(entry.action!.href!),
            }
          : undefined,
  });
}

export function showAppSuccess(
  title: string,
  message: string,
  actionLabel?: string,
  action?: () => void,
) {
  toast.success(title, {
    description: message,
    action:
      actionLabel && action
        ? { label: actionLabel, onClick: action }
        : undefined,
  });
}

export function showCatalogAlert(code: ErrorCode, retry?: () => void) {
  showAppAlert(getCatalogEntry(code), retry);
}

export function showError(
  error: unknown,
  context: string,
  fallback: ErrorCode = "UNKNOWN",
  retry?: () => void,
) {
  logTechnicalError(context, error);
  showAppAlert(toAppAlert(error, fallback), retry);
}
