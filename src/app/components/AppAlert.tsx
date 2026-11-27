import { toast } from "sonner";
import type { AppAlertEntry, ErrorCode } from "../../lib/errors/errorCatalog";
import { AppToast, type ToastVariant } from "./ui/AppToast";
import {
  getCatalogEntry,
  logTechnicalError,
  toAppAlert,
} from "../../lib/errors/errorHandler";

type ToastAction = {
  label: string;
  onClick: () => void;
};

export function showAppToast(
  variant: ToastVariant,
  title: string,
  description: string,
  action?: ToastAction,
) {
  toast.custom(
    (id) => (
      <AppToast
        variant={variant}
        title={title}
        description={description}
        action={action}
        onDismiss={() => toast.dismiss(id)}
      />
    ),
    { duration: 6000 },
  );
}

export function showAppAlert(entry: AppAlertEntry, retry?: () => void) {
  const action =
    entry.action?.retry && retry
      ? { label: entry.action.label, onClick: retry }
      : entry.action?.href
        ? {
            label: entry.action.label,
            onClick: () => window.location.assign(entry.action!.href!),
          }
        : undefined;

  showAppToast("error", entry.title, entry.message, action);
}

export function showAppSuccess(
  title: string,
  message: string,
  actionLabel?: string,
  action?: () => void,
) {
  showAppToast(
    "success",
    title,
    message,
    actionLabel && action ? { label: actionLabel, onClick: action } : undefined,
  );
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
