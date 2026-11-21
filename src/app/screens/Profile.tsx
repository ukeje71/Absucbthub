import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Header } from "../components/Header";
import {
  User,
  Bell,
  AlertCircle,
  KeyRound,
  Power,
  ChevronRight,
  Settings,
  Copy,
  Check,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  createAdminRequest,
  getCurrentUserRequest,
  AdminRequest,
} from "../../lib/adminRequests";
import { showAppSuccess, showCatalogAlert, showError } from "../components/AppAlert";

export function Profile() {
  const { user, logout, isAuthenticated, departments } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  const [copied, setCopied] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [reason, setReason] = useState("");
  const [department, setDepartment] = useState(user?.department || "");
  const [requestLoading, setRequestLoading] = useState(true);
  const [submittingRequest, setSubmittingRequest] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    getCurrentUserRequest(user.id)
      .then(setRequests)
      .catch((error) => showError(error, "Check admin request", "DB_PERMISSION_DENIED"))
      .finally(() => setRequestLoading(false));
  }, [user?.id]);

  const pendingRequest = requests.find(
    (request) => request.status === "pending",
  );
  const latestResolvedRequest = requests.find(
    (request) => request.status !== "pending",
  );

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || reason.trim().length < 10) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setSubmittingRequest(true);
    try {
      const currentRequests = await getCurrentUserRequest(user.id);
      if (currentRequests.some((request) => request.status === "pending")) {
        setRequests(currentRequests);
        setShowRequestForm(false);
        showAppSuccess("Request under review", "We’ll notify you when an administrator responds.");
        return;
      }
      const request = {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        reason: reason.trim(),
        department: department || null,
        status: "pending" as const,
        createdAt: Date.now(),
        resolvedAt: null,
      };
      await createAdminRequest(request);
      setRequests([{ id: "local", ...request }]);
      setReason("");
      setShowRequestForm(false);
      showAppSuccess("Request submitted", "An administrator will review it. Check back for a decision.");
    } catch (error) {
      showError(error, "Submit admin request", "DB_SAVE_FAILED", () => submitRequest({ preventDefault: () => {} } as React.FormEvent));
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleCopyId = async () => {
    if (!user?.id) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      showError(error, "Copy profile ID", "STORAGE_UNAVAILABLE");
    }
  };

  const handleLogout = async () => {
    if (!confirmingLogout) {
      setConfirmingLogout(true);
      setTimeout(() => setConfirmingLogout(false), 2500);
      return;
    }
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-white pb-24">
      <style>{`
        @keyframes rowIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes blobDrift {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(-4px, 4px) scale(1.05); }
        }
        .row-in { animation: rowIn 0.35s ease-out both; }
        .blob-drift { animation: blobDrift 6s ease-in-out infinite; }
      `}</style>

      <Header />

      <div className="max-w-screen-sm mx-auto px-5">
        <h1 className="text-2xl font-bold text-[#1B4D5C] pt-2 pb-4">
          My Account
        </h1>

        {/* User ID card */}
        <div className="relative overflow-hidden rounded-2xl bg-[#3ecf62] p-5 mb-6">
          <div className="blob-drift absolute -right-6 -top-8 w-32 h-32 rounded-full bg-white/10" />
          <div className="blob-drift absolute right-8 bottom-0 w-20 h-20 rounded-full bg-white/10" />

          <button
            className="absolute top-4 right-4 text-white/90 transition-transform duration-300 hover:rotate-45"
            aria-label="Settings"
          >
            <Settings className="w-6 h-6" />
          </button>

          <button
            onClick={handleCopyId}
            className="relative z-10 text-left"
            aria-label="Copy user ID"
          >
            <p className="text-white/80 text-sm">User ID</p>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-white font-bold text-lg tracking-wide">
                {user?.id ? user.id.slice(0, 14).toUpperCase() : "—"}
              </p>
              {copied ? (
                <Check className="w-4 h-4 text-white" />
              ) : (
                <Copy className="w-4 h-4 text-white/70" />
              )}
            </div>
          </button>
        </div>

        {/* Account rows */}
        <div className="space-y-3">
          <AccountRow
            icon={User}
            label="My Profile"
            delay={0}
            onClick={() => navigate("/profile/details")}
          />
          <AccountRow
            icon={Bell}
            label="Notifications"
            delay={40}
            onClick={() => navigate("/notifications")}
          />
          <AccountRow
            icon={AlertCircle}
            label="About us"
            delay={80}
            onClick={() => navigate("/about")}
          />
          <AccountRow
            icon={KeyRound}
            label="Change Password"
            delay={120}
            onClick={() => navigate("/profile/change-password")}
          />
          {!requestLoading && !pendingRequest && !latestResolvedRequest && (
            <AccountRow
              icon={Settings}
              label="Request Admin Access"
              delay={160}
              onClick={() => setShowRequestForm(true)}
            />
          )}

          {!requestLoading &&
            (pendingRequest || latestResolvedRequest || showRequestForm) && (
              <div
                className="row-in rounded-2xl border border-[#D7E4E8] p-4"
                style={{ animationDelay: "160ms" }}
              >
                {pendingRequest ? (
                  <p className="font-bold text-[#1B4D5C]">
                    Your request is under review
                  </p>
                ) : latestResolvedRequest && !showRequestForm ? (
                  <div className="space-y-3">
                    <p className="font-bold text-[#1B4D5C]">
                      {latestResolvedRequest.status === "approved"
                        ? "Your request was approved"
                        : "Your request was denied"}
                    </p>
                    {latestResolvedRequest.status === "denied" && (
                      <Button
                        onClick={() => setShowRequestForm(true)}
                        variant="outline"
                        className="border-[#3ecf62] text-[#1B4D5C]"
                      >
                        Request Admin Access
                      </Button>
                    )}
                  </div>
                ) : (
                  <form onSubmit={submitRequest} className="space-y-4">
                    <div>
                      <h2 className="font-bold text-[#1B4D5C]">
                        Request Admin Access
                      </h2>
                      <p className="mt-1 text-sm text-zinc-500">
                        Tell us why you need access.
                      </p>
                    </div>
                    <Input
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      minLength={10}
                      required
                      placeholder="Reason for your request"
                    />
                    <select
                      value={department}
                      onChange={(event) => setDepartment(event.target.value)}
                      className="h-11 w-full rounded-sm border border-[#D7E4E8] bg-white px-3 text-sm text-[#1B4D5C]"
                      aria-label="Department"
                    >
                      <option value="">Department (optional)</option>
                      {departments.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="submit"
                      disabled={submittingRequest || reason.trim().length < 10}
                      className="bg-[#3ecf62] hover:bg-[#2bbd52]"
                    >
                      {submittingRequest ? "Submitting..." : "Submit request"}
                    </Button>
                  </form>
                )}
              </div>
            )}

          <button
            onClick={handleLogout}
            style={{ animationDelay: "160ms" }}
            className={`row-in w-full flex items-center justify-between px-4 py-4 rounded-2xl border transition-colors ${
              confirmingLogout ? "border-red-300 bg-red-50" : "border-[#EEF0F2]"
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                <Power className="w-5 h-5 text-red-500" />
              </div>
              <p className="font-bold text-red-500">
                {confirmingLogout ? "Tap again to confirm" : "Log out"}
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-red-400" />
          </button>
        </div>

        <p className="text-center text-zinc-400 text-xs mt-6">
          ABSU Past Questions v1.0.0
        </p>
      </div>

      <BottomNav />
    </div>
  );
}

function AccountRow({
  icon: Icon,
  label,
  onClick,
  delay = 0,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  delay?: number;
}) {
  return (
    <button
      onClick={onClick}
      style={{ animationDelay: `${delay}ms` }}
      className="row-in w-full flex items-center justify-between px-4 py-4 rounded-2xl border border-[#EEF0F2] hover:border-[#3ecf62] transition-colors"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#E9F9F1] flex items-center justify-center">
          <Icon className="w-5 h-5 text-[#3ecf62]" />
        </div>
        <p className="font-bold text-[#1B4D5C]">{label}</p>
      </div>
      <ChevronRight className="w-5 h-5 text-[#3ecf62]" />
    </button>
  );
}
