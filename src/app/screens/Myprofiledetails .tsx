import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signOut,
} from "firebase/auth";
import { ArrowLeft, ChevronRight, Trash2 } from "lucide-react";
import { auth, googleProvider } from "../../lib/firebase";
import {
  AccessStatus,
  deleteAccount,
  getAccessStatus,
} from "../../lib/account";
import { showAppAlert, showAppSuccess, showError } from "../components/AppAlert";
import { useApp } from "../context/AppContext";

type ProfileForm = {
  firstName: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  phone: string;
  parentGuardianPhone: string;
};

const GENDER_OPTIONS = ["Male", "Female", "Prefer not to say"];
const MIN_BIRTHDATE = "1900-01-01";
const MAX_NAME_LENGTH = 80;

function toLocalDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getInitialForm(
  user: ReturnType<typeof useApp>["user"],
): ProfileForm {
  const [legacyFirstName = "", ...legacyLastNameParts] = (user?.name || "").split(" ");
  return {
    firstName: user?.firstName ?? legacyFirstName,
    lastName: user?.lastName ?? legacyLastNameParts.join(" "),
    gender: user?.gender || "",
    dateOfBirth: user?.dateOfBirth || "",
    phone: user?.phone || "",
    parentGuardianPhone: user?.parentGuardianPhone || "",
  };
}

function normalizeNigerianPhone(value: string): string | null {
  const compact = value.trim().replace(/[\s()-]/g, "");
  if (!compact) return "";

  let nationalNumber: string;
  if (/^0[789]\d{9}$/.test(compact)) {
    nationalNumber = compact.slice(1);
  } else if (/^(?:\+?234)[789]\d{9}$/.test(compact)) {
    nationalNumber = compact.replace(/^\+?234/, "");
  } else if (/^[789]\d{9}$/.test(compact)) {
    nationalNumber = compact;
  } else {
    return null;
  }
  return `+234${nationalNumber}`;
}

function validateProfile(form: ProfileForm): string | null {
  for (const [label, value] of [
    ["First name", form.firstName],
    ["Last name", form.lastName],
  ]) {
    const name = value.trim();
    if (!name) return `${label} is required.`;
    if (name.length > MAX_NAME_LENGTH) {
      return `${label} must be ${MAX_NAME_LENGTH} characters or fewer.`;
    }
    if (!/^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u.test(name)) {
      return `${label} can contain letters, spaces, apostrophes, periods, and hyphens.`;
    }
  }

  if (!GENDER_OPTIONS.includes(form.gender)) {
    return "Select a gender option.";
  }

  const [year, month, day] = form.dateOfBirth.split("-").map(Number);
  const birthDate = new Date(Date.UTC(year, month - 1, day));
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(form.dateOfBirth) ||
    birthDate.getUTCFullYear() !== year ||
    birthDate.getUTCMonth() !== month - 1 ||
    birthDate.getUTCDate() !== day ||
    form.dateOfBirth >= toLocalDateInputValue(new Date()) ||
    form.dateOfBirth < MIN_BIRTHDATE
  ) {
    return "Enter a real date of birth between 1 January 1900 and yesterday.";
  }

  if (form.phone.trim() && normalizeNigerianPhone(form.phone) === null) {
    return "Enter a valid Nigerian phone number, such as 08031234567 or +2348031234567.";
  }
  if (
    form.parentGuardianPhone.trim() &&
    normalizeNigerianPhone(form.parentGuardianPhone) === null
  ) {
    return "Enter a valid Nigerian parent/guardian phone number.";
  }
  return null;
}

function formatRemaining(expiry: string, now: number): string {
  const milliseconds = new Date(expiry).getTime() - now;
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
    return `Expired ${new Date(expiry).toLocaleDateString()}`;
  }
  const days = Math.floor(milliseconds / 86_400_000);
  const hours = Math.floor((milliseconds % 86_400_000) / 3_600_000);
  const remaining =
    days > 0
      ? `${days} day${days === 1 ? "" : "s"}${hours ? `, ${hours} hour${hours === 1 ? "" : "s"}` : ""} remaining`
      : `${Math.max(1, hours)} hour${hours === 1 ? "" : "s"} remaining`;
  return `${remaining} (expires ${new Date(expiry).toLocaleDateString()})`;
}

function clearIndexedDatabases(): Promise<void> {
  if (typeof indexedDB === "undefined") return Promise.resolve();

  const factory = indexedDB as IDBFactory & {
    databases?: () => Promise<{ name?: string }[]>;
  };
  const names = new Set(["arcada-offline", "firebaseLocalStorageDb"]);

  return (factory.databases ? factory.databases() : Promise.resolve([])).then(
    (databases) => {
      databases.forEach((database) => {
        if (database.name) names.add(database.name);
      });
      return Promise.all(
        Array.from(names, (name) =>
          new Promise<void>((resolve, reject) => {
            const request = indexedDB.deleteDatabase(name);
            request.onsuccess = () => resolve();
            request.onerror = () =>
              reject(request.error || new Error(`Could not clear ${name}.`));
            request.onblocked = () =>
              reject(new Error(`Close other app tabs to clear ${name}.`));
          }),
        ),
      );
    },
  ).then(() => undefined);
}

export function MyProfileDetails() {
  const {
    user,
    isAuthenticated,
    logout,
    departments,
    faculties,
    saveProfileDetails,
  } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState<ProfileForm>(() => getInitialForm(user));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [accessStatus, setAccessStatus] = useState<AccessStatus | null>(null);
  const [accessError, setAccessError] = useState("");
  const [now, setNow] = useState(Date.now());
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine,
  );
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const googleSignIn = Boolean(
    auth.currentUser?.providerData.some(
      (provider) => provider.providerId === GoogleAuthProvider.PROVIDER_ID,
    ),
  );
  const passwordSignIn = Boolean(
    auth.currentUser?.providerData.some(
      (provider) => provider.providerId === EmailAuthProvider.PROVIDER_ID,
    ),
  );
  const paidSubscriptionActive = Boolean(
    accessStatus?.subscriptionExpiresAt &&
      new Date(accessStatus.subscriptionExpiresAt).getTime() > now,
  );

  useEffect(() => {
    if (!isAuthenticated) navigate("/login");
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    const updateOnlineStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
    };
  }, []);

  useEffect(() => {
    setForm(getInitialForm(user));
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!isOnline) {
      setAccessError("Connect to the internet to load subscription status.");
      return () => {
        active = false;
      };
    }
    getAccessStatus()
      .then((status) => {
        if (active) {
          setAccessStatus(status);
          setAccessError("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setAccessError(
            error instanceof Error
              ? error.message
              : "Subscription status couldn't be loaded.",
          );
        }
      });
    const interval = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [isOnline]);

  const firstName = form.firstName.trim();
  const lastName = form.lastName.trim();
  const departmentLabel =
    departments.find((item) => item.id === user?.department)?.name ||
    user?.department ||
    "Not specified";
  const facultyLabel =
    faculties.find((item) => item.id === user?.faculty)?.name ||
    user?.faculty ||
    "Not specified";
  const accessExpiry =
    accessStatus?.subscriptionExpiresAt ||
    (accessStatus?.trialEndsAt &&
    new Date(accessStatus.trialEndsAt).getTime() > now
      ? accessStatus.trialEndsAt
      : null);
  const subscriptionLabel = accessError
    ? accessError
    : accessExpiry
      ? formatRemaining(accessExpiry, now)
      : "No active subscription";
  const activePlanMessage = useMemo(() => {
    if (!paidSubscriptionActive || !accessStatus?.subscriptionExpiresAt) {
      return "";
    }
    return `You can delete your account after ${new Date(
      accessStatus.subscriptionExpiresAt,
    ).toLocaleDateString()}.`;
  }, [accessStatus?.subscriptionExpiresAt, paidSubscriptionActive]);

  const updateForm = (key: keyof ProfileForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFormError("");
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isOnline) {
      const message = "Connect to the internet before saving profile changes.";
      setFormError(message);
      showAppAlert({ title: "You're offline", message });
      return;
    }
    const validationError = validateProfile(form);
    if (validationError) {
      setFormError(validationError);
      showAppAlert({ title: "Check your details", message: validationError });
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      await saveProfileDetails({
        firstName,
        lastName,
        gender: form.gender,
        dateOfBirth: form.dateOfBirth,
        phone: normalizeNigerianPhone(form.phone) || "",
        parentGuardianPhone:
          normalizeNigerianPhone(form.parentGuardianPhone) || "",
      });
      setForm((current) => ({
        ...current,
        firstName,
        lastName,
        phone: normalizeNigerianPhone(current.phone) || "",
        parentGuardianPhone:
          normalizeNigerianPhone(current.parentGuardianPhone) || "",
      }));
      setEditing(false);
      showAppSuccess("Profile updated", "Your personal details were saved.");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Your profile changes couldn't be saved.",
      );
      showError(error, "Save profile details", "DB_SAVE_FAILED");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (event: React.FormEvent) => {
    event.preventDefault();
    if (deletePhrase !== "DELETE" || deleting) return;
    if (!isOnline) {
      setDeleteError("Connect to the internet before deleting your account.");
      return;
    }
    if (paidSubscriptionActive) {
      setDeleteError(activePlanMessage);
      return;
    }

    setDeleting(true);
    setDeleteError("");
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error("Please sign in again to continue.");
      if (googleSignIn) {
        await reauthenticateWithPopup(currentUser, googleProvider);
      } else if (passwordSignIn && currentUser.email) {
        if (!password) {
          throw new Error("Enter your password to confirm your identity.");
        }
        await reauthenticateWithCredential(
          currentUser,
          EmailAuthProvider.credential(currentUser.email, password),
        );
      } else {
        throw new Error(
          "This sign-in method cannot be re-authenticated here. Sign in with Google or email and password, then retry.",
        );
      }

      await currentUser.getIdToken(true);
      await deleteAccount();
      try {
        await logout(true);
      } catch (error) {
        showError(error, "Sign out after account deletion", "AUTH_NETWORK");
        await signOut(auth);
      }
      try {
        localStorage.clear();
      } catch (error) {
        showError(error, "Clear local account data", "STORAGE_UNAVAILABLE");
      }
      try {
        sessionStorage.clear();
      } catch (error) {
        showError(error, "Clear session account data", "STORAGE_UNAVAILABLE");
      }
      try {
        await clearIndexedDatabases();
      } catch (error) {
        showError(error, "Clear local account data", "STORAGE_UNAVAILABLE");
      }
      showAppSuccess(
        "Account deleted",
        "Your account and personal data have been removed.",
      );
      navigate("/onboarding", { replace: true });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Your account couldn't be deleted. Please retry.";
      setDeleteError(message);
      showError(error, "Delete account", "AUTH_NETWORK");
    } finally {
      setDeleting(false);
    }
  };

  const cancelEditing = () => {
    setForm(getInitialForm(user));
    setFormError("");
    setEditing(false);
  };

  const fields: { label: string; value: string }[] = [
    { label: "Department", value: departmentLabel },
    {
      label: "Level",
      value: user?.level
        ? `${user.level.replace(/\s+Level$/i, "")} Level`
        : "Not specified",
    },
    { label: "Email Address", value: user?.email || "Not specified" },
    { label: "Faculty", value: facultyLabel },
    {
      label: "User ID",
      value: user?.id ? user.id.slice(0, 14).toUpperCase() : "—",
    },
    { label: "Subscription", value: subscriptionLabel },
  ];

  return (
    <div className="min-h-screen bg-[#1B4D5C]">
      <style>{`
        @keyframes rowIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .row-in { animation: rowIn 0.3s ease-out both; }
      `}</style>

      <div className="max-w-screen-sm mx-auto">
        <div className="flex items-center gap-4 px-5 pt-5 pb-8">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white flex items-center justify-center"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-[#1B4D5C]" />
          </button>
          <h1 className="text-xl font-bold text-white">My Profile</h1>
        </div>

        <div className="bg-white rounded-t-[28px] min-h-[calc(100vh-104px)] px-5 pt-6 pb-8">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-bold text-[#1B4D5C]">Bio</h2>
            <button
              type="button"
              onClick={() => {
                if (editing) cancelEditing();
                else setEditing(true);
              }}
              className="text-[#3ecf62] font-bold text-sm"
            >
              {editing ? "Cancel" : "Edit profile"}
            </button>
          </div>

          <form onSubmit={handleSave}>
            <div>
              <ProfileRow label="First name">
                {editing ? (
                  <ProfileInput
                    value={form.firstName}
                    onChange={(value) => updateForm("firstName", value)}
                    ariaLabel="First name"
                    maxLength={MAX_NAME_LENGTH}
                  />
                ) : (
                  form.firstName || "Not specified"
                )}
              </ProfileRow>
              <ProfileRow label="Last name">
                {editing ? (
                  <ProfileInput
                    value={form.lastName}
                    onChange={(value) => updateForm("lastName", value)}
                    ariaLabel="Last name"
                    maxLength={MAX_NAME_LENGTH}
                  />
                ) : (
                  form.lastName || "Not specified"
                )}
              </ProfileRow>
              <ProfileRow label="Gender">
                {editing ? (
                  <select
                    aria-label="Gender"
                    required
                    value={form.gender}
                    onChange={(event) => updateForm("gender", event.target.value)}
                    className="w-full max-w-[190px] rounded-md border border-[#D7E4E8] bg-white px-2 py-2 text-sm text-[#1B4D5C]"
                  >
                    <option value="" disabled>
                      Select gender
                    </option>
                    {GENDER_OPTIONS.map((gender) => (
                      <option key={gender} value={gender}>
                        {gender}
                      </option>
                    ))}
                  </select>
                ) : (
                  form.gender || "Not specified"
                )}
              </ProfileRow>
              <ProfileRow label="Date of Birth">
                {editing ? (
                  <input
                    aria-label="Date of birth"
                    type="date"
                    required
                    min={MIN_BIRTHDATE}
                    max={(() => {
                      const yesterday = new Date();
                      yesterday.setDate(yesterday.getDate() - 1);
                      return toLocalDateInputValue(yesterday);
                    })()}
                    value={form.dateOfBirth}
                    onChange={(event) =>
                      updateForm("dateOfBirth", event.target.value)
                    }
                    className="w-full max-w-[190px] rounded-md border border-[#D7E4E8] bg-white px-2 py-2 text-sm text-[#1B4D5C]"
                  />
                ) : (
                  form.dateOfBirth || "Not specified"
                )}
              </ProfileRow>
              <ProfileRow label="Phone number">
                {editing ? (
                  <ProfileInput
                    value={form.phone}
                    onChange={(value) => updateForm("phone", value)}
                    ariaLabel="Phone number"
                    type="tel"
                    placeholder="08031234567"
                  />
                ) : (
                  form.phone || "Not specified"
                )}
              </ProfileRow>
              <ProfileRow label="Parent/Guardian Phone number">
                {editing ? (
                  <ProfileInput
                    value={form.parentGuardianPhone}
                    onChange={(value) =>
                      updateForm("parentGuardianPhone", value)
                    }
                    ariaLabel="Parent or guardian phone number"
                    type="tel"
                    placeholder="Optional"
                  />
                ) : (
                  form.parentGuardianPhone || "Not specified"
                )}
              </ProfileRow>

              {fields.map((field, index) => (
                <ProfileRow key={field.label} label={field.label} index={index + 6}>
                  {field.label === "Subscription" && !accessStatus && !accessError
                    ? "Loading..."
                    : field.value}
                </ProfileRow>
              ))}
            </div>

            {editing && (
              <>
                {formError && (
                  <p role="alert" className="mt-4 text-sm text-red-600">
                    {formError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={saving || !isOnline}
                  className="w-full flex items-center justify-center px-4 py-3 mt-5 rounded-xl bg-[#3ecf62] font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save changes"}
                </button>
                {!isOnline && (
                  <p role="status" className="mt-2 text-sm text-red-600">
                    Connect to the internet before saving profile changes.
                  </p>
                )}
              </>
            )}
          </form>

          <button
            type="button"
            onClick={() => {
              setDeleteError("");
              setDeletePhrase("");
              setPassword("");
              setDeleteModalOpen(true);
            }}
            className="w-full flex items-center justify-between px-4 py-4 mt-6 rounded-2xl border border-red-200 bg-red-50 transition-colors hover:bg-red-100"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center">
                <Trash2 className="w-4 h-4 text-red-500" />
              </div>
              <p className="font-bold text-red-600">Delete account</p>
            </div>
            <ChevronRight className="w-5 h-5 text-red-400" />
          </button>
        </div>
      </div>

      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-5"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
          >
            <h2 id="delete-account-title" className="text-lg font-bold text-red-600">
              Delete account
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              This permanently removes your account and personal data. Type{" "}
              <strong>DELETE</strong> to continue.
            </p>
            {paidSubscriptionActive ? (
              <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                {activePlanMessage}
              </p>
            ) : (
              <form onSubmit={handleDelete} className="mt-4 space-y-3">
                <label className="block text-sm font-medium text-[#1B4D5C]">
                  Type DELETE
                  <input
                    autoComplete="off"
                    value={deletePhrase}
                    onChange={(event) => setDeletePhrase(event.target.value)}
                    className="mt-1 h-11 w-full rounded-md border border-[#D7E4E8] px-3 text-sm"
                  />
                </label>
                {!googleSignIn && passwordSignIn && (
                  <label className="block text-sm font-medium text-[#1B4D5C]">
                    Current password
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="mt-1 h-11 w-full rounded-md border border-[#D7E4E8] px-3 text-sm"
                    />
                  </label>
                )}
                {googleSignIn && (
                  <p className="text-xs text-zinc-500">
                    You’ll confirm your Google account in a sign-in popup.
                  </p>
                )}
                {!isOnline && (
                  <p role="alert" className="text-sm text-red-600">
                    Connect to the internet before deleting your account.
                  </p>
                )}
                {deleteError && (
                  <p role="alert" className="text-sm text-red-600">
                    {deleteError}
                  </p>
                )}
                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setDeleteModalOpen(false)}
                    disabled={deleting}
                    className="flex-1 rounded-xl border border-[#D7E4E8] px-3 py-3 font-semibold text-[#1B4D5C]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      deleting ||
                      deletePhrase !== "DELETE" ||
                      !isOnline
                    }
                    className="flex-1 rounded-xl bg-red-600 px-3 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deleting ? "Deleting..." : "Delete account"}
                  </button>
                </div>
              </form>
            )}
            {paidSubscriptionActive && (
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="mt-4 w-full rounded-xl border border-[#D7E4E8] px-3 py-3 font-semibold text-[#1B4D5C]"
              >
                Close
              </button>
            )}
            {!paidSubscriptionActive && accessError && (
              <p className="mt-3 text-xs text-zinc-500">
                {accessError} The server will still check your plan before
                processing deletion.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileRow({
  label,
  children,
  index = 0,
}: {
  label: string;
  children: React.ReactNode;
  index?: number;
}) {
  return (
    <div
      style={{ animationDelay: `${Math.min(index, 20) * 30}ms` }}
      className="row-in flex items-center justify-between gap-4 py-4 border-b border-[#F0F0F0]"
    >
      <span className="shrink-0 text-zinc-500 text-sm">{label}</span>
      <div className="min-w-0 flex-1 text-right font-bold text-[#1B4D5C] text-sm">
        {children}
      </div>
    </div>
  );
}

function ProfileInput({
  value,
  onChange,
  ariaLabel,
  maxLength,
  type = "text",
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  maxLength?: number;
  type?: string;
  placeholder?: string;
}) {
  return (
    <input
      aria-label={ariaLabel}
      type={type}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-md border border-[#D7E4E8] px-2 py-2 text-right text-sm font-medium text-[#1B4D5C]"
    />
  );
}
