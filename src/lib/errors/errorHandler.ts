import { errorCatalog, type AppAlertEntry, type ErrorCode } from "./errorCatalog";
import { appConfig } from "../../config/appConfig";

type ErrorDetails = {
  code: string;
  message: string;
  name: string;
  status?: number;
};

function getErrorDetails(error: unknown): ErrorDetails {
  const details: ErrorDetails = {
    code: "",
    message: error instanceof Error ? error.message : "",
    name: error instanceof Error ? error.name : "",
  };

  if (typeof error !== "object" || error === null) return details;

  const record = error as Record<string, unknown>;
  if (typeof record.code === "string") details.code = record.code;
  if (typeof record.message === "string") details.message = record.message;
  if (typeof record.name === "string") details.name = record.name;

  const response =
    typeof record.response === "object" && record.response !== null
      ? (record.response as Record<string, unknown>)
      : undefined;
  const status = record.status ?? record.statusCode ?? response?.status;
  if (typeof status === "number" && Number.isFinite(status)) {
    details.status = status;
  } else if (typeof status === "string" && /^\d{3}$/.test(status)) {
    details.status = Number(status);
  }

  return details;
}

export function logTechnicalError(context: string, error: unknown) {
  console.error(`[${appConfig.name}] ${context}`, error);
}

export function toAppAlert(error: unknown, fallback: ErrorCode = "UNKNOWN"): AppAlertEntry {
  const { code, message, name, status } = getErrorDetails(error);
  const diagnostic = `${code} ${message}`.toLowerCase();

  if (name === "CATALOG_DUPLICATE") {
    return { title: "Name already exists", message };
  }
  if (name === "CATALOG_NAME_REQUIRED") {
    return { title: "Enter a name", message };
  }

  const aiProxyTitles: Record<string, string> = {
    AI_BUSY: "AI is busy",
    AI_UNAVAILABLE: "AI service unavailable",
    BAD_REQUEST: "Check the request",
    CONTENT_BLOCKED: "Content was blocked",
    FORBIDDEN: "You don't have access",
    RATE_LIMITED: "AI is busy",
    UNAUTHORIZED: "Please log in again",
  };
  if (aiProxyTitles[code]) {
    return {
      title: aiProxyTitles[code],
      message,
    };
  }

  if (
    (typeof navigator !== "undefined" && navigator.onLine === false) ||
    /network request failed|failed to fetch|networkerror|offline|err_internet_disconnected/i.test(
      diagnostic,
    )
  ) {
    return errorCatalog.NETWORK_OFFLINE;
  }

  if (
    name === "AbortError" ||
    /deadline-exceeded|timeout|timed out|abort(ed)?/i.test(diagnostic)
  ) {
    return errorCatalog.NETWORK_TIMEOUT;
  }

  const codeMap: Record<string, ErrorCode> = {
    "auth/wrong-password": "AUTH_WRONG_PASSWORD",
    "auth/invalid-credential": "AUTH_WRONG_PASSWORD",
    "auth/invalid-login-credentials": "AUTH_WRONG_PASSWORD",
    "auth/user-not-found": "AUTH_USER_NOT_FOUND",
    "auth/invalid-email": "AUTH_INVALID_EMAIL",
    "auth/email-already-in-use": "AUTH_EMAIL_IN_USE",
    "auth/credential-already-in-use": "AUTH_EMAIL_IN_USE",
    "auth/account-exists-with-different-credential": "AUTH_EMAIL_IN_USE",
    "auth/weak-password": "AUTH_WEAK_PASSWORD",
    "auth/too-many-requests": "AUTH_TOO_MANY_REQUESTS",
    "auth/user-disabled": "AUTH_SESSION_EXPIRED",
    "auth/id-token-expired": "AUTH_SESSION_EXPIRED",
    "auth/id-token-revoked": "AUTH_SESSION_EXPIRED",
    "auth/expired-action-code": "AUTH_SESSION_EXPIRED",
    "auth/invalid-action-code": "AUTH_SESSION_EXPIRED",
    "auth/requires-recent-login": "AUTH_SESSION_EXPIRED",
    "auth/popup-closed-by-user": "AUTH_GOOGLE_CANCELLED",
    "auth/cancelled-popup-request": "AUTH_GOOGLE_CANCELLED",
    "auth/network-request-failed": "AUTH_NETWORK",
    "permission-denied": "DB_PERMISSION_DENIED",
    "storage/unauthorized": "DB_PERMISSION_DENIED",
    unavailable: "NETWORK_SERVER",
    "deadline-exceeded": "NETWORK_TIMEOUT",
    "invalid-argument": "VALIDATION_REQUIRED",
    "resource-exhausted": "AI_RATE_LIMIT",
    "quota-exceeded": "STORAGE_QUOTA",
  };
  const normalizedCode = code.toLowerCase();
  const codeEntry = codeMap[normalizedCode];
  if (codeEntry) return errorCatalog[codeEntry];

  if (status === 429) return errorCatalog.AI_RATE_LIMIT;
  if (status === 401) return errorCatalog.AUTH_SESSION_EXPIRED;
  if (status === 403) return errorCatalog.DB_PERMISSION_DENIED;
  if (status === 408 || status === 504) return errorCatalog.NETWORK_TIMEOUT;
  if (status !== undefined && status >= 500 && status <= 503) {
    return errorCatalog.NETWORK_SERVER;
  }

  if (/429|rate.limit/i.test(diagnostic)) return errorCatalog.AI_RATE_LIMIT;
  if (/401|unauthorized/i.test(diagnostic)) return errorCatalog.AUTH_SESSION_EXPIRED;
  if (/403|forbidden|permission.denied/i.test(diagnostic)) {
    return errorCatalog.DB_PERMISSION_DENIED;
  }
  if (/50[0-4]|server|unavailable/i.test(diagnostic)) {
    return errorCatalog.NETWORK_SERVER;
  }

  return errorCatalog[fallback];
}

export function getCatalogEntry(code: ErrorCode): AppAlertEntry {
  return errorCatalog[code];
}
