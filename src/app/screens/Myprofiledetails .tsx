import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { ArrowLeft, Trash2, ChevronRight } from "lucide-react";

export function MyProfileDetails() {
  const { user, isAuthenticated } = useApp();
  const navigate = useNavigate();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) navigate("/login");
  }, [isAuthenticated, navigate]);

  const [firstName = "", ...rest] = (user?.name || "").split(" ");
  const lastName = rest.join(" ") || "";

  const handleDelete = () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      setTimeout(() => setConfirmingDelete(false), 2500);
      return;
    }
    // TODO: wire to a real deleteAccount function once one exists in
    // AppContext — needs Firebase Auth deleteUser() + removing the
    // Firestore user doc. Not implemented yet, so this is a dead end
    // for now rather than something that silently does nothing harmful.
  };

  const fields: { label: string; value: string }[] = [
    { label: "First name", value: firstName || "Not specified" },
    { label: "Last name", value: lastName || "Not specified" },
    { label: "Gender", value: "Not specified" },
    { label: "Date of Birth", value: "Not specified" },
    { label: "Phone number", value: user?.phone || "Not specified" },
    { label: "Department", value: user?.department || "Not specified" },
    {
      label: "Level",
      value: user?.level ? `${user.level} Level` : "Not specified",
    },
    { label: "Email Address", value: user?.email || "Not specified" },
    { label: "Parent/Guardian Phone number", value: "Not specified" },
    { label: "Faculty", value: user?.faculty || "Not specified" },
    { label: "Second Choice", value: "Not specified" },
    {
      label: "User ID",
      value: user?.id ? user.id.slice(0, 14).toUpperCase() : "—",
    },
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
        {/* Header */}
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

        {/* Content card */}
        <div className="bg-white rounded-t-[28px] min-h-[calc(100vh-104px)] px-5 pt-6 pb-8">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-bold text-[#1B4D5C]">Bio</h2>
            <button
              // TODO: point at a real edit-profile screen/form once one exists
              className="text-[#3ecf62] font-bold text-sm"
            >
              Edit profile
            </button>
          </div>

          <div>
            {fields.map((field, i) => (
              <div
                key={field.label}
                style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}
                className="row-in flex items-center justify-between py-4 border-b border-[#F0F0F0]"
              >
                <span className="text-zinc-500 text-sm">{field.label}</span>
                <span className="font-bold text-[#1B4D5C] text-sm text-right">
                  {field.value}
                </span>
              </div>
            ))}
          </div>

          <button
            onClick={handleDelete}
            className={`w-full flex items-center justify-between px-4 py-4 mt-6 rounded-2xl border transition-colors ${
              confirmingDelete ? "border-red-300 bg-red-50" : "border-[#EEF0F2]"
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center">
                <Trash2 className="w-4 h-4 text-red-500" />
              </div>
              <p className="font-bold text-red-500">
                {confirmingDelete ? "Tap again to confirm" : "Delete Account"}
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-red-400" />
          </button>
        </div>
      </div>
    </div>
  );
}
