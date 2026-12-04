"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, MessageSquarePlus, Send, X } from "lucide-react";
import type { BusReportCategory } from "@/lib/types";

export interface DistrictOption {
  value: string;
  label: string;
  labelTa: string;
}

interface ReportBusModalProps {
  open: boolean;
  onClose: () => void;
  lang?: "en" | "ta";
  defaultDistrict?: string;
  defaultBusNumber?: string;
  defaultOrigin?: string;
  defaultDestination?: string;
  defaultRouteId?: string | null;
  defaultTripId?: string | null;
  defaultCategory?: BusReportCategory;
  districts: Array<string | DistrictOption>;
}

const MODAL_TEXT = {
  en: {
    title: "Report Issue or Suggest New Bus",
    subtitle: "Helps verify routes & timings across all 38 districts",
    closeAria: "Close report dialog",
    whatHappened: "What happened?",
    districtLabel: "District *",
    busNumberLabel: "Bus Number / Code",
    busNumberPlaceholder: "e.g., 21G, 10, TNSTC",
    fromStopLabel: "From Stop / Stand",
    fromStopPlaceholder: "Starting bus stand / stop",
    toStopLabel: "To Stop / Destination",
    toStopPlaceholder: "Ending place",
    timingsLabel: "Bus Timings (e.g., 06:30, 09:15)",
    timingsPlaceholder: "06:30, 14:15, 19:00",
    yourNameLabel: "Your Name (Optional)",
    yourNamePlaceholder: "Passenger",
    stopsBetweenLabel: "Stops in between (comma-separated)",
    stopsBetweenPlaceholder:
      "e.g., Perumanallur, Pandian Nagar, Tiruppur Old Stand",
    additionalDetailsLabel: "Additional Details",
    additionalDetailsPlaceholder:
      "Explain what is different (e.g., 7:30 bus now comes at 7:45, or goes via bypass)...",
    submitErrorFallback: "Could not submit feedback.",
    submitSuccessFallback:
      "Submitted! Our Admin team will review and update the schedule.",
    closeBtn: "Close",
    sendingBtn: "Sending...",
    submitBtn: "Submit Report",
  },
  ta: {
    title: "சிக்கலைப் புகாரளி அல்லது புதிய பேருந்து சேர்",
    subtitle: "38 மாவட்டங்களிலும் வழித்தடங்கள் & நேரங்களைச் சரிபார்க்க உதவும்",
    closeAria: "புகார் சாளரத்தை மூடு",
    whatHappened: "என்ன நடந்தது?",
    districtLabel: "மாவட்டம் *",
    busNumberLabel: "பேருந்து எண் / குறியீடு",
    busNumberPlaceholder: "எ.கா., 21G, 10, TNSTC",
    fromStopLabel: "புறப்படும் நிறுத்தம் / நிலையம்",
    fromStopPlaceholder: "தொடங்கும் நிறுத்தம்",
    toStopLabel: "சேரும் நிறுத்தம் / இடம்",
    toStopPlaceholder: "சேருமிடம்",
    timingsLabel: "பேருந்து நேரங்கள் (எ.கா., 06:30, 09:15)",
    timingsPlaceholder: "06:30, 14:15, 19:00",
    yourNameLabel: "உங்கள் பெயர் (விருப்பம்)",
    yourNamePlaceholder: "பயணி",
    stopsBetweenLabel: "இடைப்பட்ட நிறுத்தங்கள் (கமா மூலம் பிரிக்கவும்)",
    stopsBetweenPlaceholder:
      "எ.கா., பெருமாநல்லூர், பாண்டியன் நகர், திருப்பூர் பழைய நிலையம்",
    additionalDetailsLabel: "கூடுதல் விவரங்கள்",
    additionalDetailsPlaceholder:
      "என்ன மாற்றம் என்பதைக் குறிப்பிடவும் (எ.கா., 7:30 பேருந்து இப்போது 7:45-க்கு வருகிறது, அல்லது பைபாஸ் வழியாகச் செல்கிறது)...",
    submitErrorFallback: "புகாரைச் சமர்ப்பிக்க முடியவில்லை.",
    submitSuccessFallback:
      "சமர்ப்பிக்கப்பட்டது! எங்கள் நிர்வாகக் குழு சரிபார்த்து அட்டவணையைப் புதுப்பிக்கும்.",
    closeBtn: "மூடு",
    sendingBtn: "அனுப்புகிறது...",
    submitBtn: "புகார் அனுப்பு",
  },
} as const;

const REPORT_TYPES: Array<{
  value: BusReportCategory;
  label: string;
  labelTa: string;
  hint: string;
  hintTa: string;
}> = [
  {
    value: "bus_not_coming",
    label: "Bus Not Coming",
    labelTa: "பேருந்து வரவில்லை",
    hint: "Scheduled bus did not arrive or service cancelled",
    hintTa: "அட்டவணை நேரப் பேருந்து வரவில்லை அல்லது ரத்து செய்யப்பட்டது",
  },
  {
    value: "wrong_bus_number",
    label: "Different Bus Number",
    labelTa: "வேறு பேருந்து எண்",
    hint: "Actual bus board / number is different",
    hintTa: "உண்மையான பேருந்து பலகை / எண் வேறுபடுகிறது",
  },
  {
    value: "wrong_route_or_stop",
    label: "Different Route / Missing Stop",
    labelTa: "வேறு வழித்தடம் / நிறுத்தம் இல்லை",
    hint: "Bus goes via another stop or stops are missing",
    hintTa: "பேருந்து வேறு வழியாகச் செல்கிறது அல்லது நிறுத்தங்கள் இல்லை",
  },
  {
    value: "wrong_timing",
    label: "Wrong Timing",
    labelTa: "தவறான நேரம்",
    hint: "Departure or arrival timing is different",
    hintTa: "புறப்படும் அல்லது வரும் நேரம் வேறுபடுகிறது",
  },
  {
    value: "new_bus_route",
    label: "Suggest New Bus & Timing",
    labelTa: "புதிய பேருந்து & நேரத்தைப் பரிந்துரை",
    hint: "Tell us a bus route, stops & timing not yet listed",
    hintTa: "பட்டியலில் இல்லாத பேருந்து வழி, நிறுத்தங்கள் & நேரத்தைத் தெரிவிக்கவும்",
  },
];

export function ReportBusModal({
  open,
  onClose,
  lang = "en",
  defaultDistrict = "Chennai",
  defaultBusNumber = "",
  defaultOrigin = "",
  defaultDestination = "",
  defaultRouteId = null,
  defaultTripId = null,
  defaultCategory = "bus_not_coming",
  districts,
}: ReportBusModalProps) {
  const t = MODAL_TEXT[lang];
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
            : json.error || t.submitErrorFallback
        );
      } else {
        setSuccessMsg(
          lang === "ta"
            ? t.submitSuccessFallback
            : json.message || t.submitSuccessFallback
        );
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const normalizedDistricts: DistrictOption[] = districts
    .map((d) =>
      typeof d === "string"
        ? { value: d, label: d, labelTa: d }
        : d
    )
    .filter((d) => d.value !== "All Districts");

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-100 bg-white/95 backdrop-blur px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <MessageSquarePlus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold leading-snug text-slate-900">
                {t.title}
              </h2>
              <p className="text-[11px] leading-snug text-slate-500">
                {t.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label={t.closeAria}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">
              {t.whatHappened}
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
                      {lang === "ta" ? rt.labelTa : rt.label}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-snug text-slate-500">
                      {lang === "ta" ? rt.hintTa : rt.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.districtLabel}
              </label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              >
                {normalizedDistricts.map((d) => (
                  <option key={d.value} value={d.value}>
                    {lang === "ta" ? d.labelTa : d.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.busNumberLabel}
              </label>
              <input
                type="text"
                value={busNumber}
                onChange={(e) => setBusNumber(e.target.value)}
                placeholder={t.busNumberPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fromStopLabel} {category === "new_bus_route" ? "*" : ""}
              </label>
              <input
                type="text"
                value={originName}
                onChange={(e) => setOriginName(e.target.value)}
                placeholder={t.fromStopPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.toStopLabel} {category === "new_bus_route" ? "*" : ""}
              </label>
              <input
                type="text"
                value={destinationName}
                onChange={(e) => setDestinationName(e.target.value)}
                placeholder={t.toStopPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.timingsLabel}
              </label>
              <input
                type="text"
                value={expectedTime}
                onChange={(e) => setExpectedTime(e.target.value)}
                placeholder={t.timingsPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.yourNameLabel}
              </label>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder={t.yourNamePlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {t.stopsBetweenLabel}
            </label>
            <input
              type="text"
              value={stopsText}
              onChange={(e) => setStopsText(e.target.value)}
              placeholder={t.stopsBetweenPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {t.additionalDetailsLabel}
            </label>
            <textarea
              rows={2}
              value={reporterNote}
              onChange={(e) => setReporterNote(e.target.value)}
              placeholder={t.additionalDetailsPlaceholder}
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
              {t.closeBtn}
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(successMsg)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? t.sendingBtn : t.submitBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
