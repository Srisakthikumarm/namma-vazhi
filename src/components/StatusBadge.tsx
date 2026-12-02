import { AlertTriangle, CalendarClock, CheckCircle2, HelpCircle } from "lucide-react";
import type { InformationState } from "@/lib/types";

const STATE_STYLES: Record<
  InformationState,
  {
    bg: string;
    border: string;
    text: string;
    label: string;
    description: string;
  }
> = {
  Estimated: {
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    text: "text-emerald-800",
    label: "Estimated",
    description: "Estimated progress from verified timetable",
  },
  Scheduled: {
    bg: "bg-sky-50",
    border: "border-sky-200",
    text: "text-sky-800",
    label: "Scheduled",
    description: "Scheduled timetable arrival",
  },
  Outdated: {
    bg: "bg-orange-50",
    border: "border-orange-200",
    text: "text-orange-800",
    label: "Outdated",
    description: "Schedule source is older than threshold",
  },
  Unavailable: {
    bg: "bg-stone-100",
    border: "border-stone-200",
    text: "text-stone-600",
    label: "Unavailable",
    description: "Timing unavailable",
  },
};

export function StatusBadge({
  state,
  compact = false,
}: {
  state: InformationState;
  compact?: boolean;
}) {
  const style = STATE_STYLES[state];
  const Icon =
    state === "Estimated"
      ? CheckCircle2
      : state === "Scheduled"
        ? CalendarClock
        : state === "Outdated"
          ? AlertTriangle
          : HelpCircle;

  return (
    <span
      title={style.description}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${style.bg} ${style.border} ${style.text}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{compact ? style.label : style.label}</span>
    </span>
  );
}
