import { appConfig } from "../../config/appConfig";

export type AlertAction = {
  label: string;
  href?: string;
  retry?: boolean;
};

export type AppAlertEntry = {
  title: string;
  message: string;
  action?: AlertAction;
};

export const errorCatalog = {
  UNKNOWN: {
    title: "Couldn't complete that",
    message: "Something didn't work. Try again, or wait a few minutes if this continues.",
  },
  NETWORK_OFFLINE: {
    title: "You're offline",
    message: "Check your internet connection. Downloaded questions and saved work can still be used.",
    action: { label: "Retry", retry: true },
  },
  NETWORK_TIMEOUT: {
    title: "It took too long",
    message: "The connection is slow or the server didn't respond. Check your signal and try again.",
    action: { label: "Retry", retry: true },
  },
  NETWORK_SERVER: {
    title: `${appConfig.name} can't reach the server`,
    message: "This is on our side. Try again in a few minutes.",
    action: { label: "Retry", retry: true },
  },
  AUTH_WRONG_PASSWORD: {
    title: "Check your password",
    message: "The password you entered doesn't match this account.",
  },
  AUTH_USER_NOT_FOUND: {
    title: "Account not found",
    message: "No account matches this email. Check the email or create an account.",
  },
  AUTH_INVALID_EMAIL: {
    title: "Check your email",
    message: "Enter a valid email address, like name@example.com.",
  },
  AUTH_EMAIL_IN_USE: {
    title: "Email already used",
    message: "An account already exists with this email. Log in or reset your password.",
  },
  AUTH_WEAK_PASSWORD: {
    title: "Choose a stronger password",
    message: "Use at least 6 characters and avoid using a password you use elsewhere.",
  },
  AUTH_TOO_MANY_REQUESTS: {
    title: "Too many tries",
    message: "Wait a moment before trying again.",
  },
  AUTH_SESSION_EXPIRED: {
    title: "Please log in again",
    message: "Your sign-in session has ended. Log in again to continue.",
    action: { label: "Log in", href: "/login" },
  },
  AUTH_GOOGLE_CANCELLED: {
    title: "Sign-in cancelled",
    message: "Google sign-in wasn't completed. Try again when you're ready.",
  },
  AUTH_NETWORK: {
    title: "Couldn't sign in",
    message: "Check your internet connection and try again.",
    action: { label: "Retry", retry: true },
  },
  RESET_LINK_SENT: {
    title: "Reset link sent",
    message: "Check your email for a link to reset your password.",
  },
  DB_PERMISSION_DENIED: {
    title: "You don't have access",
    message: "This account can't complete that action. Log out and back in, or contact support.",
  },
  DB_NOT_FOUND: {
    title: "Couldn't find it",
    message: "The item may have been removed. Refresh the page and try again.",
  },
  DB_SAVE_FAILED: {
    title: "Couldn't save it",
    message: "Your changes weren't saved. Check your connection and try again.",
    action: { label: "Retry", retry: true },
  },
  STORAGE_QUOTA: {
    title: "Device storage is full",
    message: "Free some device storage, then try downloading again.",
  },
  STORAGE_UNAVAILABLE: {
    title: "Storage isn't available",
    message: "Your browser blocked local storage. Allow site storage and try again.",
  },
  QUESTIONS_LOAD_FAILED: {
    title: "Couldn't load questions",
    message: "Check your connection and try again. Downloaded questions can still be used offline.",
    action: { label: "Retry", retry: true },
  },
  QUESTIONS_SAVE_FAILED: {
    title: "Couldn't save questions",
    message: "The questions weren't saved. Check your connection and try again.",
    action: { label: "Retry", retry: true },
  },
  QUESTIONS_DOWNLOAD_FAILED: {
    title: "Couldn't download questions",
    message: "Check your connection and device storage, then try again.",
    action: { label: "Download again", retry: true },
  },
  QUESTIONS_EXTRACT_FAILED: {
    title: "Couldn't read the document",
    message: "Check the file and internet connection, then upload it again.",
    action: { label: "Try again", retry: true },
  },
  QUESTIONS_PARTIAL_EXTRACTION: {
    title: "Some pages couldn't be read",
    message: "We recovered the readable questions. Review the results and re-upload failed pages.",
  },
  AI_FAILED: {
    title: "Couldn't get an AI answer",
    message: "The AI service didn't respond. Check your connection and try again.",
    action: { label: "Retry", retry: true },
  },
  AI_RATE_LIMIT: {
    title: "AI is busy",
    message: "Too many requests are being handled. Wait a few minutes and try again.",
  },
  AI_INVALID_RESPONSE: {
    title: "AI gave an incomplete answer",
    message: "No answer was saved. Review the question and try AI again.",
    action: { label: "Retry", retry: true },
  },
  VALIDATION_REQUIRED: {
    title: "Complete the required fields",
    message: "Fill in every highlighted field before continuing.",
  },
  PWA_INSTALL_FAILED: {
    title: `Couldn't install ${appConfig.name}`,
    message: `Your browser couldn't add ${appConfig.name}. You can keep using it in this tab.`,
  },
  CATALOG_LOAD_FAILED: {
    title: "Couldn't load the catalog",
    message: "Check your connection and try again. Previously downloaded questions remain available offline.",
  },
} satisfies Record<string, AppAlertEntry>;

export type ErrorCode = keyof typeof errorCatalog;
