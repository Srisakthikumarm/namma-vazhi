"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, MessageSquarePlus, Send, X } from "lucide-react";
import type { BusReportCategory } from "@/lib/types";

interface ReportBusModalProps {
  open: boolean;
  onClose: () => void;
  defaultDistrict?: string;
  defaultBusNumber?: string;
  defaultOrigin?: string;
  defaultDestination?: string;
  defaultRouteId?: string | null;
  defaultTripId?: string | null;
  defaultCategory?: BusReportCategory;
  districts: string[];
}

const REPORT_TYPES: Array<{
  value: BusReportCategory;
  label: string;
  hint: string;
}> = [
  {
    value: "bus_not_coming",
    label: "Bus Not Coming",
    hint: "Scheduled bus did not arrive or service cancelled",
  },
  {
    value: "wrong_bus_number",
    label: "Different Bus Number",
    hint: "Actual bus board / number is different",
  },
  {
    value: "wrong_route_or_stop",
    label: "Different Route / Missing Stop",
    hint: "Bus goes via another stop or stops are missing",
  },
  {
    value: "wrong_timing",
    label: "Wrong Timing",
    hint: "Departure or arrival timing is different",
  },
  {
    value: "new_bus_route",
    label: "Suggest New Bus & Timing",
    hint: "Tell us a bus route, stops & timing not yet listed",
  },
];

export function ReportBusModal({
  open,
  onClose,
  defaultDistrict = "Chennai",
  defaultBusNumber = "",
  defaultOrigin = "",
  defaultDestination = "",
  defaultRouteId = null,
  defaultTripId = null,
  defaultCategory = "bus_not_coming",
  districts,
}: ReportBusModalProps) {
  const [category, setCategory] = useState<BusReportCategory>(defaultCategory);
  const [district, setDistrict] = useState(
    defaultDistrict === "All Districts" ? "Chennai" : defaultDistrict
  );
  const [busNumber, setBusNumber] = useState(defaultBusNumber);
  const [originName, setOriginName] = useState(defaultOrigin);
  const [destinationName, setDestinationName] = useState(defaultDestination);
  const [stopsText, setStopsText] = useState("");
  const [expectedTime, setExpectedTime] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterNote, setReporterNote] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCategory(defaultCategory);
    setDistrict(defaultDistrict === "All Districts" ? "Chennai" : defaultDistrict);
    setBusNumber(defaultBusNumber);
    setOriginName(defaultOrigin);
    setDestinationName(defaultDestination);
    setStopsText("");
    setExpectedTime("");
    setReporterNote("");
    setError(null);
    setSuccessMsg(null);
  }, [
    open,
    defaultCategory,
    defaultDistrict,
    defaultBusNumber,
    defaultOrigin,
    defaultDestination,
  ]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          district,
          routeId: defaultRouteId,
          tripId: defaultTripId,
          busNumber,
          originName,
          destinationName,
          stopsText,
          expectedTime,
          reporterName: reporterName || "Passenger",
          reporterNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(
          Array.isArray(json.errors)
            ? json.errors.join(" ")
            : json.error || "Could not submit feedback."
        );
      } else {
        setSuccessMsg(
          json.message ||
            "Submitted! Our Admin team will review and update the schedule."
        );
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 backdrop-blur px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <MessageSquarePlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Report Issue or Suggest New Bus
              </h2>
              <p className="text-[11px] text-slate-500">
                Helps verify routes &amp; timings across all 38 districts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close report dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">
              What happened?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {REPORT_TYPES.map((rt) => {
                const active = category === rt.value;
                return (
                  <button
                    key={rt.value}
                    type="button"
                    onClick={() => setCategory(rt.value)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? "border-blue-600 bg-blue-50/80 ring-1 ring-blue-600"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        active ? "text-blue-800" : "text-slate-800"
                      }`}
                    >
                      {rt.label}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-snug text-slate-500">
                      {rt.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                District *
              </label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              >
                {districts
                  .filter((d) => d !== "All Districts")
                  .map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Bus Number / Code
              </label>
              <input
                type="text"
                value={busNumber}
                onChange={(e) => setBusNumber(e.target.value)}
                placeholder="e.g., 21G, 10, TNSTC"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                From Stop / Stand {category === "new_bus_route" ? "*" : ""}
              </label>
              <input
                type="text"
                value={originName}
                onChange={(e) => setOriginName(e.target.value)}
                placeholder="Starting bus stand / stop"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                To Stop / Destination {category === "new_bus_route" ? "*" : ""}
              </label>
              <input
                type="text"
                value={destinationName}
                onChange={(e) => setDestinationName(e.target.value)}
                placeholder="Ending place"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Bus Timings (e.g., 06:30, 09:15)
              </label>
              <input
                type="text"
                value={expectedTime}
                onChange={(e) => setExpectedTime(e.target.value)}
                placeholder="06:30, 14:15, 19:00"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Your Name (Optional)
              </label>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Passenger"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Stops in between (comma-separated)
            </label>
            <input
              type="text"
              value={stopsText}
              onChange={(e) => setStopsText(e.target.value)}
              placeholder="e.g., Perumanallur, Pandian Nagar, Tiruppur Old Stand"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Additional Details
            </label>
            <textarea
              rows={2}
              value={reporterNote}
              onChange={(e) => setReporterNote(e.target.value)}
              placeholder="Explain what is different (e.g., 7:30 bus now comes at 7:45, or goes via bypass)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(successMsg)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Sending..." : "Submit Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
