import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { Header } from "../components/Header";
import { Check } from "lucide-react";
import { BottomNav } from "../components/BottomNav";
import { showAppSuccess, showError } from "../components/AppAlert";
import {
  initializePayment,
  recoverPayments,
  verifyPayment,
} from "../../lib/payments";

type Tab = "new" | "existing";

const PLANS = [
  {
    id: "platinum",
    price: "₦2,000.00",
    period: "for 1 year",
    label: "Platinum Activation with full access to all exams Questions.",
  },
  {
    id: "premium",
    price: "₦1,000.00",
    period: "for 1 semester (5 months)",
    label: "Premium Activation with full access to all exams Questions.",
  },
  {
    id: "basic",
    price: "₦500.00",
    period: "for 1 month",
    label: "Basic Activation with full access to all exams Questions.",
  },
];

export function Activation() {
  const { isAuthenticated } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState<Tab>("new");
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [reference, setReference] = useState("");
  const handledReturnReference = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) navigate("/login");
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const returnedReference = params.get("reference") || params.get("trxref");
    if (
      !isAuthenticated ||
      !returnedReference ||
      handledReturnReference.current === returnedReference
    ) {
      return;
    }

    handledReturnReference.current = returnedReference;
    setReference(returnedReference);
    setTab("existing");
    setConfirming(true);
    void verifyPayment(returnedReference)
      .then(() => {
        showAppSuccess(
          "Payment confirmed",
          "Your Arcada access is now active.",
        );
        navigate("/activation", { replace: true });
      })
      .catch((error) => {
        showError(error, "Verify Paystack payment", "UNKNOWN");
      })
      .finally(() => setConfirming(false));
  }, [isAuthenticated, location.search, navigate]);

  const handleStartPayment = async () => {
    if (!selectedPlan || confirming) return;
    setConfirming(true);
    try {
      const payment = await initializePayment(selectedPlan);
      if (!payment.authorization_url) {
        throw new Error("The payment server did not return a checkout link.");
      }
      window.location.assign(payment.authorization_url);
    } catch (error) {
      showError(error, "Start Paystack payment", "UNKNOWN");
      setConfirming(false);
    }
  };

  const handleRecoverPayment = async () => {
    if (confirming) return;
    setConfirming(true);
    try {
      const recovery = await recoverPayments(reference.trim() || undefined);
      const activated = recovery.results.some(
        (result) =>
          result.status === "success" || result.status === "already_processed",
      );
      if (activated) {
        showAppSuccess(
          "Activation confirmed",
          "Your Arcada access is now active.",
        );
        setReference("");
        return;
      }

      const pending = recovery.results.some(
        (result) => result.status === "pending",
      );
      showError(
        new Error(
          pending
            ? "Your payment is still being confirmed. Try again shortly."
            : "No successful pending payment was found. Check the reference and try again.",
        ),
        "Recover payment",
        "UNKNOWN",
      );
    } catch (error) {
      showError(error, "Recover payment", "UNKNOWN");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="min-h-screen bg-white pb-24">
      <style>{`
        @keyframes popIn {
          from { opacity: 0; transform: scale(0.85); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes cardIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .pop-in { animation: popIn 0.25s ease-out; }
        .card-in { animation: cardIn 0.35s ease-out both; }
      `}</style>

      <Header />

      <div className="max-w-screen-sm mx-auto">
        {/* Tabs */}
        <div className="relative bg-[#F5F6F7] px-5">
          <div className="grid grid-cols-2">
            <button
              onClick={() => setTab("new")}
              className={`py-3 text-sm font-bold transition-colors ${
                tab === "new" ? "text-[#3ecf62]" : "text-zinc-400"
              }`}
            >
              New activation
            </button>
            <button
              onClick={() => setTab("existing")}
              className={`py-3 text-sm font-bold transition-colors ${
                tab === "existing" ? "text-[#3ecf62]" : "text-zinc-400"
              }`}
            >
              Already activated?
            </button>
          </div>
          <div
            className="absolute bottom-0 h-[3px] w-1/2 bg-[#3ecf62] rounded-full transition-transform duration-300 ease-out"
            style={{
              transform:
                tab === "existing" ? "translateX(100%)" : "translateX(0)",
            }}
          />
        </div>

        {tab === "new" ? (
          <div className="px-5 pt-5">
            <p className="text-[#1B4D5C] mb-5">
              Select a plan below to get access to 500,000+ questions & answers
              across multiple Examinations.
            </p>

            <div className="space-y-3">
              {PLANS.map((plan, i) => {
                const isSelected = selectedPlan === plan.id;
                return (
                  <button
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan.id)}
                    style={{ animationDelay: `${i * 60}ms` }}
                    className={`card-in w-full text-left p-4 rounded-2xl border-2 transition-all duration-200 ${
                      isSelected
                        ? "border-[#3ecf62] bg-[#F5FBF8]"
                        : "border-[#EEF0F2]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors duration-200 ${
                          isSelected ? "border-[#3ecf62]" : "border-zinc-300"
                        }`}
                      >
                        {isSelected && (
                          <div className="pop-in w-2.5 h-2.5 rounded-full bg-[#3ecf62]" />
                        )}
                      </div>
                      <div>
                        <p className="font-bold text-[#1B4D5C]">
                          {plan.price} {plan.period}
                        </p>
                        <p className="text-zinc-400 text-sm mt-0.5">
                          {plan.label}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              disabled={!selectedPlan || confirming}
              onClick={handleStartPayment}
              className={`w-full h-14 mt-6 rounded-full font-bold text-white uppercase tracking-wide text-sm transition-all duration-300 ${
                selectedPlan
                  ? "bg-[#3ecf62] hover:bg-[#33bb7d]"
                  : "bg-[#3ecf62]/40 cursor-not-allowed"
              }`}
            >
              {confirming ? "Connecting to Paystack..." : "Continue to payment"}
            </button>
          </div>
        ) : (
          <div className="px-5 pt-5">
            <h2 className="text-2xl font-bold text-[#1B4D5C] mb-3">
              Subscription
            </h2>
            <p className="text-[#1B4D5C] leading-relaxed mb-6">
              If you already paid, we can check your pending Paystack payments
              and restore your activation.
            </p>

            <label
              htmlFor="payment-reference"
              className="block text-sm font-medium text-[#1B4D5C] mb-2"
            >
              Payment reference (optional)
            </label>
            <input
              id="payment-reference"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="Enter your Paystack reference"
              autoComplete="off"
              className="w-full h-12 px-4 rounded-xl border border-[#EEF0F2] text-[#1B4D5C] outline-none focus:border-[#3ecf62]"
            />
            <button
              onClick={handleRecoverPayment}
              disabled={confirming}
              className="w-full h-14 mt-4 rounded-full font-bold text-white uppercase tracking-wide text-sm bg-[#3ecf62] hover:bg-[#33bb7d] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              {confirming ? (
                <span className="pop-in flex items-center gap-2">
                  <Check className="w-5 h-5" />
                  Checking payment...
                </span>
              ) : (
                "Check My Payment"
              )}
            </button>
          </div>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
