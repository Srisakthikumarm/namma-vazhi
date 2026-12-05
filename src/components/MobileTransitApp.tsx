"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Bell,
  Bookmark,
  Briefcase,
  Bus,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Footprints,
  History,
  Home,
  Languages,
  Loader2,
  LocateFixed,
  MapPin,
  MessageSquarePlus,
  MousePointerClick,
  Navigation,
  Repeat,
  Search,
  Share2,
  X,
} from "lucide-react";
import type {
  BusReportCategory,
  BusRoute,
  BusTrip,
  CommuterInstructionStep,
  NearbyDiscoveryResponse,
  RouteSearchResponse,
  SearchServiceMatch,
  StopLocation,
  TransferJourneyMatch,
  TripDetailResponse,
  TripStopWithMeta,
} from "@/lib/types";
import { fromTamilGlossaryText, toTamilPlaceText } from "@/lib/tamil-translit";
import { ReportBusModal } from "./ReportBusModal";
import { StartupSplash } from "./StartupSplash";
import { TransitMap } from "./TransitMap";

interface DistrictPreset {
  district: string;
  label: string;
  labelTa: string;
  lat: number;
  lng: number;
}

const ALL_TN_DISTRICTS: DistrictPreset[] = [
  { district: "All Districts", label: "All 38 Districts", labelTa: "அனைத்து 38 மாவட்டங்கள்", lat: 11.1271, lng: 78.6569 },
  { district: "Chennai", label: "Chennai", labelTa: "சென்னை", lat: 13.0827, lng: 80.2707 },
  { district: "Ariyalur", label: "Ariyalur", labelTa: "அரியலூர்", lat: 11.1401, lng: 79.0786 },
  { district: "Chengalpattu", label: "Chengalpattu", labelTa: "செங்கல்பட்டு", lat: 12.6921, lng: 79.976 },
  { district: "Coimbatore", label: "Coimbatore", labelTa: "கோயம்புத்தூர்", lat: 11.0183, lng: 76.9685 },
  { district: "Cuddalore", label: "Cuddalore", labelTa: "கடலூர்", lat: 11.748, lng: 79.7714 },
  { district: "Dharmapuri", label: "Dharmapuri", labelTa: "தருமபுரி", lat: 12.1211, lng: 78.1582 },
  { district: "Dindigul", label: "Dindigul", labelTa: "திண்டுக்கல்", lat: 10.3624, lng: 77.9695 },
  { district: "Erode", label: "Erode", labelTa: "ஈரோடு", lat: 11.341, lng: 77.7172 },
  { district: "Kallakurichi", label: "Kallakurichi", labelTa: "கள்ளக்குறிச்சி", lat: 11.7384, lng: 78.9639 },
  { district: "Kancheepuram", label: "Kancheepuram", labelTa: "காஞ்சிபுரம்", lat: 12.8342, lng: 79.7036 },
  { district: "Kanniyakumari", label: "Kanniyakumari", labelTa: "கன்னியாகுமரி", lat: 8.1833, lng: 77.4119 },
  { district: "Karur", label: "Karur", labelTa: "கரூர்", lat: 10.9601, lng: 78.0766 },
  { district: "Krishnagiri", label: "Krishnagiri", labelTa: "கிருஷ்ணகிரி", lat: 12.5186, lng: 78.2137 },
  { district: "Madurai", label: "Madurai", labelTa: "மதுரை", lat: 9.9469, lng: 78.1573 },
  { district: "Mayiladuthurai", label: "Mayiladuthurai", labelTa: "மயிலாடுதுறை", lat: 11.1018, lng: 79.6524 },
  { district: "Nagapattinam", label: "Nagapattinam", labelTa: "நாகப்பட்டினம்", lat: 10.7672, lng: 79.8449 },
  { district: "Namakkal", label: "Namakkal", labelTa: "நாமக்கல்", lat: 11.2189, lng: 78.1674 },
  { district: "Nilgiris", label: "Nilgiris (Ooty)", labelTa: "நீலகிரி (ஊட்டி)", lat: 11.4064, lng: 76.6932 },
  { district: "Perambalur", label: "Perambalur", labelTa: "பெரம்பலூர்", lat: 11.2342, lng: 78.8807 },
  { district: "Pudukkottai", label: "Pudukkottai", labelTa: "புதுக்கோட்டை", lat: 10.3797, lng: 78.8208 },
  { district: "Ramanathapuram", label: "Ramanathapuram", labelTa: "இராமநாதபுரம்", lat: 9.3639, lng: 78.8395 },
  { district: "Ranipet", label: "Ranipet", labelTa: "இராணிப்பேட்டை", lat: 12.9275, lng: 79.333 },
  { district: "Salem", label: "Salem", labelTa: "சேலம்", lat: 11.6741, lng: 78.1338 },
  { district: "Sivaganga", label: "Sivaganga", labelTa: "சிவகங்கை", lat: 9.8477, lng: 78.4836 },
  { district: "Tenkasi", label: "Tenkasi", labelTa: "தென்காசி", lat: 8.9594, lng: 77.3161 },
  { district: "Thanjavur", label: "Thanjavur", labelTa: "தஞ்சாவூர்", lat: 10.7528, lng: 79.1103 },
  { district: "Theni", label: "Theni", labelTa: "தேனி", lat: 10.0104, lng: 77.4768 },
  { district: "Thoothukudi", label: "Thoothukudi", labelTa: "தூத்துக்குடி", lat: 8.8053, lng: 78.146 },
  { district: "Tiruchirappalli", label: "Tiruchirappalli (Trichy)", labelTa: "திருச்சிராப்பள்ளி", lat: 10.7985, lng: 78.6806 },
  { district: "Tirunelveli", label: "Tirunelveli", labelTa: "திருநெல்வேலி", lat: 8.7024, lng: 77.7438 },
  { district: "Tirupattur", label: "Tirupattur", labelTa: "திருப்பத்தூர்", lat: 12.495, lng: 78.568 },
  { district: "Tiruppur", label: "Tiruppur", labelTa: "திருப்பூர்", lat: 11.1018, lng: 77.349 },
  { district: "Tiruvallur", label: "Tiruvallur", labelTa: "திருவள்ளூர்", lat: 13.1438, lng: 79.9089 },
  { district: "Tiruvannamalai", label: "Tiruvannamalai", labelTa: "திருவண்ணாமலை", lat: 12.2253, lng: 79.0747 },
  { district: "Tiruvarur", label: "Tiruvarur", labelTa: "திருவாரூர்", lat: 10.7727, lng: 79.6368 },
  { district: "Vellore", label: "Vellore", labelTa: "வேலூர்", lat: 12.9349, lng: 79.1394 },
  { district: "Villupuram", label: "Villupuram", labelTa: "விழுப்புரம்", lat: 11.9401, lng: 79.4861 },
  { district: "Virudhunagar", label: "Virudhunagar", labelTa: "விருதுநகர்", lat: 9.5851, lng: 77.9579 },
  { district: "Puducherry", label: "Puducherry", labelTa: "புதுச்சேரி", lat: 11.9341, lng: 79.8142 },
];

function getOperatorBadgeClass(operator: string): string {
  const op = operator.toLowerCase();
  if (op.includes("setc") || op.includes("express")) return "bg-indigo-700 text-white";
  if (
    op.includes("ksrtc") ||
    op.includes("apsrtc") ||
    op.includes("karnataka") ||
    op.includes("kerala") ||
    op.includes("andhra")
  ) {
    return "bg-teal-800 text-white";
  }
  return "bg-slate-900 text-white";
}

const UPPER_ACRONYMS = new Set([
  "M.M.B.T",
  "M.G.R.",
  "B.T",
  "B.S",
  "CMBT",
  "KCBT",
  "TNSTC",
  "SETC",
  "MTC",
  "KSRTC",
  "APSRTC",
  "OMR",
  "ECR",
  "IT",
  "IIT",
  "LIC",
  "TV",
]);

function toReadableStopName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Preserve mixed-case names, convert ALL-CAPS strings into readable Title Case
  const letters = trimmed.replace(/[^A-Za-z]/g, "");
  const isAllCaps = letters.length >= 3 && letters === letters.toUpperCase();
  const base = !isAllCaps
    ? trimmed
    : trimmed
        .split(/\s+/)
        .map((word) => {
          const upper = word.toUpperCase();
          if (UPPER_ACRONYMS.has(upper) || /^[A-Z](\.[A-Z])+\.?$/.test(upper)) {
            return upper;
          }
          return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        })
        .join(" ");
  return base
    .replace(/\bM\.?\s*G\.?\s*R\.?\s*/gi, "M.G.R. ")
    .replace(/\bR\.?\s*S\.?\b/gi, "R.S.")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function displayPlace(raw: string, lang: "en" | "ta"): string {
  const readable = toReadableStopName(raw);
  return lang === "ta"
    ? toTamilPlaceText(readable)
    : fromTamilGlossaryText(readable);
}

function formatTime12h(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return hhmm;
  const h24 = Number(m[1]);
  const min = m[2];
  if (Number.isNaN(h24)) return hhmm;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min} ${period}`;
}

function abbreviateOperator(op: string): string {
  const s = op.trim();
  if (/metropolitan transport/i.test(s)) return "MTC";
  if (/state express transport/i.test(s)) return "SETC";
  if (/tamil nadu state transport/i.test(s)) return "TNSTC";
  return s;
}

function subtractMinutesTime12h(hhmm: string, minusMinutes: number): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return formatTime12h(hhmm);
  const totalMins = Number(m[1]) * 60 + Number(m[2]) - minusMinutes;
  const wrapped = ((totalMins % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const min = wrapped % 60;
  return formatTime12h(`${h}:${String(min).padStart(2, "0")}`);
}

function parseRouteDirection(
  routeName: string,
  headsign?: string,
  lang: "en" | "ta" = "en"
): {
  origin: string | null;
  destination: string;
} {
  const cleanName = routeName.replace(/^Route\s+[A-Za-z0-9-]+:\s*/i, "").trim();
  const parts = cleanName.split(/\s+(?:To|to|-|→)\s+/);
  if (parts.length >= 2) {
    const origin = displayPlace(parts[0], lang);
    const destination = displayPlace(parts.slice(1).join(" - "), lang);
    return {
      origin: origin || null,
      destination: destination || displayPlace(headsign || cleanName, lang),
    };
  }
  const destFallback = displayPlace(headsign || cleanName, lang);
  return { origin: null, destination: destFallback };
}

function translateServiceType(serviceType: string, lang: "en" | "ta"): string {
  if (lang !== "ta") return serviceType;
  const s = serviceType.toLowerCase();
  if (s === "ordinary") return "சாதாரண";
  if (s === "express") return "விரைவு";
  if (s === "semi-deluxe") return "அரை சொகுசு";
  if (s === "deluxe") return "சொகுசு";
  if (s === "night regional") return "இரவுப் பேருந்து";
  if (s === "mofussil") return "புறநகர்";
  if (s === "ac") return "ஏசி";
  return serviceType;
}

function localizeStepForDisplay(
  step: CommuterInstructionStep,
  lang: "en" | "ta"
): { title: string; detail: string; timeLabel?: string } {
  if (lang !== "ta") {
    return { title: step.title, detail: step.detail, timeLabel: step.timeLabel };
  }
  let title = step.title;
  let detail = step.detail;
  let timeLabel = step.timeLabel;

  if (step.kind === "walk") {
    const mWalk = step.title.match(/Walk\s+~?(\d+)\s*min\s+to\s+(.+)/i);
    if (mWalk) {
      title = `${displayPlace(mWalk[2], "ta")} நிறுத்தத்திற்கு ~${mWalk[1]} நிமி. நடக்கவும்`;
    } else if (/Take Auto \/ Feeder/i.test(step.title)) {
      title = step.title
        .replace(/Take Auto \/ Feeder/i, "ஆட்டோ / இணைப்பு பேருந்து")
        .replace(/\bto\s+(.+)$/i, (_, st) => `→ ${displayPlace(st, "ta")}`);
    } else if (/Walk \((\d+)m\) or Auto \((\d+)m\) to (.+)/i.test(step.title)) {
      title = step.title.replace(
        /Walk \((\d+)m\) or Auto \((\d+)m\) to (.+)/i,
        (_, w, a, st) => `${displayPlace(st, "ta")}-க்கு நடை (${w} நிமி.) அல்லது ஆட்டோ (${a} நிமி.)`
      );
    } else if (/^At\s+/i.test(step.title)) {
      title = `${displayPlace(step.title.replace(/^At\s+/i, ""), "ta")} நிறுத்தத்தில் உள்ளீர்கள்`;
    } else if (/^Reach\s+/i.test(step.title)) {
      title = `${displayPlace(step.title.replace(/^Reach\s+/i, ""), "ta")} நிறுத்தத்தை அடையவும்`;
    }
    if (timeLabel) {
      timeLabel = timeLabel
        .replace(/min walk/gi, "நிமி. நடை")
        .replace(/At stop/gi, "நிறுத்தத்தில்")
        .replace(/Auto/gi, "ஆட்டோ")
        .replace(/Walk/gi, "நடை");
    }
    detail = detail
      .replace(/Walk (\d+) m \(~?(\d+) min\) from your live location to ([^(.]+)(?:\([^)]*\))?\./i, (_, m, w, st) => `${displayPlace(st, "ta")} நிறுத்தத்திற்கு ${m} மீ (~${w} நிமி. நடை).`)
      .replace(/Leave now — (\d+) min buffer before bus arrival\./i, "இப்போது கிளம்புங்கள் — $1 நிமி. கூடுதல் நேரம் உள்ளது.")
      .replace(/Tight connection: bus expected in (\d+) min \(~?(\d+) min walk\)\./i, "நெருக்கமான நேரம்: பேருந்து $1 நிமிடத்தில் வருகிறது (~$2 நிமி. நடை).");
  } else if (step.kind === "board") {
    title = step.title.replace(/^Catch Bus\s+/i, "பேருந்து ஏறுங்கள்: ");
    detail = detail
      .replace(
        /^Board Bus ([^\s]+) towards ([^.]+(?:\.[^.\s]+)*)\.(.*)$/i,
        (_, code, head, rest) => {
          const cleanHead = head
            .replace(/\(ORDINARY\)/gi, "(சாதாரண)")
            .replace(/\(EXPRESS\)/gi, "(விரைவு)")
            .replace(/\(DELUXE\)/gi, "(சொகுசு)")
            .replace(/\(AC\)/gi, "(ஏ.சி.)")
            .replace(/\bB\.?\s*T\b/gi, "பேருந்து முனையம்")
            .replace(/\s+\bTo\b\s+/gi, " – ");
          const localizedRest = (rest ?? "")
            .replace(/\s*\(ORDINARY\)\.?/gi, " (சாதாரண)")
            .replace(/\s*\(EXPRESS\)\.?/gi, " (விரைவு)")
            .replace(/\s*\(DELUXE\)\.?/gi, " (சொகுசு)")
            .replace(/\s*\(AC\)\.?/gi, " (ஏ.சி.)");
          return `பேருந்து ${code} (${displayPlace(cleanHead, "ta")} வழி) ஏறவும்.${localizedRest}`;
        }
      )
      .replace(/Expected at (\d{2}:\d{2}) \(in (\d+) min\)\./i, "$1-க்கு வருகிறது ($2 நிமிடத்தில்).")
      .replace(/Scheduled time: (\d{2}:\d{2})\./i, "நேரம்: $1.");
  } else if (step.kind === "ride") {
    const mRide = step.title.match(/Ride (\d+) stops?(?:\s*\(([^)]+)\))?/i);
    if (mRide) {
      const dur = mRide[2] ? ` (${mRide[2].replace("min", "நிமி.")})` : "";
      title = `${mRide[1]} நிறுத்தங்கள் பயணிக்கவும்${dur}`;
    }
    if (timeLabel) timeLabel = timeLabel.replace(/\bmin\b/gi, "நிமி.");
    detail = detail.replace(
      /^Estimated between (.+) and (.+?)(?:\s*\((\d+%)\))?\.?$/i,
      (_, s1, s2, pct) => `${displayPlace(s1, "ta")} மற்றும் ${displayPlace(s2, "ta")} இடையே உள்ளது${pct ? ` (${pct})` : ""}.`
    );
  } else if (step.kind === "alight") {
    title = `இறங்கும் இடம்: ${displayPlace(step.title.replace(/^Get off at\s+/i, ""), "ta")}`;
    detail = detail
      .replace(/Alight at ([^.(]+)(?:\([^)]*\))?\./i, (_, st) => `${displayPlace(st, "ta")}-ல் இறங்கவும்.`)
      .replace(/Scheduled arrival (\d{2}:\d{2})\./i, "சேரும் நேரம்: $1.");
  }

  return { title, detail, timeLabel };
}

const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TA_MONTHS = ["ஜன.", "பிப்.", "மார்.", "ஏப்.", "மே", "ஜூன்", "ஜூலை", "ஆக.", "செப்.", "அக்.", "நவ.", "டிச."];
const EN_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TA_WEEKDAYS = ["ஞாயி", "திங்", "செவ்", "புத", "வியா", "வெள்", "சனி"];

function parseYmdUtcMs(ymd: string): { utcMs: number; day: number; monthIdx: number; weekday: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return null;
  const utcMs = Date.UTC(year, monthIdx, day);
  const weekday = new Date(utcMs).getUTCDay();
  return { utcMs, day, monthIdx, weekday };
}

function formatFriendlyDate(ymd: string, todayYmd: string, lang: "en" | "ta"): string {
  const parsed = parseYmdUtcMs(ymd);
  const parsedToday = parseYmdUtcMs(todayYmd);
  if (!parsed || !parsedToday) return ymd;
  const monthLabel = lang === "ta" ? TA_MONTHS[parsed.monthIdx] : EN_MONTHS[parsed.monthIdx];
  const shortDate = `${parsed.day} ${monthLabel}`;
  const diffDays = Math.round((parsed.utcMs - parsedToday.utcMs) / 86_400_000);
  if (diffDays === 0) return lang === "ta" ? `இன்று, ${shortDate}` : `Today, ${shortDate}`;
  if (diffDays === 1) return lang === "ta" ? `நாளை, ${shortDate}` : `Tomorrow, ${shortDate}`;
  const weekdayLabel = lang === "ta" ? TA_WEEKDAYS[parsed.weekday] : EN_WEEKDAYS[parsed.weekday];
  return `${weekdayLabel}, ${shortDate}`;
}

const UI_TEXT = {
  en: {
    nearMe: "Near Me",
    departNow: "Depart: Now",
    nowBtn: "Now",
    edit: "Edit",
    fromPlaceholderDist: (d: string) =>
      d === "All Districts" ? "From: Live GPS or starting stop" : `From: Stop in ${d} or GPS`,
    toPlaceholderDefault: "To: Stop, town or Bus No.",
    toPlaceholderWithFrom: "To: Destination stop or town",
    useGpsTitle: "Use My Live Location (GPS)",
    useGpsDesc: "Auto-pick nearest stop & guide you",
    findBuses: "Find Buses",
    findingBuses: "Finding Buses...",
    enterDestHint: "Enter destination or Bus No. above",
    busesNearYou: "Buses Near You",
    withinKm: (km: number) => `Within ${km} km`,
    next3Hrs: "Next 3 hrs",
    fromTime: (t: string) => `From ${t}`,
    filterBusPlaceholder: "Filter bus no.",
    findingNearby: "Finding nearby buses...",
    loadingTrip: "Loading route details...",
    noNearbyBuses: "No buses in the next 3 hours near here. Try 10 km or a different time.",
    allStops: "All stops",
    soonest: "Soonest",
    nearestWalk: "Nearest walk",
    walkUnit: "min walk",
    leaveNow: "Leave now",
    leaveIn: (m: number) => `Leave in ${m} min`,
    leaveBy: (t: string) => `Leave by ${t}`,
    toDestPrefix: (d: string) => `To ${d}`,
    viaPrefix: (o: string) => `via ${o}`,
    minCount: (m: number) => `${m} min`,
    scheduledBadge: "Scheduled",
    hurry: "Hurry",
    likelyMissed: "Likely missed",
    nextBus: "Next bus",
    departed: "Departed",
    dueNow: "Due now",
    inMins: (m: number) => `${m} min`,
    scheduled: "Based on schedule",
    estimated: "Based on schedule",
    arrives: "Bus at your stop",
    walk: "Walk to stop",
    reach: "Reach",
    stops: "Stops on this route",
    stopsShort: "stops",
    rideWord: "ride",
    stopsAwayText: (n: number, m: number) =>
      `About ${n} ${n === 1 ? "stop" : "stops"} away (around ${m} min)`,
    stopsToDestText: (n: number, dest: string) =>
      `${n} ${n === 1 ? "stop" : "stops"} to ${dest}`,
    share: "Share",
    copied: "Copied",
    directions: "Walking directions",
    yourStop: "Your stop",
    busHereNow: "Scheduled to be here now",
    destinationLabel: "Destination",
    sourceLabel: "Source",
    showEarlier: (n: number) => `Show ${n} earlier stops`,
    hideEarlier: "Hide earlier stops",
    showMiddle: (n: number, span: string | null) =>
      `Show ${n} stops in between${span ? ` (${span})` : ""}`,
    hideMiddle: (n: number) => `Hide ${n} stops in between`,
    wrongTimingReport: "Wrong timing or stop? Report it",
    saveRoute: "Save route",
    savedRoute: "Saved on Home",
    savedRoutesTitle: "Saved Routes",
    remindMe: "5 min before",
    reminderSet: "Reminder set",
    howToGo: "How to get there",
    missingBusBar: "Missing bus or wrong time?",
    reportAddBus: "Report / Add Bus",
    fromOriginPrefix: (o: string) => `From ${o}`,
    tapToSetStop: "Tap any stop to board there",
    searchAgain: "Search again",
    routeAndStops: "Route & stops",
    appFooter: "Namma Vazhi · All 38 Districts · Town, Rural & Interstate",
  },
  ta: {
    nearMe: "அருகில்",
    departNow: "இப்போது",
    nowBtn: "இப்போது",
    edit: "மாற்று",
    fromPlaceholderDist: (d: string) =>
      d === "All Districts"
        ? "புறப்படும் இடம் / GPS"
        : `புறப்படும் இடம் · ${displayPlace(d, "ta")}`,
    toPlaceholderDefault: "சேருமிடம் / பேருந்து எண்",
    toPlaceholderWithFrom: "சேருமிடம் அல்லது ஊர்",
    useGpsTitle: "எனது நேரடி இடம் (GPS)",
    useGpsDesc: "அருகிலுள்ள நிறுத்தத்தைத் தானாகத் தேடு",
    findBuses: "பேருந்து தேடு",
    findingBuses: "தேடுகிறது...",
    enterDestHint: "சேருமிடம் / பேருந்து எண் தேடு",
    busesNearYou: "அருகிலுள்ள பேருந்துகள்",
    withinKm: (km: number) => `${km} கி.மீ.க்குள்`,
    next3Hrs: "அடுத்த 3 மணி",
    fromTime: (t: string) => `${t} முதல்`,
    filterBusPlaceholder: "பேருந்து எண்",
    findingNearby: "அருகிலுள்ள பேருந்துகள் தேடப்படுகின்றன...",
    loadingTrip: "வழித்தட விவரங்கள் ஏற்றப்படுகின்றன...",
    noNearbyBuses: "அடுத்த 3 மணி நேரத்தில் இங்கு பேருந்துகள் இல்லை. 10 கி.மீ. அல்லது வேறு நேரத்தை முயற்சிக்கவும்.",
    allStops: "அனைத்து நிறுத்தங்கள்",
    soonest: "விரைவில்",
    nearestWalk: "நடை தூரம்",
    walkUnit: "நிமி. நடை",
    leaveNow: "இப்போது கிளம்பவும்",
    leaveIn: (m: number) => `${m} நிமி. கிளம்பவும்`,
    leaveBy: (t: string) => `${t}-க்குள் கிளம்பவும்`,
    toDestPrefix: (d: string) => `${d} நோக்கி`,
    viaPrefix: (o: string) => `${o} வழி`,
    minCount: (m: number) => `${m} நிமி.`,
    scheduledBadge: "அட்டவணை",
    hurry: "வேகமாக செல்லவும்",
    likelyMissed: "தவறவிட வாய்ப்பு",
    nextBus: "அடுத்த பேருந்து",
    departed: "புறப்பட்டது",
    dueNow: "இப்போது வருகிறது",
    inMins: (m: number) => `${m} நிமி.`,
    scheduled: "அட்டவணை நேரம்",
    estimated: "அட்டவணை நேரம்",
    arrives: "நிறுத்த நேரம்",
    walk: "நடை",
    reach: "சேரும் நேரம்",
    stops: "வழித்தட நிறுத்தங்கள்",
    stopsShort: "நிறுத்தங்கள்",
    rideWord: "பயணம்",
    stopsAwayText: (n: number, m: number) =>
      `சுமார் ${n} நிறுத்தங்கள் தொலைவில் (~${m} நிமி.)`,
    stopsToDestText: (n: number, dest: string) =>
      `${dest}-க்கு ${n} நிறுத்தங்கள்`,
    share: "பகிர்",
    copied: "நகலெடுக்கப்பட்டது",
    directions: "நடை வழி",
    yourStop: "உங்கள் நிறுத்தம்",
    busHereNow: "இப்போது இங்கு வர வேண்டிய நேரம்",
    destinationLabel: "சேருமிடம்",
    sourceLabel: "தகவல் மூலம்",
    showEarlier: (n: number) => `முந்தைய ${n} நிறுத்தங்களைக் காட்டு`,
    hideEarlier: "முந்தைய நிறுத்தங்களை மறை",
    showMiddle: (n: number, span: string | null) =>
      `இடையில் ${n} நிறுத்தங்களைக் காட்டு${span ? ` (${span})` : ""}`,
    hideMiddle: (n: number) => `இடை ${n} நிறுத்தங்களை மறை`,
    wrongTimingReport: "தவறான நேரம்? புகார் செய்யுங்கள்",
    saveRoute: "வழி சேமி",
    savedRoute: "சேமிக்கப்பட்டது",
    savedRoutesTitle: "சேமித்த வழிகள்",
    remindMe: "5 நிமி. முன்",
    reminderSet: "நினைவூட்டல் தயார்",
    howToGo: "எப்படிச் செல்வது",
    missingBusBar: "பேருந்து இல்லையா / தவறான நேரமா?",
    reportAddBus: "புகார் / பேருந்து சேர்",
    fromOriginPrefix: (o: string) => `${o} இலிருந்து`,
    tapToSetStop: "ஏற வேண்டிய நிறுத்தத்தைத் தட்டவும்",
    searchAgain: "மீண்டும் தேடு",
    routeAndStops: "வழி & நிறுத்தங்கள்",
    appFooter: "நம்ம வழி · 38 மாவட்டங்கள் · நகரம், கிராமம் & மாநிலம்",
  },
} as const;

function formatStopWithDistrict(stop: StopLocation): string {
  if (!stop.district || stop.district === stop.name) return stop.name;
  return `${stop.name} · ${stop.district}`;
}

const IST_OFFSET_MS = 330 * 60 * 1000;

function toLocalYmd(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseServiceTimeMs(
  serviceDate: string,
  hhmm: string | null | undefined,
  dayOffset = 0
): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const dt = new Date(`${serviceDate}T${hhmm}:00+05:30`);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.getTime() + dayOffset * 86_400_000;
}

interface FilteredMatchItem {
  match: SearchServiceMatch;
  isPast: boolean;
}

function classifyAndFilterMatches(
  matches: SearchServiceMatch[],
  travelDate: string,
  useCustomTime: boolean,
  customTime: string,
  realNowMs: number,
  includeHiddenPast = false
): {
  items: FilteredMatchItem[];
  hiddenPastCount: number;
  upcomingFirst: FilteredMatchItem | undefined;
} {
  const todayStr = toLocalYmd(new Date(realNowMs));
  const isToday = travelDate === todayStr;
  const isFutureDate = travelDate > todayStr;
  const chosenMs =
    useCustomTime && customTime
      ? parseServiceTimeMs(travelDate, customTime, 0)
      : null;

  const items: FilteredMatchItem[] = [];
  let hiddenPastCount = 0;

  for (const match of matches) {
    const dep =
      match.originStop.scheduledDeparture ?? match.originStop.scheduledArrival;
    const boardMs = parseServiceTimeMs(
      match.serviceDate,
      dep,
      match.originStop.dayOffset
    );

    if (isFutureDate) {
      if (chosenMs != null && boardMs != null && boardMs < chosenMs) continue;
      items.push({ match, isPast: false });
      continue;
    }

    // Past travelDate (< today)
    if (!isToday) {
      if (chosenMs != null && boardMs != null && boardMs < chosenMs) continue;
      items.push({ match, isPast: true });
      continue;
    }

    // Today
    const isBeforeRealNow = boardMs != null && boardMs < realNowMs;
    if (useCustomTime) {
      if (chosenMs != null && boardMs != null && boardMs < chosenMs) {
        continue;
      }
      items.push({ match, isPast: isBeforeRealNow });
    } else {
      // "Now" mode on Today: hide buses before current clock unless user expands
      if (isBeforeRealNow) {
        hiddenPastCount += 1;
        if (includeHiddenPast) {
          items.push({ match, isPast: true });
        }
      } else {
        items.push({ match, isPast: false });
      }
    }
  }

  const upcomingFirst = items.find((it) => !it.isPast) ?? items[0];
  return { items, hiddenPastCount, upcomingFirst };
}

interface RecentSearchItem {
  origin: string;
  originStopId?: string;
  dest: string;
  destStopId?: string;
  district: string;
}

interface SavedRouteItem {
  routeId: string;
  routeCode: string;
  destination: string;
  tripId: string;
  boardStopId?: string;
}

interface SavedPlaceShortcut {
  label: string;
  stopId?: string;
  district: string;
}

const RECENT_SEARCHES_KEY = "nv_recent_searches_v1";
const SAVED_ROUTES_KEY = "nv_saved_routes_v1";
const SAVED_PLACES_KEY = "nv_saved_places_v1";
const BUS_LIST_HINT_SEEN_KEY = "nv_bus_list_hint_seen_v1";
const SHEET_HINT_COUNT_KEY = "nv_sheet_hint_count_v1";
const LOC_HINT_DISMISSED_KEY = "nv_loc_hint_dismissed_v1";
const PERSISTENT_LANG_KEY = "nv_ui_lang_v1";
const LANG_CONFIRMED_KEY = "nv_ui_lang_confirmed_v1";
const SESSION_LANG_ANSWERED_KEY = "nv_ui_lang_answered_v1";
const LEFT_IN_TAMIL_KEY = "nv_left_in_tamil_v1";
const LANG_COOKIE_NAME = "nv_ui_lang";

function setLangCookie(lang: "en" | "ta") {
  try {
    document.cookie = `${LANG_COOKIE_NAME}=${lang}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // Ignore cookie errors
  }
}

function dispatchLangSync(lang: "en" | "ta") {
  try {
    window.dispatchEvent(new CustomEvent("nv-lang-change", { detail: { lang } }));
  } catch {
    // Ignore dispatch errors
  }
}

interface MobileTransitAppProps {
  defaultDate: string;
  defaultTime: string;
  initialLang?: "en" | "ta";
}

export function MobileTransitApp({
  defaultDate,
  defaultTime,
  initialLang = "en",
}: MobileTransitAppProps) {
  const router = useRouter();
  const [uiLang, setUiLang] = useState<"en" | "ta">(initialLang);
  const [showTamilDefaultPrompt, setShowTamilDefaultPrompt] = useState(false);
  const [tamilPromptMode, setTamilPromptMode] = useState<"in_session" | "on_return">("on_return");
  const t = UI_TEXT[uiLang];
  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>([]);
  const [savedRoutes, setSavedRoutes] = useState<SavedRouteItem[]>([]);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportPrefill, setReportPrefill] = useState<{
    category: BusReportCategory;
    busNumber: string;
    originName: string;
    destinationName: string;
    routeId: string | null;
    tripId: string | null;
  }>({
    category: "bus_not_coming",
    busNumber: "",
    originName: "",
    destinationName: "",
    routeId: null,
    tripId: null,
  });
  const footerTapRef = useRef(0);
  const footerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navStackRef = useRef<Array<"list" | "search" | "trip" | "modal">>([]);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [mobileFullList, setMobileFullList] = useState(false);
  const [lastSelectedTripId, setLastSelectedTripId] = useState<string | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);
  const [desktopSearchExpanded, setDesktopSearchExpanded] = useState(false);
  const [hoveredTripId, setHoveredTripId] = useState<string | null>(null);
  const [hoveredStopId, setHoveredStopId] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [gpsDenied, setGpsDenied] = useState(false);
  const [showLocHint, setShowLocHint] = useState(true);
  const [showBusListHint, setShowBusListHint] = useState(true);
  const [showSwipeHintText, setShowSwipeHintText] = useState(true);
  const [floatingShareCopied, setFloatingShareCopied] = useState(false);
  const [savedPlaces, setSavedPlaces] = useState<{
    home?: SavedPlaceShortcut;
    work?: SavedPlaceShortcut;
  }>({});
  const [editingShortcut, setEditingShortcut] = useState<"home" | "work" | null>(null);
  const [shortcutQuery, setShortcutQuery] = useState("");
  const [shortcutSuggestions, setShortcutSuggestions] = useState<StopLocation[]>([]);
  const sheetTouchStartYRef = useRef<number | null>(null);
  const sheetScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const updateNet = () => setIsOffline(typeof navigator !== "undefined" && !navigator.onLine);
    updateNet();
    window.addEventListener("online", updateNet);
    window.addEventListener("offline", updateNet);
    if (typeof navigator !== "undefined" && "permissions" in navigator) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((res) => {
          if (res.state === "denied") setGpsDenied(true);
          if (res.state === "granted") setShowLocHint(false);
        })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener("online", updateNet);
      window.removeEventListener("offline", updateNet);
    };
  }, []);

  const pushNavLayer = useCallback((layer: "list" | "search" | "trip" | "modal") => {
    try {
      if (navStackRef.current[navStackRef.current.length - 1] !== layer) {
        navStackRef.current.push(layer);
        window.history.pushState(
          { nvLayer: layer, depth: navStackRef.current.length },
          ""
        );
      }
    } catch {
      // Ignore history errors in restricted environments
    }
  }, []);

  const enterMobileFullList = useCallback(() => {
    setMobileFullList(true);
    pushNavLayer("list");
    try {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      // Ignore scroll errors
    }
  }, [pushNavLayer]);

  const exitMobileFullList = useCallback(() => {
    setMobileFullList(false);
    setLastSelectedTripId(null);
    setNearbyBusFilter("");
    if (navStackRef.current[navStackRef.current.length - 1] === "list") {
      try {
        window.history.back();
      } catch {
        navStackRef.current.pop();
      }
    }
  }, []);

  useEffect(() => {
    let returnPromptTimer: ReturnType<typeof setTimeout> | null = null;
    try {
      window.sessionStorage.removeItem("nv_ui_lang_session_v1");
      const confirmedAlwaysTa =
        window.localStorage.getItem(LANG_CONFIRMED_KEY) === "1" &&
        window.localStorage.getItem(PERSISTENT_LANG_KEY) === "ta";
      const leftInTamilBefore = window.localStorage.getItem(LEFT_IN_TAMIL_KEY) === "1";

      if (confirmedAlwaysTa) {
        window.localStorage.removeItem(LEFT_IN_TAMIL_KEY);
        setUiLang("ta");
        setLangCookie("ta");
        dispatchLangSync("ta");
      } else {
        window.localStorage.setItem(PERSISTENT_LANG_KEY, "en");
        setLangCookie("en");
        setUiLang("en");
        dispatchLangSync("en");
        if (leftInTamilBefore) {
          setTamilPromptMode("on_return");
          returnPromptTimer = setTimeout(() => setShowTamilDefaultPrompt(true), 1350);
        }
      }

      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setRecentSearches(parsed.slice(0, 3));
      }
      const rawSaved = window.localStorage.getItem(SAVED_ROUTES_KEY);
      if (rawSaved) {
        const parsedSaved = JSON.parse(rawSaved);
        if (Array.isArray(parsedSaved)) setSavedRoutes(parsedSaved.slice(0, 5));
      }
      const rawPlaces = window.localStorage.getItem(SAVED_PLACES_KEY);
      if (rawPlaces) {
        const parsedPlaces = JSON.parse(rawPlaces);
        if (parsedPlaces && typeof parsedPlaces === "object") setSavedPlaces(parsedPlaces);
      }
      if (window.localStorage.getItem(BUS_LIST_HINT_SEEN_KEY) === "1") {
        setShowBusListHint(false);
      }
      if (window.localStorage.getItem(LOC_HINT_DISMISSED_KEY) === "1") {
        setShowLocHint(false);
      }
      const swipeCount = Number(window.localStorage.getItem(SHEET_HINT_COUNT_KEY) ?? "0");
      if (swipeCount >= 2) {
        setShowSwipeHintText(false);
      }
    } catch {
      // Ignore storage errors in private browsing
    }
    return () => {
      if (returnPromptTimer) clearTimeout(returnPromptTimer);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = uiLang;
    document.title =
      uiLang === "ta"
        ? "நம்ம வழி · தமிழ்நாடு நேரடி பேருந்து வழித்தடங்கள், நிறுத்தங்கள் & நேரங்கள்"
        : "Namma Vazhi · Tamil Nadu Live Bus Routes, Stops & Timings";
  }, [uiLang]);

  useEffect(() => {
    const isUnconfirmedTamil = () => {
      try {
        if (uiLang !== "ta") return false;
        const confirmedAlwaysTa =
          window.localStorage.getItem(LANG_CONFIRMED_KEY) === "1" &&
          window.localStorage.getItem(PERSISTENT_LANG_KEY) === "ta";
        if (confirmedAlwaysTa) return false;
        return window.sessionStorage.getItem(SESSION_LANG_ANSWERED_KEY) !== "1";
      } catch {
        return false;
      }
    };

    const markLeftInTamil = () => {
      if (!isUnconfirmedTamil()) return;
      try {
        window.localStorage.setItem(LEFT_IN_TAMIL_KEY, "1");
      } catch {
        // Ignore storage errors
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        markLeftInTamil();
      } else if (document.visibilityState === "visible" && isUnconfirmedTamil()) {
        try {
          if (window.localStorage.getItem(LEFT_IN_TAMIL_KEY) === "1") {
            setTamilPromptMode("in_session");
            setShowTamilDefaultPrompt(true);
          }
        } catch {
          // Ignore storage errors
        }
      }
    };

    const handleMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 4 && isUnconfirmedTamil()) {
        markLeftInTamil();
        setTamilPromptMode("in_session");
        setShowTamilDefaultPrompt(true);
      }
    };

    const handlePageShow = (e: PageTransitionEvent) => {
      try {
        const confirmedAlwaysTa =
          window.localStorage.getItem(LANG_CONFIRMED_KEY) === "1" &&
          window.localStorage.getItem(PERSISTENT_LANG_KEY) === "ta";
        if (confirmedAlwaysTa) return;
        const leftInTamilBefore = window.localStorage.getItem(LEFT_IN_TAMIL_KEY) === "1";
        if (
          (e.persisted || document.visibilityState === "visible") &&
          leftInTamilBefore &&
          window.sessionStorage.getItem(SESSION_LANG_ANSWERED_KEY) !== "1"
        ) {
          setUiLang("en");
          window.localStorage.setItem(PERSISTENT_LANG_KEY, "en");
          setLangCookie("en");
          dispatchLangSync("en");
          setTamilPromptMode("on_return");
          setShowTamilDefaultPrompt(true);
        }
      } catch {
        // Ignore storage errors
      }
    };

    window.addEventListener("pagehide", markLeftInTamil);
    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      window.removeEventListener("pagehide", markLeftInTamil);
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [uiLang]);

  const changeUiLang = useCallback((nextLang: "en" | "ta") => {
    setUiLang(nextLang);
    try {
      if (nextLang === "en") {
        window.sessionStorage.removeItem(SESSION_LANG_ANSWERED_KEY);
        window.localStorage.removeItem(LEFT_IN_TAMIL_KEY);
        window.localStorage.setItem(PERSISTENT_LANG_KEY, "en");
        window.localStorage.removeItem(LANG_CONFIRMED_KEY);
        setLangCookie("en");
        setShowTamilDefaultPrompt(false);
      } else {
        window.sessionStorage.removeItem(SESSION_LANG_ANSWERED_KEY);
        setShowTamilDefaultPrompt(false);
      }
      dispatchLangSync(nextLang);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const onHeaderLangReq = (evt: Event) => {
      const next = (evt as CustomEvent<{ lang?: "en" | "ta" }>).detail?.lang;
      if (next === "en" || next === "ta") changeUiLang(next);
    };
    window.addEventListener("nv-lang-request", onHeaderLangReq);
    return () => window.removeEventListener("nv-lang-request", onHeaderLangReq);
  }, [changeUiLang]);

  const confirmAlwaysTamil = useCallback(() => {
    setUiLang("ta");
    try {
      window.localStorage.setItem(PERSISTENT_LANG_KEY, "ta");
      window.localStorage.setItem(LANG_CONFIRMED_KEY, "1");
      window.localStorage.removeItem(LEFT_IN_TAMIL_KEY);
      setLangCookie("ta");
      window.sessionStorage.setItem(SESSION_LANG_ANSWERED_KEY, "1");
      dispatchLangSync("ta");
    } catch {
      // Ignore storage errors
    }
    setShowTamilDefaultPrompt(false);
  }, []);

  const declineAlwaysTamil = useCallback(() => {
    setUiLang("en");
    try {
      window.localStorage.setItem(PERSISTENT_LANG_KEY, "en");
      window.localStorage.removeItem(LANG_CONFIRMED_KEY);
      window.localStorage.removeItem(LEFT_IN_TAMIL_KEY);
      setLangCookie("en");
      window.sessionStorage.setItem(SESSION_LANG_ANSWERED_KEY, "1");
      dispatchLangSync("en");
    } catch {
      // Ignore storage errors
    }
    setShowTamilDefaultPrompt(false);
  }, []);

  const dismissTamilPrompt = useCallback(() => {
    try {
      window.localStorage.setItem(PERSISTENT_LANG_KEY, "en");
      window.localStorage.removeItem(LANG_CONFIRMED_KEY);
      window.localStorage.removeItem(LEFT_IN_TAMIL_KEY);
      setLangCookie("en");
      window.sessionStorage.setItem(SESSION_LANG_ANSWERED_KEY, "1");
      if (tamilPromptMode === "on_return") {
        setUiLang("en");
        dispatchLangSync("en");
      }
    } catch {
      // Ignore storage errors
    }
    setShowTamilDefaultPrompt(false);
  }, [tamilPromptMode]);

  const toggleSaveRoute = useCallback((item: SavedRouteItem) => {
    setSavedRoutes((prev) => {
      const exists = prev.some((r) => r.routeId === item.routeId);
      const next = exists
        ? prev.filter((r) => r.routeId !== item.routeId)
        : [item, ...prev].slice(0, 5);
      try {
        window.localStorage.setItem(SAVED_ROUTES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const dismissLocHint = useCallback(() => {
    setShowLocHint(false);
    try {
      window.localStorage.setItem(LOC_HINT_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const dismissBusListHint = useCallback(() => {
    setShowBusListHint(false);
    try {
      window.localStorage.setItem(BUS_LIST_HINT_SEEN_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const saveRecentSearch = useCallback((item: RecentSearchItem) => {
    if (!item.origin.trim() || !item.dest.trim()) return;
    setRecentSearches((prev) => {
      const key = `${item.origin.toLowerCase()}::${item.dest.toLowerCase()}`;
      const next = [
        item,
        ...prev.filter((x) => `${x.origin.toLowerCase()}::${x.dest.toLowerCase()}` !== key),
      ].slice(0, 3);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((item: RecentSearchItem) => {
    setRecentSearches((prev) => {
      const key = `${item.origin.toLowerCase()}::${item.dest.toLowerCase()}`;
      const next = prev.filter(
        (x) => `${x.origin.toLowerCase()}::${x.dest.toLowerCase()}` !== key
      );
      try {
        if (next.length === 0) {
          window.localStorage.removeItem(RECENT_SEARCHES_KEY);
        } else {
          window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
        }
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "A" || e.key === "a")) {
        e.preventDefault();
        router.push("/admin-portal");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  const closeReportModal = useCallback(() => {
    setReportModalOpen(false);
    if (navStackRef.current[navStackRef.current.length - 1] === "modal") {
      try {
        window.history.back();
        return;
      } catch {
        navStackRef.current.pop();
      }
    }
  }, []);

  const openReportModal = useCallback(
    (prefill?: Partial<typeof reportPrefill>) => {
      setReportPrefill({
        category: prefill?.category ?? "new_bus_route",
        busNumber: prefill?.busNumber ?? "",
        originName: prefill?.originName ?? "",
        destinationName: prefill?.destinationName ?? "",
        routeId: prefill?.routeId ?? null,
        tripId: prefill?.tripId ?? null,
      });
      setReportModalOpen(true);
      pushNavLayer("modal");
    },
    [pushNavLayer]
  );

  useEffect(() => {
    const handlePopState = () => {
      const popped = navStackRef.current.pop();
      if (popped === "modal") {
        setReportModalOpen(false);
        return;
      }
      if (popped === "list") {
        setMobileFullList(false);
        return;
      }
      if (popped === "trip") {
        setTripDetail(null);
        setSelectedTransfer(null);
        setTripError(null);
        setMobileSheetExpanded(false);
        return;
      }
      if (popped === "search") {
        setToQuery("");
        setToStopId(undefined);
        setSearchResult(null);
        setSelectedTransfer(null);
        setSearchError(null);
        setSelectedRouteInfo(null);
        setTripDetail(null);
        setGoogleTransitRoutes([]);
        setMobileFullList(false);
        setMobileSheetExpanded(false);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Unified location & GPS state
  const [userLat, setUserLat] = useState<number>(13.0827);
  const [userLng, setUserLng] = useState<number>(80.2707);
  const [selectedDistrict, setSelectedDistrict] = useState<string>("Chennai");
  const [locatingGps, setLocatingGps] = useState(false);
  const [usingLiveLocation, setUsingLiveLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [desktopScrolledPastSearch, setDesktopScrolledPastSearch] = useState(false);
  const searchFormSentinelRef = useRef<HTMLDivElement | null>(null);

  const savePlaceShortcut = useCallback(
    (kind: "home" | "work", stop: StopLocation) => {
      const item: SavedPlaceShortcut = {
        label: stop.name,
        stopId: stop.stopId,
        district: stop.district || selectedDistrict,
      };
      setSavedPlaces((prev) => {
        const next = { ...prev, [kind]: item };
        try {
          window.localStorage.setItem(SAVED_PLACES_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
      setEditingShortcut(null);
      setShortcutQuery("");
      setShortcutSuggestions([]);
    },
    [selectedDistrict]
  );

  // Date & Reference Clock
  const [travelDate, setTravelDate] = useState<string>(defaultDate);
  const [useCustomTime, setUseCustomTime] = useState<boolean>(false);
  const [customTime, setCustomTime] = useState<string>(defaultTime);
  const [realNowMs, setRealNowMs] = useState<number>(() => Date.now());
  const [showEarlierDeparted, setShowEarlierDeparted] = useState<boolean>(false);

  useEffect(() => {
    setRealNowMs(Date.now());
    const id = setInterval(() => setRealNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const getEffectiveRefIso = useCallback((): string | null => {
    const now = new Date();
    const todayStr = toLocalYmd(now);
    if (!useCustomTime) {
      if (travelDate === todayStr) return now.toISOString();
      const dt = new Date(`${travelDate}T00:00:00+05:30`);
      return Number.isNaN(dt.getTime()) ? now.toISOString() : dt.toISOString();
    }
    const chosen = new Date(`${travelDate}T${customTime}:00+05:30`);
    return Number.isNaN(chosen.getTime()) ? null : chosen.toISOString();
  }, [travelDate, useCustomTime, customTime]);

  // Unified From -> To / Bus No inputs
  const [fromQuery, setFromQuery] = useState("");
  const [toQuery, setToQuery] = useState("");
  const [fromStopId, setFromStopId] = useState<string | undefined>(undefined);
  const [toStopId, setToStopId] = useState<string | undefined>(undefined);
  const [fromFocused, setFromFocused] = useState(false);
  const [toFocused, setToFocused] = useState(false);
  const [fromSuggestions, setFromSuggestions] = useState<StopLocation[]>([]);
  const [toStopSuggestions, setToStopSuggestions] = useState<StopLocation[]>([]);
  const [toRouteSuggestions, setToRouteSuggestions] = useState<BusRoute[]>([]);

  // Nearby discovery state (active when To is empty)
  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [nearbySort, setNearbySort] = useState<"soonest" | "walk">("soonest");
  const [nearbyData, setNearbyData] = useState<NearbyDiscoveryResponse | null>(null);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [selectedStopFilter, setSelectedStopFilter] = useState<string | null>(null);
  const [nearbyBusFilter, setNearbyBusFilter] = useState("");

  // Search From -> To results
  const [searchingTrips, setSearchingTrips] = useState(false);
  const [searchResult, setSearchResult] = useState<RouteSearchResponse | null>(null);
  const [selectedTransfer, setSelectedTransfer] = useState<TransferJourneyMatch | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [googleTransitRoutes, setGoogleTransitRoutes] = useState<
    Array<{
      id: string;
      duration: string;
      distanceMeters: number;
      hasWalkingStep: boolean;
      steps: Array<{
        travelMode: string;
        distanceMeters?: number;
        staticDuration?: string;
        instruction?: string;
        lineShortName?: string;
        lineName?: string;
        headsign?: string;
        departureStop?: string;
        arrivalStop?: string;
        departureTime?: string;
        arrivalTime?: string;
        stopCount?: number;
      }>;
    }>
  >([]);

  // Selected Bus Route (if user picked a bus number directly)
  const [selectedRouteInfo, setSelectedRouteInfo] = useState<{
    route: BusRoute;
    trips: BusTrip[];
    sampleStops: TripStopWithMeta[];
  } | null>(null);

  // Selected Trip Detail (Journey Guide + Timeline)
  const [tripDetail, setTripDetail] = useState<TripDetailResponse | null>(null);
  const [loadingTrip, setLoadingTrip] = useState(false);
  const [tripError, setTripError] = useState<string | null>(null);
  const [boardingStopId, setBoardingStopId] = useState<string | undefined>(undefined);
  const [destinationStopId, setDestinationStopId] = useState<string | undefined>(undefined);

  const fetchNearby = useCallback(
    async (
      lat: number,
      lng: number,
      stopFilter: string | null = null,
      updateFromToNearest = false,
      radiusOverride?: number
    ) => {
      setLoadingNearby(true);
      setNearbyError(null);
      try {
        const effRadius = radiusOverride ?? radiusKm;
        const todayStr = toLocalYmd(new Date());
        const isFullDay = travelDate !== todayStr && !useCustomTime;
        const sp = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          radiusKm: String(effRadius),
          date: travelDate,
        });
        if (isFullDay) sp.set("fullDay", "1");
        if (stopFilter) sp.set("stopId", stopFilter);
        const refIso = getEffectiveRefIso();
        if (refIso) sp.set("refTime", refIso);

        const res = await fetch(`/api/nearby?${sp.toString()}`);
        if (!res.ok) throw new Error("Unable to load nearby buses.");
        const json: NearbyDiscoveryResponse = await res.json();
        setNearbyData(json);

        if (updateFromToNearest && json.nearbyStops[0]) {
          const ns = json.nearbyStops[0].stop;
          setFromQuery(`My Live Location · ${ns.name}`);
          setFromStopId(ns.stopId);
          setSelectedDistrict(ns.district || "All Districts");
        }
      } catch (err) {
        setNearbyError((err as Error).message);
      } finally {
        setLoadingNearby(false);
      }
    },
    [travelDate, useCustomTime, getEffectiveRefIso, radiusKm]
  );

  const requestGpsLocation = useCallback(
    (onResolved?: (lat: number, lng: number, nearestStop?: StopLocation) => void) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setLocationNotice("Select a Tamil Nadu district or tap anywhere on the map.");
        return;
      }
      setLocatingGps(true);
      setLocationNotice(null);
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setGpsDenied(false);
          dismissLocHint();
          setUserLat(lat);
          setUserLng(lng);
          setUsingLiveLocation(true);
          setSelectedStopFilter(null);
          setLocatingGps(false);

          const sp = new URLSearchParams({
            lat: String(lat),
            lng: String(lng),
            radiusKm: "5",
            date: travelDate,
          });
          const refIso = getEffectiveRefIso();
          if (refIso) sp.set("refTime", refIso);
          try {
            const res = await fetch(`/api/nearby?${sp.toString()}`);
            if (res.ok) {
              const json: NearbyDiscoveryResponse = await res.json();
              setNearbyData(json);
              const ns = json.nearbyStops[0]?.stop;
              if (ns) {
                setFromQuery(`My Live Location · ${ns.name}`);
                setFromStopId(ns.stopId);
                setSelectedDistrict(ns.district || "All Districts");
              } else {
                setFromQuery("My Live Location (GPS)");
                setFromStopId(undefined);
              }
              onResolved?.(lat, lng, ns);
              return;
            }
          } catch {
            // Fallback below
          }
          void fetchNearby(lat, lng, null, true);
          onResolved?.(lat, lng, undefined);
        },
        () => {
          setLocatingGps(false);
          setGpsDenied(true);
          setLocationNotice("Location access denied — pick a district or starting stop.");
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    },
    [fetchNearby, travelDate, getEffectiveRefIso, dismissLocHint]
  );

  // Shortcut stop autocomplete when adding Home / Work
  useEffect(() => {
    if (!editingShortcut) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const sp = new URLSearchParams({ q: shortcutQuery.trim() });
        if (selectedDistrict && selectedDistrict !== "All Districts") {
          sp.set("preferDistrict", selectedDistrict);
        }
        const res = await fetch(`/api/locations?${sp.toString()}`, { signal: ctrl.signal });
        if (res.ok) {
          const json = await res.json();
          setShortcutSuggestions((json.stops ?? []).slice(0, 5));
        }
      } catch {
        // Ignore abort
      }
    }, 140);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [editingShortcut, shortcutQuery, selectedDistrict]);

  useEffect(() => {
    setRealNowMs(Date.now());
    void fetchNearby(userLat, userLng, selectedStopFilter, false);
    if (searchResult && searchResult.travelDate !== travelDate && (toQuery.trim() || toStopId)) {
      void runTripSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [travelDate, useCustomTime, customTime]);

  // From autocomplete strictly filtered to the selected District (unless All Districts)
  useEffect(() => {
    const cleanQ = fromQuery.replace(/^My Live Location\s*·\s*/i, "");
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const sp = new URLSearchParams({ q: cleanQ });
        if (selectedDistrict && selectedDistrict !== "All Districts") {
          sp.set("district", selectedDistrict);
        }
        const res = await fetch(`/api/locations?${sp.toString()}`, { signal: ctrl.signal });
        if (res.ok) {
          const json = await res.json();
          setFromSuggestions(json.stops ?? []);
        }
      } catch {
        // Ignore aborted fetch
      }
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [fromQuery, selectedDistrict]);

  // To autocomplete: shows selected District stops FIRST, then other districts/interstate; Bus Numbers ONLY when From is at default (empty)
  useEffect(() => {
    const q = toQuery.trim();
    const isFromDefault = !fromQuery.trim() && !fromStopId;
    if (!isFromDefault) {
      setToRouteSuggestions([]);
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const sp = new URLSearchParams({ q });
        if (selectedDistrict && selectedDistrict !== "All Districts") {
          sp.set("preferDistrict", selectedDistrict);
        }
        const [stopRes, routeRes] = await Promise.all([
          fetch(`/api/locations?${sp.toString()}`, { signal: ctrl.signal }),
          isFromDefault && q.length >= 1
            ? fetch(`/api/routes?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
            : Promise.resolve(null),
        ]);
        if (stopRes.ok) {
          const sj = await stopRes.json();
          setToStopSuggestions(sj.stops ?? []);
        }
        if (routeRes && routeRes.ok) {
          const rj = await routeRes.json();
          setToRouteSuggestions((rj.routes ?? []).slice(0, 6));
        } else {
          setToRouteSuggestions([]);
        }
      } catch {
        // Ignore aborted fetch
      }
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [toQuery, fromQuery, fromStopId, selectedDistrict]);

  const loadTripDetail = useCallback(
    async (
      tripId: string,
      boardId?: string,
      destId?: string,
      serviceDateOverride?: string,
      coordOverride?: { lat: number; lng: number } | null,
      pushHistory = true
    ) => {
      setLastSelectedTripId(tripId);
      dismissBusListHint();
      setLoadingTrip(true);
      setTripError(null);
      try {
        window.localStorage.setItem(
          SHEET_HINT_COUNT_KEY,
          String(Number(window.localStorage.getItem(SHEET_HINT_COUNT_KEY) ?? "0") + 1)
        );
      } catch {
        // Ignore storage errors
      }
      try {
        const sp = new URLSearchParams({
          date: serviceDateOverride ?? travelDate,
        });
        if (coordOverride !== null) {
          sp.set("userLat", String(coordOverride?.lat ?? userLat));
          sp.set("userLng", String(coordOverride?.lng ?? userLng));
        }
        if (boardId) sp.set("boardingStopId", boardId);
        if (destId) sp.set("destinationStopId", destId);
        const refIso = getEffectiveRefIso();
        if (refIso) sp.set("refTime", refIso);

        const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}?${sp.toString()}`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Unable to load trip details.");
        }
        const data: TripDetailResponse = await res.json();
        const resolvedBoardId =
          boardId ?? data.boardingArrival?.stop?.stopId ?? data.stops[0]?.stopId;
        const resolvedDestId =
          destId ?? data.stops[data.stops.length - 1]?.stopId;
        setTripDetail(data);
        setBoardingStopId(resolvedBoardId);
        setDestinationStopId(resolvedDestId);
        setDesktopSearchExpanded(false);
        if (pushHistory) pushNavLayer("trip");
        try {
          const url = new URL(window.location.href);
          url.searchParams.set("trip", tripId);
          if (resolvedBoardId) url.searchParams.set("stop", resolvedBoardId);
          else url.searchParams.delete("stop");
          window.history.replaceState(window.history.state, "", url.toString());
        } catch {
          // Ignore URL sync errors
        }
      } catch (err) {
        setTripError((err as Error).message);
      } finally {
        setLoadingTrip(false);
      }
    },
    [travelDate, userLat, userLng, getEffectiveRefIso, pushNavLayer]
  );

  const openBusRouteById = useCallback(
    async (route: BusRoute) => {
      setToQuery(`Bus ${route.routeCode} · ${route.name}`);
      setToFocused(false);
      setSearchResult(null);
      setSearchError(null);
      const res = await fetch(`/api/routes?routeId=${encodeURIComponent(route.routeId)}`);
      if (res.ok) {
        const json = await res.json();
        setSelectedRouteInfo(json);
        setTripDetail(null);
        setSelectedTransfer(null);
        pushNavLayer("search");
      }
    },
    [pushNavLayer]
  );

  const runTripSearch = useCallback(
    async (overrides?: {
      origin?: string;
      dest?: string;
      oId?: string;
      dId?: string;
      live?: boolean;
      lat?: number;
      lng?: number;
    }) => {
      const liveMode = overrides?.live ?? usingLiveLocation;
      const effLat = overrides?.lat ?? userLat;
      const effLng = overrides?.lng ?? userLng;
      const rawOq = (overrides?.origin ?? fromQuery).replace(/^My Live Location\s*·\s*/i, "");
      const oq =
        rawOq.trim() ||
        (selectedDistrict && selectedDistrict !== "All Districts"
          ? selectedDistrict
          : nearbyData?.nearbyStops?.[0]?.stop.name || "");
      const dq = overrides?.dest ?? toQuery;
      const oid = overrides !== undefined ? overrides.oId : fromStopId;
      const did = overrides !== undefined ? overrides.dId : toStopId;

      if (!dq.trim() && !did) {
        setSearchResult(null);
        setSelectedRouteInfo(null);
        setTripDetail(null);
        return;
      }

      if (!oq.trim() && !oid && !liveMode) {
        setSearchError("Select a District or a starting village/town first.");
        return;
      }

      setSearchingTrips(true);
      setSearchError(null);
      setSelectedRouteInfo(null);
      setTripDetail(null);
      setSelectedTransfer(null);
      setGoogleTransitRoutes([]);
      setNearbyBusFilter("");

      try {
        const currentMs = Date.now();
        setRealNowMs(currentMs);
        setShowEarlierDeparted(false);

        const sp = new URLSearchParams({
          origin: oq,
          destination: dq,
          date: travelDate,
        });
        if (oid) sp.set("originStopId", oid);
        if (did) sp.set("destinationStopId", did);
        if (liveMode) {
          sp.set("liveLocation", "1");
          sp.set("userLat", String(effLat));
          sp.set("userLng", String(effLng));
        }
        const refIso = getEffectiveRefIso();
        if (refIso) sp.set("refTime", refIso);

        const res = await fetch(`/api/search?${sp.toString()}`);
        if (!res.ok) throw new Error("Bus search failed.");
        const data: RouteSearchResponse = await res.json();
        setSearchResult(data);
        setSearchingTrips(false);
        pushNavLayer("search");
        if (data.status === "success" && (data.matches.length > 0 || (data.transferMatches?.length ?? 0) > 0)) {
          saveRecentSearch({
            origin: data.originResolved ? formatStopWithDistrict(data.originResolved) : oq,
            originStopId: data.originResolved?.stopId ?? oid,
            dest: data.destinationResolved ? formatStopWithDistrict(data.destinationResolved) : dq,
            destStopId: data.destinationResolved?.stopId ?? did,
            district: selectedDistrict,
          });
        }

        // Fetch Google Transit fallback ONLY if no direct OR transfer bus matched (non-blocking for main UI)
        if (
          data.status !== "success" ||
          (data.matches.length === 0 && (data.transferMatches?.length ?? 0) === 0)
        ) {
          const gtSp = new URLSearchParams({
            origin: oq.split("·")[0].trim(),
            destination: dq.split("·")[0].trim(),
          });
          if (liveMode) {
            gtSp.set("originLat", String(effLat));
            gtSp.set("originLng", String(effLng));
          } else if (data.originResolved?.lat != null && data.originResolved?.lng != null) {
            gtSp.set("originLat", String(data.originResolved.lat));
            gtSp.set("originLng", String(data.originResolved.lng));
          }
          if (data.destinationResolved?.lat != null && data.destinationResolved?.lng != null) {
            gtSp.set("destLat", String(data.destinationResolved.lat));
            gtSp.set("destLng", String(data.destinationResolved.lng));
          }
          void fetch(`/api/google-transit?${gtSp.toString()}`)
            .then((gtRes) => (gtRes.ok ? gtRes.json() : null))
            .then((gtJson) => {
              if (gtJson?.configured && Array.isArray(gtJson.routes)) {
                setGoogleTransitRoutes(gtJson.routes);
              }
            })
            .catch(() => {});
        }

        setTripDetail(null);
        setSelectedTransfer(null);
      } catch (err) {
        setSearchError((err as Error).message);
      } finally {
        setSearchingTrips(false);
      }
    },
    [
      fromQuery,
      toQuery,
      fromStopId,
      toStopId,
      selectedDistrict,
      nearbyData,
      usingLiveLocation,
      userLat,
      userLng,
      travelDate,
      getEffectiveRefIso,
      pushNavLayer,
      saveRecentSearch,
    ]
  );

  const handleMapClick = (lat: number, lng: number) => {
    setUserLat(lat);
    setUserLng(lng);
    setSelectedStopFilter(null);
    setSearchResult(null);
    setSelectedRouteInfo(null);
    setTripDetail(null);
    setLastSelectedTripId(null);
    setNearbyBusFilter("");
    setMobileFullList(false);
    setToQuery("");
    setToStopId(undefined);
    void fetchNearby(lat, lng, null, true);
  };

  const handleSelectDistrict = (preset: DistrictPreset) => {
    setUserLat(preset.lat);
    setUserLng(preset.lng);
    setSelectedDistrict(preset.district);
    setLocationNotice(null);
    setSelectedStopFilter(null);
    setFromQuery("");
    setFromStopId(undefined);
    setSearchResult(null);
    setSelectedTransfer(null);
    setSelectedRouteInfo(null);
    setTripDetail(null);
    setLastSelectedTripId(null);
    setNearbyBusFilter("");
    setMobileFullList(false);
    void fetchNearby(preset.lat, preset.lng, null, false);
  };

  const handleBackFromTrip = useCallback(() => {
    setTripDetail(null);
    setSelectedTransfer(null);
    setMobileSheetExpanded(false);
    setDesktopSearchExpanded(false);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("trip") || url.searchParams.has("stop")) {
        url.searchParams.delete("trip");
        url.searchParams.delete("stop");
        window.history.replaceState(window.history.state, "", url.toString());
      }
    } catch {
      // Ignore URL sync errors
    }
    if (navStackRef.current[navStackRef.current.length - 1] === "trip") {
      try {
        window.history.back();
      } catch {
        navStackRef.current.pop();
      }
    }
  }, []);

  const handleClearDestination = useCallback(() => {
    setToQuery("");
    setToStopId(undefined);
    setSearchResult(null);
    setSelectedTransfer(null);
    setSearchError(null);
    setSelectedRouteInfo(null);
    setTripDetail(null);
    setLastSelectedTripId(null);
    setNearbyBusFilter("");
    setGoogleTransitRoutes([]);
    setMobileFullList(false);
    setMobileSheetExpanded(false);
    setDesktopSearchExpanded(false);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("trip") || url.searchParams.has("stop")) {
        url.searchParams.delete("trip");
        url.searchParams.delete("stop");
        window.history.replaceState(window.history.state, "", url.toString());
      }
    } catch {
      // Ignore URL sync errors
    }
    if (navStackRef.current[navStackRef.current.length - 1] === "search") {
      try {
        window.history.back();
      } catch {
        navStackRef.current.pop();
      }
    }
  }, []);

  const uniqueNearbyStops = useMemo(() => {
    const list = nearbyData?.nearbyStops ?? [];
    const seen = new Set<string>();
    const out: typeof list = [];
    for (const s of list) {
      const key = s.stop.name.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
      if (out.length >= 8) break;
    }
    return out;
  }, [nearbyData]);

  const nearbyBusesModel = useMemo(() => {
    const rawList = nearbyData?.nearbyBuses ?? [];
    const chosenMs =
      useCustomTime && customTime
        ? parseServiceTimeMs(travelDate, customTime, 0)
        : null;
    const q = nearbyBusFilter.trim().toLowerCase();

    // 1. Filter + Deduplicate identical (routeCode + stopName + time) rows
    const deduped: typeof rawList = [];
    const seenKeys = new Set<string>();
    for (const b of rawList) {
      if (chosenMs != null) {
        const bMs = parseServiceTimeMs(travelDate, b.scheduledTimeAtStop, 0);
        if (bMs != null && bMs < chosenMs) continue;
      }
      if (q && !b.routeCode.toLowerCase().includes(q)) {
        continue;
      }
      const key = `${b.routeCode.trim().toUpperCase()}::${b.nearestStop.name.trim().toLowerCase()}::${b.scheduledTimeAtStop}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      deduped.push(b);
    }

    // 2. Track later departures per (routeCode + stopName) for "Next bus HH:MM" fallback
    const timesByRouteStop = new Map<string, string[]>();
    for (const b of deduped) {
      const k = `${b.routeCode.trim().toUpperCase()}::${b.nearestStop.name.trim().toLowerCase()}`;
      const arr = timesByRouteStop.get(k) ?? [];
      if (!arr.includes(b.scheduledTimeAtStop)) arr.push(b.scheduledTimeAtStop);
      timesByRouteStop.set(k, arr);
    }
    for (const arr of timesByRouteStop.values()) arr.sort();

    const todayStr = toLocalYmd(new Date(realNowMs));
    const isPastDate = travelDate < todayStr;
    const isFutureDate = travelDate > todayStr;

    const enriched = deduped.map((bus) => {
      const busMs = parseServiceTimeMs(travelDate, bus.scheduledTimeAtStop, 0);
      const isPastBus =
        isPastDate || (travelDate === todayStr && busMs != null && busMs < realNowMs);
      const liveMins =
        busMs != null
          ? Math.max(0, Math.round((busMs - realNowMs) / 60000))
          : bus.minutesUntilArrival;

      let catchability: "leave_now" | "hurry" | "missed" | "scheduled" | "past" =
        "scheduled";
      if (isPastBus) {
        catchability = "past";
      } else if (!isFutureDate) {
        const buffer = liveMins - bus.walkMinutes;
        if (buffer >= 2) catchability = "leave_now";
        else if (buffer >= -1) catchability = "hurry";
        else catchability = "missed";
      }

      const rk = `${bus.routeCode.trim().toUpperCase()}::${bus.nearestStop.name.trim().toLowerCase()}`;
      const allTimes = timesByRouteStop.get(rk) ?? [];
      const nextDeparture = allTimes.find((tm) => tm > bus.scheduledTimeAtStop) ?? null;

      return { bus, isPastBus, isFutureDate, liveMins, catchability, nextDeparture };
    });

    enriched.sort((a, b) => {
      if (nearbySort === "walk") {
        if (a.isPastBus !== b.isPastBus) return a.isPastBus ? 1 : -1;
        if (a.bus.walkMinutes !== b.bus.walkMinutes) {
          return a.bus.walkMinutes - b.bus.walkMinutes;
        }
        return a.liveMins - b.liveMins;
      }
      // "soonest": catchable upcoming buses first, likely missed next, past at bottom
      const rank = (c: string) =>
        c === "leave_now" ? 0 : c === "hurry" ? 1 : c === "scheduled" ? 2 : c === "missed" ? 3 : 4;
      const ra = rank(a.catchability);
      const rb = rank(b.catchability);
      if (ra !== rb) return ra - rb;
      return a.liveMins - b.liveMins;
    });

    return enriched;
  }, [nearbyData, nearbyBusFilter, travelDate, useCustomTime, customTime, realNowMs, nearbySort]);

  const filteredMatchesData = useMemo(() => {
    if (!searchResult || searchResult.status !== "success") {
      return { items: [] as FilteredMatchItem[], hiddenPastCount: 0, upcomingFirst: undefined };
    }
    return classifyAndFilterMatches(
      searchResult.matches,
      travelDate,
      useCustomTime,
      customTime,
      realNowMs,
      showEarlierDeparted
    );
  }, [
    searchResult,
    travelDate,
    useCustomTime,
    customTime,
    realNowMs,
    showEarlierDeparted,
  ]);

  const filteredRouteTrips = useMemo(() => {
    if (!selectedRouteInfo) return [] as Array<{ trip: BusTrip; isPast: boolean }>;
    const todayStr = toLocalYmd(new Date(realNowMs));
    const isToday = travelDate === todayStr;
    const isFutureDate = travelDate > todayStr;
    const chosenMs =
      useCustomTime && customTime
        ? parseServiceTimeMs(travelDate, customTime, 0)
        : null;

    const out: Array<{ trip: BusTrip; isPast: boolean }> = [];
    for (const trip of selectedRouteInfo.trips) {
      const tripMs = parseServiceTimeMs(travelDate, trip.departureTime, 0);
      if (isFutureDate) {
        if (chosenMs != null && tripMs != null && tripMs < chosenMs) continue;
        out.push({ trip, isPast: false });
      } else if (!isToday) {
        if (chosenMs != null && tripMs != null && tripMs < chosenMs) continue;
        out.push({ trip, isPast: true });
      } else {
        const isBeforeRealNow = tripMs != null && tripMs < realNowMs;
        if (useCustomTime) {
          if (chosenMs != null && tripMs != null && tripMs < chosenMs) continue;
          out.push({ trip, isPast: isBeforeRealNow });
        } else {
          if (isBeforeRealNow && !showEarlierDeparted) continue;
          out.push({ trip, isPast: isBeforeRealNow });
        }
      }
    }
    return out;
  }, [
    selectedRouteInfo,
    travelDate,
    useCustomTime,
    customTime,
    realNowMs,
    showEarlierDeparted,
  ]);

  const estimatedBusPosition = useMemo(() => {
    if (!tripDetail || tripDetail.progress.state !== "Estimated") return null;
    const seg = tripDetail.progress.currentSegment;
    if (!seg) return null;
    const { fromStop, toStop, segmentPercent } = seg;
    if (
      fromStop.stop.lat == null ||
      fromStop.stop.lng == null ||
      toStop.stop.lat == null ||
      toStop.stop.lng == null
    ) {
      return null;
    }
    const r = segmentPercent / 100;
    return {
      lat: fromStop.stop.lat + (toStop.stop.lat - fromStop.stop.lat) * r,
      lng: fromStop.stop.lng + (toStop.stop.lng - fromStop.stop.lng) * r,
      label: tripDetail.progress.explanation,
      shortLabel: tripDetail.route.routeCode,
    };
  }, [tripDetail]);

  const hasActiveMobileTrip = Boolean(tripDetail || selectedTransfer || loadingTrip);
  const hideMobileChromeForList =
    isMobileViewport && mobileFullList && !hasActiveMobileTrip;
  const activeDistrictPreset = ALL_TN_DISTRICTS.find(
    (h) => h.district === selectedDistrict
  );
  const selectedDistrictLabel =
    uiLang === "ta"
      ? activeDistrictPreset?.labelTa ?? selectedDistrict
      : activeDistrictPreset?.label ?? selectedDistrict;
  const selectedDateTimeLabel = `${formatFriendlyDate(
    travelDate,
    toLocalYmd(new Date(realNowMs)),
    uiLang
  )} · ${useCustomTime ? customTime : t.nowBtn}`;
  const selectedLocationLabel = usingLiveLocation
    ? nearbyData?.nearbyStops[0]?.stop.name
      ? `${t.nearMe} · ${displayPlace(nearbyData.nearbyStops[0].stop.name, uiLang)}`
      : `${t.nearMe} (GPS)`
    : fromQuery.trim()
      ? displayPlace(fromQuery.trim(), uiLang)
      : selectedDistrictLabel;
  const selectedStopFilterName = selectedStopFilter
    ? nearbyData?.nearbyStops.find((s) => s.stop.stopId === selectedStopFilter)?.stop.name ??
      null
    : null;

  useEffect(() => {
    setMobileSheetExpanded(false);
    if (sheetScrollRef.current) sheetScrollRef.current.scrollTop = 0;
  }, [tripDetail?.trip.tripId, selectedTransfer?.transferId]);

  useEffect(() => {
    const active = isMobileViewport && hasActiveMobileTrip;
    try {
      document.body.setAttribute("data-mobile-trip-active", active ? "true" : "false");
    } catch {
      // Ignore SSR/DOM errors
    }
    return () => {
      try {
        document.body.removeAttribute("data-mobile-trip-active");
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [isMobileViewport, hasActiveMobileTrip]);

  const activeTripWalkMins = useMemo(() => {
    if (!tripDetail) return null;
    const isNearbyLiveContext =
      usingLiveLocation || (!searchResult && !selectedRouteInfo);
    if (!isNearbyLiveContext) return null;
    return (
      nearbyData?.nearbyStops.find(
        (ns) =>
          ns.stop.stopId ===
          (boardingStopId ?? tripDetail.boardingArrival?.stop.stopId)
      )?.walkMinutes ?? null
    );
  }, [
    tripDetail,
    usingLiveLocation,
    searchResult,
    selectedRouteInfo,
    nearbyData,
    boardingStopId,
  ]);

  const handleFloatingShare = useCallback(async () => {
    if (!tripDetail) return;
    const destName = displayPlace(
      tripDetail.stops[tripDetail.stops.length - 1]?.stop.name ?? tripDetail.route.name,
      uiLang
    );
    const boardStopObj = tripDetail.boardingArrival?.stop ?? tripDetail.stops[0];
    const boardStopName = displayPlace(boardStopObj?.stop.name ?? "", uiLang);
    const boardT = formatTime12h(
      tripDetail.boardingArrival?.scheduledTime ??
        tripDetail.stops[0]?.scheduledDeparture ??
        tripDetail.trip.departureTime
    );
    let shareUrl = typeof window !== "undefined" ? window.location.href : "";
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("trip", tripDetail.trip.tripId);
      if (boardStopObj?.stopId) u.searchParams.set("stop", boardStopObj.stopId);
      shareUrl = u.toString();
    } catch {
      // Ignore URL build errors
    }
    const shareText = `Bus ${tripDetail.route.routeCode} → ${destName}\nBoard at ${boardStopName} (${boardT}) · Namma Vazhi\n${shareUrl}`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: `Bus ${tripDetail.route.routeCode} · ${destName}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl || shareText);
        setFloatingShareCopied(true);
        setTimeout(() => setFloatingShareCopied(false), 1800);
      }
    } catch {
      // Share cancelled
    }
  }, [tripDetail, uiLang]);

  const handleCardListKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const cards = Array.from(document.querySelectorAll<HTMLButtonElement>("button.nv-bus-card"));
      const idx = cards.indexOf(e.currentTarget);
      if (idx === -1) return;
      const nextIdx = e.key === "ArrowDown" ? idx + 1 : idx - 1;
      if (nextIdx >= 0 && nextIdx < cards.length) {
        e.preventDefault();
        cards[nextIdx].focus();
      }
    },
    []
  );

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const tId = sp.get("trip");
      const sId = sp.get("stop");
      if (tId) {
        void loadTripDetail(tId, sId ?? undefined, undefined, undefined, undefined, false);
      }
    } catch {
      // Ignore URL parse errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || reportModalOpen) return;
      if (tripDetail || selectedTransfer) {
        e.preventDefault();
        handleBackFromTrip();
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [reportModalOpen, tripDetail, selectedTransfer, handleBackFromTrip]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const check = () => {
      if (window.innerWidth < 1024) {
        setDesktopScrolledPastSearch(false);
        return;
      }
      const el = searchFormSentinelRef.current;
      if (!el) {
        setDesktopScrolledPastSearch(false);
        return;
      }
      const rect = el.getBoundingClientRect();
      setDesktopScrolledPastSearch(rect.bottom <= 56);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check, { passive: true });
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [hasActiveMobileTrip, desktopSearchExpanded, hideMobileChromeForList]);

  return (
    <div className={isMobileViewport && hasActiveMobileTrip ? "" : "space-y-2.5 sm:space-y-0"}>
      <StartupSplash lang={uiLang} />

      {/* Unified Split Workspace (Desktop adapts naturally with sticky full-height map and no inside section scrollbar) */}
      <div
        className={
          isMobileViewport && hasActiveMobileTrip
            ? "relative h-[100dvh] w-full overflow-hidden"
            : "grid grid-cols-1 gap-2.5 lg:flex lg:items-start lg:gap-4"
        }
      >
        {/* MAP: below Saved Routes on mobile Home (order-3); full top area during trip; sticky full-height right on desktop */}
        <div
          className={
            isMobileViewport && hasActiveMobileTrip
              ? `w-full transition-[height] duration-300 ease-out ${
                  mobileSheetExpanded ? "h-[26%]" : "h-[60%]"
                }`
              : `${
                  hideMobileChromeForList ? "hidden lg:block " : ""
                }order-3 lg:order-2 lg:flex-1 lg:sticky lg:top-[59px] lg:h-[calc(100dvh-120px)]`
          }
        >
          <TransitMap
            centerLat={userLat}
            centerLng={userLng}
            radiusKm={nearbyData?.radiusKm ?? 5}
            showRadius={!tripDetail && !selectedTransfer}
            nearbyStops={nearbyData?.nearbyStops ?? []}
            nearbyBuses={nearbyData?.nearbyBuses ?? []}
            selectedStopId={selectedStopFilter}
            highlightedTripId={hoveredTripId}
            highlightedStopId={hoveredStopId}
            routeStops={
              selectedTransfer
                ? selectedTransfer.leg1Stops
                : tripDetail?.stops ?? selectedRouteInfo?.sampleStops ?? []
            }
            secondaryRouteStops={
              selectedTransfer
                ? selectedTransfer.leg2Stops
                : tripDetail?.feederInfo?.stops ?? []
            }
            boardingStopId={
              selectedTransfer
                ? selectedTransfer.leg1.originStop.stopId
                : boardingStopId
            }
            transferStopId={
              selectedTransfer
                ? selectedTransfer.transferStop.stopId
                : tripDetail?.feederInfo?.transferStop.stopId ?? null
            }
            destinationStopId={
              selectedTransfer
                ? selectedTransfer.leg2.destinationStop.stopId
                : destinationStopId
            }
            estimatedBusPosition={selectedTransfer ? null : estimatedBusPosition}
            onMapClick={handleMapClick}
            onStopSelect={(stopId) => {
              setSelectedStopFilter(stopId);
              setSearchResult(null);
              setSelectedTransfer(null);
              setTripDetail(null);
              void fetchNearby(userLat, userLng, stopId, false);
            }}
            onBusSelect={(tripId, stopId) => {
              setSelectedTransfer(null);
              void loadTripDetail(tripId, stopId);
            }}
            onRadiusChange={(km) => {
              setRadiusKm(km);
              void fetchNearby(userLat, userLng, selectedStopFilter, false, km);
            }}
            onLocateMe={requestGpsLocation}
            lang={uiLang}
            isMobile={isMobileViewport}
            boardingWalkMinutes={activeTripWalkMins}
            onFloatingBack={
              isMobileViewport && hasActiveMobileTrip ? handleBackFromTrip : undefined
            }
            onFloatingShare={
              isMobileViewport && tripDetail ? () => void handleFloatingShare() : undefined
            }
            floatingCopied={floatingShareCopied}
            backLabel={
              searchResult || selectedRouteInfo
                ? uiLang === "ta"
                  ? "பட்டியல்"
                  : "Results"
                : uiLang === "ta"
                  ? "அருகில்"
                  : "Nearby"
            }
            heightClass={
              isMobileViewport && hasActiveMobileTrip
                ? "h-full rounded-none border-x-0 border-t-0"
                : "h-36 sm:h-44 lg:h-full"
            }
          />
        </div>

        {/* LEFT RAIL (fixed 400-420px column on desktop, adapts to content without inner scrollbar) / MOBILE INTERACTION SHEET */}
        <div
          className={
            isMobileViewport && hasActiveMobileTrip
              ? "contents"
              : "contents lg:flex lg:order-1 lg:w-[400px] xl:w-[420px] lg:shrink-0 lg:flex-col lg:gap-2.5"
          }
        >
          {/* Journey Search Card: TOPMOST on Mobile & Desktop (order-1); collapses to 1-line "Search again" when viewing trip on Desktop */}
          <section
            className={`order-1 lg:shrink-0 ${
              hasActiveMobileTrip || hideMobileChromeForList ? "hidden lg:block " : ""
            }rounded-2xl border border-slate-200/90 bg-white ${
              hasActiveMobileTrip && !desktopSearchExpanded
                ? "p-2.5"
                : "p-3 shadow-sm space-y-2"
            }`}
          >
            {hasActiveMobileTrip && !desktopSearchExpanded ? (
              <div className="hidden lg:flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
                  <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate font-semibold text-slate-800">
                    {selectedLocationLabel}
                  </span>
                  <span className="shrink-0 text-slate-400">·</span>
                  <span className="shrink-0 whitespace-nowrap text-slate-500">
                    {selectedDateTimeLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDesktopSearchExpanded(true)}
                  className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
                >
                  {t.searchAgain}
                </button>
              </div>
            ) : (
            <>
            {hasActiveMobileTrip && desktopSearchExpanded && (
              <div className="hidden lg:flex items-center justify-between text-[11px] text-slate-500 pb-0.5">
                <span className="font-bold text-slate-700">{t.searchAgain}</span>
                <button
                  type="button"
                  onClick={() => setDesktopSearchExpanded(false)}
                  className="rounded-md px-1.5 py-0.5 font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}
            {!hasActiveMobileTrip && !hideMobileChromeForList && (
              <div className="space-y-0.5 pb-1">
                <h1 className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-slate-900 leading-tight">
                  {uiLang === "ta" ? "எங்கே செல்கிறீர்கள்?" : "Where are you going?"}
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 leading-snug">
                  {uiLang === "ta"
                    ? "இடம் அல்லது பேருந்து எண்ணைத் தேடுங்கள், அல்லது கீழே உள்ள பேருந்தைத் தேர்ந்தெடுக்கவும்."
                    : "Search a place or bus number, or pick a bus near you below."}
                </p>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runTripSearch();
              }}
              className="space-y-2"
            >
              {/* TOP PRIORITY: Connected From -> To Journey Box (both Mobile and Desktop) */}
              <div className="relative rounded-2xl border border-slate-200 bg-slate-50/70 transition-colors focus-within:border-blue-400">
                {/* FROM */}
                <div className="relative flex items-center px-3 py-2 pr-11 focus-within:rounded-t-2xl focus-within:bg-white">
                  <span className="mr-2.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
                  <input
                    type="text"
                    value={fromQuery}
                    onFocus={() => setFromFocused(true)}
                    onBlur={() => setTimeout(() => setFromFocused(false), 180)}
                    onChange={(e) => {
                      setFromQuery(e.target.value);
                      setFromStopId(undefined);
                      setUsingLiveLocation(false);
                    }}
                    placeholder={
                      gpsDenied && !fromQuery.trim()
                        ? uiLang === "ta"
                          ? "எங்கிருந்து புறப்படுகிறீர்கள்?"
                          : "Where are you starting from?"
                        : t.fromPlaceholderDist(selectedDistrict)
                    }
                    className="w-full min-w-0 bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  {fromQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFromQuery("");
                        setFromStopId(undefined);
                        setUsingLiveLocation(false);
                      }}
                      aria-label="Clear origin"
                      className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => requestGpsLocation()}
                      disabled={locatingGps}
                      title={t.nearMe}
                      aria-label={t.nearMe}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                        usingLiveLocation
                          ? "bg-blue-600 text-white"
                          : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                      }`}
                    >
                      {locatingGps ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <LocateFixed className="h-3 w-3" />
                      )}
                      <span className="hidden sm:inline">{t.nearMe}</span>
                    </button>
                  )}

                  {fromFocused && (
                    <ul className="absolute left-0 top-full z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                      <li className="border-b border-slate-100">
                        <button
                          type="button"
                          onMouseDown={() => {
                            setFromFocused(false);
                            requestGpsLocation((lat, lng, ns) => {
                              if (toQuery.trim() || toStopId) {
                                void runTripSearch({
                                  origin: ns?.name ?? "",
                                  oId: ns?.stopId,
                                  dest: toQuery,
                                  dId: toStopId,
                                  live: true,
                                  lat,
                                  lng,
                                });
                              }
                            });
                          }}
                          className="flex w-full items-center justify-between bg-blue-50/70 px-3 py-2.5 text-left text-xs hover:bg-blue-100/80 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                              <LocateFixed className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-blue-900">
                                {t.useGpsTitle}
                              </div>
                              <div className="truncate text-[11px] text-blue-700">
                                {t.useGpsDesc}
                              </div>
                            </div>
                          </div>
                          <span className="ml-2 shrink-0 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            GPS
                          </span>
                        </button>
                      </li>
                      {fromSuggestions.map((s) => (
                        <li key={s.stopId}>
                          <button
                            type="button"
                            onMouseDown={() => {
                              setFromQuery(formatStopWithDistrict(s));
                              setFromStopId(s.stopId);
                              setUsingLiveLocation(false);
                              setFromFocused(false);
                              if (s.lat != null && s.lng != null) {
                                setUserLat(s.lat);
                                setUserLng(s.lng);
                                if (s.district) setSelectedDistrict(s.district);
                                void fetchNearby(s.lat, s.lng, s.stopId, false);
                              }
                            }}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-blue-50 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-slate-900">
                                {displayPlace(s.name, uiLang)}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {/bus stand|bus station|terminus|terminal|hub|cmbt|kcbt/i.test(
                                  `${s.name} ${s.landmark ?? ""}`
                                )
                                  ? uiLang === "ta"
                                    ? "பேருந்து நிலையம் · "
                                    : "Bus Stand · "
                                  : uiLang === "ta"
                                    ? "பேருந்து நிறுத்தம் · "
                                    : "Bus Stop · "}
                                {s.town !== s.district && s.town !== s.name
                                  ? `${displayPlace(s.town, uiLang)} · `
                                  : ""}
                                {displayPlace(s.district, uiLang)}
                              </div>
                            </div>
                            <span className="ml-2 shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              {displayPlace(s.district, uiLang)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mx-3 border-t border-slate-200/80" />

                {/* Floating Swap Button */}
                <button
                  type="button"
                  title="Swap From and To"
                  aria-label="Swap From and To"
                  onClick={() => {
                    const cleanFrom = fromQuery.replace(/^My Live Location\s*·\s*/i, "");
                    setFromQuery(toQuery);
                    setToQuery(cleanFrom);
                    setFromStopId(toStopId);
                    setToStopId(fromStopId);
                    setUsingLiveLocation(false);
                    if (toQuery.trim()) {
                      const parts = toQuery.split("·").map((s) => s.trim());
                      const swappedDist = parts.length > 1 ? parts[1] : "All Districts";
                      setSelectedDistrict(swappedDist);
                    }
                  }}
                  className="flex absolute right-2.5 top-1/2 z-20 -translate-y-1/2 h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs hover:border-blue-400 hover:text-blue-600 cursor-pointer"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                </button>

                {/* TO (Destination OR Bus Number) */}
                <div className="relative flex items-center px-3 py-2 pr-11 focus-within:rounded-b-2xl focus-within:bg-white">
                  <MapPin className="mr-2.5 h-4 w-4 shrink-0 text-rose-500" />
                  <input
                    type="text"
                    value={toQuery}
                    onFocus={() => setToFocused(true)}
                    onBlur={() => setTimeout(() => setToFocused(false), 180)}
                    onChange={(e) => {
                      setToQuery(e.target.value);
                      setToStopId(undefined);
                      if (!e.target.value.trim()) {
                        setSearchResult(null);
                        setSelectedRouteInfo(null);
                      }
                    }}
                    placeholder={
                      !fromQuery.trim() && !fromStopId
                        ? t.toPlaceholderDefault
                        : t.toPlaceholderWithFrom
                    }
                    className="w-full min-w-0 bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  {toQuery && (
                    <button
                      type="button"
                      onClick={handleClearDestination}
                      aria-label="Clear destination"
                      className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {/* Autocomplete: Bus Numbers shown ONLY when From is at District default */}
                  {toFocused &&
                    (toStopSuggestions.length > 0 ||
                      (!fromQuery.trim() && !fromStopId && toRouteSuggestions.length > 0)) && (
                      <div className="absolute left-0 top-full z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                        {!fromQuery.trim() && !fromStopId && toRouteSuggestions.length > 0 && (
                          <div className="border-b border-slate-100 pb-1">
                            <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Bus Numbers
                            </div>
                            {toRouteSuggestions.map((r) => (
                              <button
                                key={r.routeId}
                                type="button"
                                onMouseDown={() => void openBusRouteById(r)}
                                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs hover:bg-blue-50 cursor-pointer"
                              >
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${getOperatorBadgeClass(
                                    r.operator
                                  )}`}
                                >
                                  {r.routeCode}
                                </span>
                                <span className="truncate font-semibold text-slate-900">
                                  {displayPlace(r.name, uiLang)}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        {toStopSuggestions.length > 0 && (
                          <div>
                            <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Bus Stands, Bus Stops &amp; Towns
                            </div>
                            {toStopSuggestions.map((s) => (
                              <button
                                key={s.stopId}
                                type="button"
                                onMouseDown={() => {
                                  const label = formatStopWithDistrict(s);
                                  setToQuery(label);
                                  setToStopId(s.stopId);
                                  setToFocused(false);
                                  void runTripSearch({
                                    origin: fromQuery,
                                    oId: fromStopId,
                                    dest: label,
                                    dId: s.stopId,
                                  });
                                }}
                                className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-blue-50 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-slate-900">
                                    {s.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {/bus stand|bus station|terminus|terminal|hub|cmbt|kcbt/i.test(
                                      `${s.name} ${s.landmark ?? ""}`
                                    )
                                      ? "Bus Stand · "
                                      : "Bus Stop · "}
                                    {s.town !== s.district && s.town !== s.name ? `${s.town} · ` : ""}
                                    {s.district} Dist.
                                  </div>
                                </div>
                                <span className="ml-2 shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                  {s.district}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                </div>
              </div>

              {/* Gentle GPS consent explanation before first prompt */}
              {showLocHint && !usingLiveLocation && !gpsDenied && (
                <div className="lg:hidden flex items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/50 px-2.5 py-1.5 text-[11px] text-slate-600">
                  <span>
                    {uiLang === "ta"
                      ? "அருகிலுள்ள நிறுத்தங்களைக் காட்ட மட்டும் இருப்பிட அனுமதி தேவை."
                      : "Allow location to find buses near you. Used only for nearby stops."}
                  </span>
                  <button
                    type="button"
                    onClick={dismissLocHint}
                    aria-label="Dismiss location tip"
                    className="shrink-0 rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}

              {/* Compact Bottom Row: always visible on Mobile & Desktop (District · Date · Now) */}
              <div className="flex items-center justify-between gap-2">
                <div className="relative min-w-0 flex-1">
                  <select
                    aria-label="Select Tamil Nadu District"
                    value={selectedDistrict}
                    onChange={(e) => {
                      const found = ALL_TN_DISTRICTS.find(
                        (h) => h.district === e.target.value
                      );
                      if (found) handleSelectDistrict(found);
                    }}
                    className="h-9 w-full appearance-none truncate rounded-xl border border-slate-200 bg-slate-50 pl-2.5 pr-7 text-xs font-bold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none cursor-pointer"
                  >
                    {ALL_TN_DISTRICTS.map((h) => (
                      <option key={h.district} value={h.district}>
                        {uiLang === "ta" ? h.labelTa : h.label}
                      </option>
                    ))}
                    {!ALL_TN_DISTRICTS.some((h) => h.district === selectedDistrict) && (
                      <option value={selectedDistrict}>{selectedDistrict}</option>
                    )}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <label className="relative flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 focus-within:border-blue-500 focus-within:bg-white cursor-pointer">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span className="whitespace-nowrap">
                      {formatFriendlyDate(travelDate, toLocalYmd(new Date(realNowMs)), uiLang)}
                    </span>
                    <input
                      type="date"
                      aria-label="Travel date"
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>

                  {useCustomTime ? (
                    <div className="flex h-9 items-center gap-1 rounded-xl border border-blue-500 bg-blue-50/70 px-2">
                      <input
                        type="time"
                        aria-label="Custom departure time"
                        value={customTime}
                        onChange={(e) => setCustomTime(e.target.value)}
                        className="w-[74px] bg-transparent font-mono text-xs font-bold text-blue-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setUseCustomTime(false)}
                        aria-label="Reset to current time"
                        className="rounded-md px-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setUseCustomTime(true)}
                      className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 hover:border-slate-300 hover:bg-slate-100/70 cursor-pointer"
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span>{t.nowBtn}</span>
                    </button>
                  )}
                </div>
              </div>

              {locationNotice && (
                <p className="text-[11px] font-medium text-slate-500">{locationNotice}</p>
              )}

              {/* Show crisp Search action button ONLY when user enters a destination (eliminates confusing fake 3rd search bar) */}
              {(toQuery.trim() || toStopId) && (
                <button
                  type="submit"
                  disabled={searchingTrips}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-xs sm:text-sm font-bold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {searchingTrips ? (
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  ) : (
                    <Search className="h-4 w-4 shrink-0" />
                  )}
                  <span>{searchingTrips ? t.findingBuses : t.findBuses}</span>
                </button>
              )}
            </form>
            <div ref={searchFormSentinelRef} className="h-px w-full" aria-hidden="true" />

            {/* Quick 1-Tap Shortcuts (Home / Work + Stacked Recent Searches on BOTH Mobile & Desktop) */}
            {!searchResult &&
              !selectedRouteInfo &&
              !tripDetail && (
                <div className="space-y-2 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {(["home", "work"] as const).map((kind) => {
                      const saved = savedPlaces[kind];
                      const kindLabel =
                        kind === "home"
                          ? uiLang === "ta"
                            ? "வீடு"
                            : "Home"
                          : uiLang === "ta"
                            ? "வேலை"
                            : "Work";
                      const IconComp = kind === "home" ? Home : Briefcase;
                      return saved ? (
                        <div
                          key={kind}
                          className="inline-flex items-center rounded-xl border border-blue-200 bg-blue-50/70 overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setToQuery(saved.label);
                              setToStopId(saved.stopId);
                              void runTripSearch({
                                origin: fromQuery,
                                oId: fromStopId,
                                dest: saved.label,
                                dId: saved.stopId,
                              });
                            }}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-bold text-blue-900 hover:bg-blue-100 cursor-pointer"
                          >
                            <IconComp className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                            <span>{kindLabel}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSavedPlaces((prev) => {
                                const next = { ...prev };
                                delete next[kind];
                                try {
                                  window.localStorage.setItem(SAVED_PLACES_KEY, JSON.stringify(next));
                                } catch {}
                                return next;
                              });
                            }}
                            aria-label={`Remove ${kindLabel} shortcut`}
                            className="border-l border-blue-200 px-2 py-1.5 text-blue-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => {
                            setEditingShortcut(editingShortcut === kind ? null : kind);
                            setShortcutQuery("");
                            setShortcutSuggestions([]);
                          }}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-blue-400 hover:bg-white hover:text-blue-700 cursor-pointer"
                        >
                          <IconComp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>
                            {uiLang === "ta"
                              ? `${kindLabel} சேர்`
                              : `Add ${kindLabel}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {recentSearches.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-500">
                        {uiLang === "ta" ? "அண்மைத் தேடல்கள்" : "Recent searches"}
                      </div>
                      <div className="space-y-1.5">
                        {recentSearches.map((item, idx) => {
                          const originShort = item.origin.split("·")[0].trim();
                          const destShort = item.dest.split("·")[0].trim();
                          return (
                            <div
                              key={`${item.origin}-${item.dest}-${idx}`}
                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 py-2 transition hover:border-blue-300 hover:bg-blue-50/40"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setFromQuery(item.origin);
                                  setFromStopId(item.originStopId);
                                  setToQuery(item.dest);
                                  setToStopId(item.destStopId);
                                  setUsingLiveLocation(false);
                                  if (item.district) setSelectedDistrict(item.district);
                                  void runTripSearch({
                                    origin: item.origin,
                                    oId: item.originStopId,
                                    dest: item.dest,
                                    dId: item.destStopId,
                                    live: false,
                                  });
                                }}
                                className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-semibold text-slate-800 hover:text-blue-700 cursor-pointer"
                              >
                                <History className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="truncate">
                                  {originShort} → {destShort}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => removeRecentSearch(item)}
                                aria-label={
                                  uiLang === "ta"
                                    ? `${originShort} → ${destShort} தேடலை நீக்கு`
                                    : `Remove recent search ${originShort} to ${destShort}`
                                }
                                title={uiLang === "ta" ? "தேடலை நீக்கு" : "Remove search"}
                                className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {editingShortcut && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={shortcutQuery}
                          onChange={(e) => setShortcutQuery(e.target.value)}
                          placeholder={
                            editingShortcut === "home"
                              ? uiLang === "ta"
                                ? "வீட்டு நிறுத்தத்தைத் தேடுங்கள்..."
                                : "Type your Home bus stop..."
                              : uiLang === "ta"
                                ? "வேலை நிறுத்தத்தைத் தேடுங்கள்..."
                                : "Type your Work bus stop..."
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingShortcut(null)}
                          className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {shortcutSuggestions.length > 0 && (
                        <div className="max-h-36 overflow-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
                          {shortcutSuggestions.map((s) => (
                            <button
                              key={s.stopId}
                              type="button"
                              onClick={() => savePlaceShortcut(editingShortcut, s)}
                              className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs hover:bg-blue-50 cursor-pointer"
                            >
                              <span className="truncate font-semibold text-slate-900">
                                {displayPlace(s.name, uiLang)}
                              </span>
                              <span className="ml-2 shrink-0 text-[10px] text-slate-500">
                                {displayPlace(s.district, uiLang)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
            )}
          </section>

          {/* Saved Routes: TOP OF MAP on Mobile (order-2 before map order-3); compact chip row on Desktop */}
          {savedRoutes.length > 0 &&
            !searchResult &&
            !selectedRouteInfo &&
            !tripDetail &&
            !loadingTrip &&
            !hideMobileChromeForList && (
              <section className="order-2 lg:shrink-0 rounded-2xl border border-blue-200/80 bg-blue-50/40 p-2.5 sm:p-3 shadow-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-blue-950">
                    <Bookmark className="h-3.5 w-3.5 fill-blue-600 text-blue-600" />
                    <span>{t.savedRoutesTitle}</span>
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-extrabold text-blue-800">
                      {savedRoutes.length}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {savedRoutes.map((sr) => (
                    <div
                      key={`saved-${sr.routeId}`}
                      className="inline-flex items-center rounded-xl border border-blue-200 bg-white shadow-xs overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          void loadTripDetail(
                            sr.tripId,
                            sr.boardStopId,
                            undefined,
                            undefined,
                            usingLiveLocation ? { lat: userLat, lng: userLng } : null
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-blue-50 cursor-pointer"
                      >
                        <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                          {sr.routeCode}
                        </span>
                        <span className="max-w-[160px] truncate">
                          {displayPlace(sr.destination, uiLang)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSaveRoute(sr)}
                        aria-label={`Remove saved route ${sr.routeCode}`}
                        title="Remove saved route"
                        className="border-l border-blue-100 px-2 py-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

          <div
            className={
              isMobileViewport && hasActiveMobileTrip
                ? "contents"
                : "order-4 space-y-2.5"
            }
          >

          {/* Search Error */}
          {searchError && (
            <div className="rounded-2xl bg-red-50 p-3.5 text-xs font-medium text-red-800">
              {searchError}
            </div>
          )}

          {/* Ambiguous Location Disambiguation (Town/Village + District clearly shown) */}
          {searchResult?.status === "ambiguous_location" && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Select the exact village/town &amp; district</span>
              </div>
              {searchResult.originCandidates.length > 1 && (
                <div className="rounded-xl bg-white p-2.5 space-y-1 max-h-48 overflow-y-auto">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Starting Point
                  </div>
                  {searchResult.originCandidates.slice(0, 12).map((c) => (
                    <button
                      key={c.stopId}
                      type="button"
                      onClick={() => {
                        const label = formatStopWithDistrict(c);
                        setFromQuery(label);
                        setFromStopId(c.stopId);
                        void runTripSearch({
                          origin: label,
                          oId: c.stopId,
                          dest: toQuery,
                          dId: toStopId,
                        });
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-blue-50 cursor-pointer"
                    >
                      <span className="font-semibold text-slate-900">{c.name}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {c.district}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {searchResult.destinationCandidates.length > 1 && (
                <div className="rounded-xl bg-white p-2.5 space-y-1 max-h-48 overflow-y-auto">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Destination
                  </div>
                  {searchResult.destinationCandidates.slice(0, 12).map((c) => (
                    <button
                      key={c.stopId}
                      type="button"
                      onClick={() => {
                        const label = formatStopWithDistrict(c);
                        setToQuery(label);
                        setToStopId(c.stopId);
                        void runTripSearch({
                          origin: fromQuery,
                          oId: fromStopId,
                          dest: label,
                          dId: c.stopId,
                        });
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-blue-50 cursor-pointer"
                    >
                      <span className="font-semibold text-slate-900">{c.name}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {c.district}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Non-success search message */}
          {searchResult &&
            searchResult.status !== "success" &&
            searchResult.status !== "ambiguous_location" && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-600">
                {searchResult.message}
              </div>
            )}

          {/* SELECTED ROUTE BY BUS NO LIST — unified exact card UI matching Buses Near You */}
          {selectedRouteInfo && !tripDetail && !loadingTrip && !selectedTransfer && (() => {
            const upcomingRouteTrips = filteredRouteTrips.filter((x) => !x.isPast);
            const routePreviewBase =
              isMobileViewport && !mobileFullList
                ? (upcomingRouteTrips.length > 0 ? upcomingRouteTrips : filteredRouteTrips).slice(0, 4)
                : filteredRouteTrips.slice(0, 24);
            const hasMoreRouteTrips =
              isMobileViewport &&
              !mobileFullList &&
              filteredRouteTrips.length > routePreviewBase.length;
            return (
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-3">
              {hideMobileChromeForList && (
                <div className="space-y-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleClearDestination}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>{uiLang === "ta" ? "முகப்புக்குத் திரும்பு" : "Back to Home"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={exitMobileFullList}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {uiLang === "ta" ? "சுருக்கம்" : "Compact"}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-900 border border-blue-200/80">
                      <Bus className="h-3 w-3 text-blue-600" />
                      <span>
                        {uiLang === "ta"
                          ? `பேருந்து ${selectedRouteInfo.route.routeCode}`
                          : `Bus ${selectedRouteInfo.route.routeCode}`}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-semibold text-slate-700 border border-slate-200/80">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      <span>{selectedDateTimeLabel}</span>
                    </span>
                  </div>
                </div>
              )}
              <DesktopStickyListHeader
                scrolledPastSearch={desktopScrolledPastSearch}
                primaryLabel={`${uiLang === "ta" ? "பேருந்து" : "Bus"} ${selectedRouteInfo.route.routeCode}`}
                secondaryLabel={selectedDistrictLabel}
                dateTimeLabel={selectedDateTimeLabel}
                lang={uiLang}
                onScrollToEdit={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="flex items-center gap-1.5 whitespace-nowrap text-[13px] sm:text-sm font-bold text-slate-900">
                      <span className="truncate">
                        {uiLang === "ta"
                          ? `பேருந்து ${selectedRouteInfo.route.routeCode} நேரங்கள்`
                          : `Bus ${selectedRouteInfo.route.routeCode} Departures`}
                      </span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                        {filteredRouteTrips.length}
                      </span>
                    </h2>
                    <p className="text-[11px] text-slate-500 truncate">
                      {selectedRouteInfo.route.operator} ·{" "}
                      {translateServiceType(selectedRouteInfo.route.serviceType, uiLang)}
                    </p>
                  </div>
                  {!hideMobileChromeForList && (
                  <button
                    type="button"
                    onClick={handleClearDestination}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{uiLang === "ta" ? t.busesNearYou : "Buses Near You"}</span>
                  </button>
                  )}
                </div>
              </DesktopStickyListHeader>

              {routePreviewBase.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-600">
                  {uiLang === "ta"
                    ? `${travelDate} அன்று ${useCustomTime ? customTime : "இப்போது"}க்குப் பிறகு புறப்பாடுகள் இல்லை.`
                    : `No departures after ${useCustomTime ? customTime : "now"} on ${travelDate}.`}
                </div>
              ) : (() => {
                const firstUpcomingRouteIdx = routePreviewBase.findIndex((x) => !x.isPast);
                return (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 px-0.5 pt-0.5 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 min-w-0">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span className="truncate">
                        {displayPlace(
                          selectedRouteInfo.sampleStops[0]?.stop.name ??
                            selectedRouteInfo.route.name,
                          uiLang
                        )}
                      </span>
                    </span>
                    <span className="lg:hidden inline-flex shrink-0 items-center gap-1 text-slate-400 whitespace-nowrap">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>{t.scheduled}</span>
                    </span>
                  </div>
                  {routePreviewBase.map(({ trip: tripItem, isPast }, idx) => {
                    const isNextBus = idx === firstUpcomingRouteIdx;
                    const dir = parseRouteDirection(
                      selectedRouteInfo.route.name || tripItem.headsign,
                      tripItem.headsign,
                      uiLang
                    );
                    const todayStr = toLocalYmd(new Date(realNowMs));
                    const isFutureDate = travelDate > todayStr;
                    const depMs = parseServiceTimeMs(travelDate, tripItem.departureTime, 0);
                    const minsUntil =
                      !isPast && depMs != null && travelDate === todayStr
                        ? Math.round((depMs - realNowMs) / 60000)
                        : null;
                    const destName =
                      dir.destination ||
                      displayPlace(
                        selectedRouteInfo.sampleStops[
                          selectedRouteInfo.sampleStops.length - 1
                        ]?.stop.name ?? selectedRouteInfo.route.name,
                        uiLang
                      );
                    return (
                      <button
                        key={tripItem.tripId}
                        type="button"
                        onMouseEnter={() => setHoveredTripId(tripItem.tripId)}
                        onMouseLeave={() => setHoveredTripId(null)}
                        onFocus={() => setHoveredTripId(tripItem.tripId)}
                        onBlur={() => setHoveredTripId(null)}
                        onKeyDown={handleCardListKeyDown}
                        onClick={() =>
                          void loadTripDetail(
                            tripItem.tripId,
                            undefined,
                            undefined,
                            undefined,
                            usingLiveLocation ? { lat: userLat, lng: userLng } : null,
                            true
                          )
                        }
                        className={`nv-bus-card w-full rounded-2xl border p-3.5 text-left transition-all active:scale-[0.99] active:border-blue-500 active:bg-blue-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer ${
                          lastSelectedTripId === tripItem.tripId
                            ? "border-blue-500 bg-blue-50/30 ring-1 ring-blue-100"
                            : isPast
                              ? "border-slate-200 bg-slate-50/90 opacity-75 hover:opacity-100 hover:border-slate-300"
                              : "border-slate-200 bg-white hover:border-blue-400 hover:shadow-sm"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className={`mt-0.5 inline-flex min-w-[50px] shrink-0 items-center justify-center rounded-xl px-2 py-1.5 text-xs font-extrabold tracking-tight ${
                                isPast
                                  ? "bg-slate-400 text-white"
                                  : getOperatorBadgeClass(selectedRouteInfo.route.operator)
                              }`}
                            >
                              {selectedRouteInfo.route.routeCode}
                            </span>
                            <div className="min-w-0 flex-1">
                              {isNextBus && (
                                <span className="mb-0.5 inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-1.5 py-[1px] text-[10px] font-extrabold text-blue-700">
                                  {t.nextBus}
                                </span>
                              )}
                              <div
                                className={`line-clamp-2 text-[14px] font-bold leading-snug ${
                                  isPast ? "text-slate-600" : "text-slate-900"
                                }`}
                              >
                                {t.toDestPrefix(destName)}
                              </div>
                              <div className="mt-0.5 truncate text-[12px] text-slate-500">
                                {dir.origin
                                  ? `${t.viaPrefix(dir.origin)} · ${translateServiceType(selectedRouteInfo.route.serviceType, uiLang)}`
                                  : `${selectedRouteInfo.route.operator} · ${translateServiceType(selectedRouteInfo.route.serviceType, uiLang)}`}
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <div
                              className={`text-[15px] font-extrabold tabular-nums ${
                                isPast ? "text-slate-500" : "text-slate-900"
                              }`}
                            >
                              {isPast
                                ? t.departed
                                : isFutureDate
                                  ? t.scheduledBadge
                                  : minsUntil != null
                                    ? minsUntil <= 0
                                      ? t.dueNow
                                      : t.minCount(minsUntil)
                                    : formatTime12h(tripItem.departureTime)}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                              {formatTime12h(tripItem.departureTime)}
                            </div>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[12px]">
                          <span className="truncate font-medium text-slate-600">
                            {tripItem.arrivalTime
                              ? uiLang === "ta"
                                ? `சேரும் நேரம் ${formatTime12h(tripItem.arrivalTime)}`
                                : `Arrives ${formatTime12h(tripItem.arrivalTime)}`
                              : t.scheduled}
                          </span>
                          <span className="inline-flex shrink-0 items-center rounded-lg bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 whitespace-nowrap">
                            {isPast
                              ? t.departed
                              : uiLang === "ta"
                                ? `${selectedRouteInfo.sampleStops.length} நிறுத்தங்கள்`
                                : `${selectedRouteInfo.sampleStops.length} stops`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                  {hasMoreRouteTrips && (
                    <button
                      type="button"
                      onClick={enterMobileFullList}
                      className="lg:hidden flex w-full items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                    >
                      <span>
                        {uiLang === "ta"
                          ? `அனைத்து ${filteredRouteTrips.length} பேருந்துகளையும் பார்`
                          : `View all ${filteredRouteTrips.length} buses`}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                );
              })()}
            </section>
            );
          })()}

          {/* MATCHING BUSES LIST (FROM -> TO) — unified exact card UI matching Buses Near You */}
          {searchResult?.status === "success" && !tripDetail && !loadingTrip && !selectedTransfer && (() => {
            const busNoQ = hideMobileChromeForList ? nearbyBusFilter.trim().toLowerCase() : "";
            const routeFilteredItems = busNoQ
              ? filteredMatchesData.items.filter((x) =>
                  x.match.route.routeCode.toLowerCase().includes(busNoQ)
                )
              : filteredMatchesData.items;
            const upcomingSearchItems = routeFilteredItems.filter((x) => !x.isPast);
            const searchPreviewBase =
              isMobileViewport && !mobileFullList
                ? (upcomingSearchItems.length > 0 ? upcomingSearchItems : routeFilteredItems).slice(0, 4)
                : routeFilteredItems;
            const totalSearchAvailable =
              filteredMatchesData.items.length + filteredMatchesData.hiddenPastCount;
            const hasMoreSearchBuses =
              isMobileViewport &&
              !mobileFullList &&
              (filteredMatchesData.items.length > searchPreviewBase.length ||
                filteredMatchesData.hiddenPastCount > 0);
            return (
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-3">
              {hideMobileChromeForList && (
                <div className="space-y-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleClearDestination}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>{uiLang === "ta" ? "முகப்புக்குத் திரும்பு" : "Back to Home"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={exitMobileFullList}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {uiLang === "ta" ? "சுருக்கம்" : "Compact"}
                    </button>
                  </div>
                  <div className="relative flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-blue-500 focus-within:bg-white">
                    <Search className="mr-2 h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      type="text"
                      value={nearbyBusFilter}
                      onChange={(e) => setNearbyBusFilter(e.target.value)}
                      placeholder={
                        uiLang === "ta"
                          ? "பேருந்து எண் மட்டும் தேடு (எ.கா. 18, 64C)"
                          : "Search bus no. only (e.g. 18, 64C)"
                      }
                      aria-label={
                        uiLang === "ta" ? "பேருந்து எண் மட்டும் தேடு" : "Search bus number only"
                      }
                      className="w-full min-w-0 bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    {nearbyBusFilter && (
                      <button
                        type="button"
                        onClick={() => setNearbyBusFilter("")}
                        aria-label="Clear bus number filter"
                        className="ml-1 rounded-md p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 font-bold text-blue-900 border border-blue-200/80 max-w-full">
                      <MapPin className="h-3 w-3 shrink-0 text-blue-600" />
                      <span className="truncate max-w-[125px]">
                        {searchResult.originResolved
                          ? displayPlace(searchResult.originResolved.name, uiLang)
                          : selectedLocationLabel}
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-blue-500" />
                      <span className="truncate max-w-[125px]">
                        {searchResult.destinationResolved
                          ? displayPlace(searchResult.destinationResolved.name, uiLang)
                          : displayPlace(toQuery.trim(), uiLang)}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 border border-slate-200">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      <span>{selectedDateTimeLabel}</span>
                    </span>
                  </div>
                </div>
              )}
              <DesktopStickyListHeader
                scrolledPastSearch={desktopScrolledPastSearch}
                primaryLabel={
                  searchResult.originResolved
                    ? displayPlace(searchResult.originResolved.name, uiLang)
                    : selectedLocationLabel
                }
                secondaryLabel={
                  searchResult.destinationResolved
                    ? displayPlace(searchResult.destinationResolved.name, uiLang)
                    : displayPlace(toQuery.trim(), uiLang)
                }
                dateTimeLabel={selectedDateTimeLabel}
                lang={uiLang}
                onScrollToEdit={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="flex items-center gap-1.5 whitespace-nowrap text-[13px] sm:text-sm font-bold text-slate-900">
                      <span className="truncate">
                        {uiLang === "ta"
                          ? "கண்டறியப்பட்ட பேருந்துகள்"
                          : "Buses For Your Route"}
                      </span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                        {routeFilteredItems.length}
                      </span>
                    </h2>
                    <p className="text-[11px] text-slate-500 truncate">
                      {useCustomTime
                        ? t.fromTime(customTime)
                        : travelDate === toLocalYmd(new Date(realNowMs))
                          ? uiLang === "ta"
                            ? "அடுத்து வரும் பேருந்துகள்"
                            : "Upcoming departures"
                          : formatFriendlyDate(travelDate, toLocalYmd(new Date(realNowMs)), uiLang)}
                    </p>
                  </div>

                  {!hideMobileChromeForList && (
                  <button
                    type="button"
                    onClick={handleClearDestination}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{uiLang === "ta" ? t.busesNearYou : "Buses Near You"}</span>
                  </button>
                  )}
                </div>
              </DesktopStickyListHeader>

              {(!isMobileViewport || mobileFullList) && filteredMatchesData.hiddenPastCount > 0 && !useCustomTime && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowEarlierDeparted((v) => !v)}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    {showEarlierDeparted
                      ? uiLang === "ta"
                        ? "சென்றவற்றை மறை"
                        : "Hide departed"
                      : uiLang === "ta"
                        ? `சென்ற ${filteredMatchesData.hiddenPastCount} காட்டு`
                        : `Show ${filteredMatchesData.hiddenPastCount} departed`}
                  </button>
                </div>
              )}

              {searchPreviewBase.length === 0 ? (
                (searchResult.transferMatches?.length ?? 0) === 0 && (
                  <div className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-600 space-y-2">
                    <p>
                      {busNoQ ? (
                        uiLang === "ta" ? (
                          `பேருந்து எண் "${nearbyBusFilter.trim()}" எதுவும் கிடைக்கவில்லை.`
                        ) : (
                          `No bus matching "${nearbyBusFilter.trim()}".`
                        )
                      ) : uiLang === "ta" ? (
                        `${travelDate} அன்று ${useCustomTime ? customTime : "இப்போது"}க்குப் பிறகு நேரடிப் பேருந்துகள் இல்லை.`
                      ) : (
                        <>
                          No direct buses scheduled after{" "}
                          <span className="font-semibold">
                            {useCustomTime ? customTime : "current time"}
                          </span>{" "}
                          on {travelDate}.
                        </>
                      )}
                    </p>
                    {!busNoQ && filteredMatchesData.hiddenPastCount > 0 && !useCustomTime && (
                      <button
                        type="button"
                        onClick={() => setShowEarlierDeparted(true)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        {uiLang === "ta"
                          ? `இன்று சென்ற ${filteredMatchesData.hiddenPastCount} பேருந்துகளைக் காட்டு`
                          : `Show ${filteredMatchesData.hiddenPastCount} departed buses today`}
                      </button>
                    )}
                  </div>
                )
              ) : (() => {
                const firstUpcomingSearchIdx = searchPreviewBase.findIndex((x) => !x.isPast);
                return (
                <div className="space-y-2.5">
                  {searchPreviewBase.map(({ match: m, isPast }, idx) => {
                    const isNextBus = idx === firstUpcomingSearchIdx;
                    const dep =
                      m.originStop.scheduledDeparture ??
                      m.originStop.scheduledArrival ??
                      "—";
                    const arr =
                      m.destinationStop.scheduledArrival ??
                      m.destinationStop.scheduledDeparture ??
                      "—";
                    const depMs =
                      dep !== "—"
                        ? parseServiceTimeMs(m.serviceDate, dep, m.originStop.dayOffset)
                        : null;
                    const isToday = m.serviceDate === toLocalYmd(new Date(realNowMs));
                    const isFutureDate = m.serviceDate > toLocalYmd(new Date(realNowMs));
                    const minsUntil =
                      !isPast && depMs != null && isToday
                        ? Math.round((depMs - realNowMs) / 60000)
                        : null;
                    const dir = parseRouteDirection(
                      m.route.name || m.trip.headsign,
                      m.trip.headsign,
                      uiLang
                    );

                    const liveWalkStop = usingLiveLocation
                      ? nearbyData?.nearbyStops.find(
                          (ns) => ns.stop.stopId === m.originStop.stopId
                        )
                      : undefined;
                    const walkMins =
                      liveWalkStop?.walkMinutes ??
                      (usingLiveLocation &&
                      m.originStop.stop.lat != null &&
                      m.originStop.stop.lng != null
                        ? Math.max(
                            1,
                            Math.round(
                              (calcApproxKm(
                                userLat,
                                userLng,
                                m.originStop.stop.lat,
                                m.originStop.stop.lng
                              ) *
                                1000) /
                                75
                            )
                          )
                        : null);
                    const catchability = isPast
                      ? "past"
                      : walkMins != null && minsUntil != null
                        ? minsUntil - walkMins >= 2
                          ? "leave_now"
                          : minsUntil - walkMins >= -1
                            ? "hurry"
                            : "missed"
                        : null;
                    const cardDimmed = isPast || catchability === "missed";
                    const leaveInMins =
                      walkMins != null && minsUntil != null
                        ? Math.max(0, minsUntil - walkMins)
                        : null;
                    const prevItem = idx > 0 ? searchPreviewBase[idx - 1].match : null;
                    const showTopBar =
                      idx === 0 ||
                      prevItem?.originStop.stop.name.trim().toLowerCase() !==
                        m.originStop.stop.name.trim().toLowerCase();
                    const destLabel =
                      dir.destination || displayPlace(m.destinationStop.stop.name, uiLang);

                    return (
                      <div key={m.trip.tripId} className="space-y-2">
                        {showTopBar && (
                          <div className="flex items-center justify-between gap-2 px-0.5 pt-0.5 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 min-w-0">
                              {walkMins != null ? (
                                <>
                                  <Footprints className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                                  <span className="truncate">
                                    {`${displayPlace(m.originStop.stop.name, uiLang)} · ${walkMins} ${t.walkUnit}`}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                                  <span className="truncate">
                                    {displayPlace(m.originStop.stop.name, uiLang)} →{" "}
                                    {displayPlace(m.destinationStop.stop.name, uiLang)}
                                  </span>
                                </>
                              )}
                            </span>
                            <span className="lg:hidden inline-flex shrink-0 items-center gap-1 text-slate-400 whitespace-nowrap">
                              <Clock className="h-3 w-3 shrink-0" />
                              <span>
                                {!isFutureDate && m.reliability.state === "Estimated"
                                  ? t.estimated
                                  : t.scheduled}
                              </span>
                            </span>
                          </div>
                        )}
                      <button
                        type="button"
                        onMouseEnter={() => {
                          setHoveredTripId(m.trip.tripId);
                          setHoveredStopId(m.originStop.stopId);
                        }}
                        onMouseLeave={() => {
                          setHoveredTripId(null);
                          setHoveredStopId(null);
                        }}
                        onFocus={() => {
                          setHoveredTripId(m.trip.tripId);
                          setHoveredStopId(m.originStop.stopId);
                        }}
                        onBlur={() => {
                          setHoveredTripId(null);
                          setHoveredStopId(null);
                        }}
                        onKeyDown={handleCardListKeyDown}
                        onClick={() => {
                          setSelectedTransfer(null);
                          void loadTripDetail(
                            m.trip.tripId,
                            m.originStop.stopId,
                            m.destinationStop.stopId,
                            m.serviceDate,
                            usingLiveLocation ? { lat: userLat, lng: userLng } : null,
                            true
                          );
                        }}
                        className={`nv-bus-card w-full rounded-2xl border p-3.5 text-left transition-all active:scale-[0.99] active:border-blue-500 active:bg-blue-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer ${
                          lastSelectedTripId === m.trip.tripId
                            ? "border-blue-500 bg-blue-50/30 ring-1 ring-blue-100"
                            : cardDimmed
                              ? "border-slate-200 bg-slate-50/90 opacity-75 hover:opacity-100 hover:border-slate-300"
                              : "border-slate-200 bg-white hover:border-blue-400 hover:shadow-sm"
                        }`}
                      >
                        {/* Row 1: Route Pill + Destination + Countdown & Clock Time */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className={`mt-0.5 inline-flex min-w-[50px] shrink-0 items-center justify-center rounded-xl px-2 py-1.5 text-xs font-extrabold tracking-tight ${
                                cardDimmed
                                  ? "bg-slate-400 text-white"
                                  : getOperatorBadgeClass(m.route.operator)
                              }`}
                            >
                              {m.route.routeCode}
                            </span>
                            <div className="min-w-0 flex-1">
                              {isNextBus && (
                                <span className="mb-0.5 inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-1.5 py-[1px] text-[10px] font-extrabold text-blue-700">
                                  {t.nextBus}
                                </span>
                              )}
                              <div
                                className={`line-clamp-2 text-[14px] font-bold leading-snug ${
                                  cardDimmed ? "text-slate-600" : "text-slate-900"
                                }`}
                              >
                                {t.toDestPrefix(destLabel)}
                              </div>
                              <div className="mt-0.5 truncate text-[12px] text-slate-500">
                                {dir.origin
                                  ? `${t.viaPrefix(dir.origin)} · ${translateServiceType(m.route.serviceType, uiLang)}`
                                  : `${m.route.operator} · ${translateServiceType(m.route.serviceType, uiLang)}`}
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <div
                              className={`text-[15px] font-extrabold tabular-nums ${
                                cardDimmed ? "text-slate-500" : "text-slate-900"
                              }`}
                            >
                              {isPast
                                ? t.departed
                                : isFutureDate
                                  ? t.scheduledBadge
                                  : minsUntil != null
                                    ? minsUntil <= 0
                                      ? t.dueNow
                                      : t.minCount(minsUntil)
                                    : dep !== "—"
                                      ? formatTime12h(dep)
                                      : "—"}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                              {dep !== "—" ? formatTime12h(dep) : arr !== "—" ? formatTime12h(arr) : "—"}
                            </div>
                          </div>
                        </div>

                        {/* Row 2: Leave by <time> (Left) & Leave in X min / Status Pill (Right) */}
                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[12px]">
                          <div className="min-w-0 flex-1 truncate font-medium text-slate-600">
                            {walkMins != null && dep !== "—" && !isPast && catchability !== "missed"
                              ? t.leaveBy(subtractMinutesTime12h(dep, walkMins))
                              : arr !== "—"
                                ? uiLang === "ta"
                                  ? `சேரும் நேரம் ${formatTime12h(arr)}`
                                  : `Arrives ${formatTime12h(arr)}`
                                : `${m.stopCountBetween} ${t.stopsShort}`}
                          </div>

                          <div className="shrink-0">
                            {catchability === "leave_now" && (
                              <span
                                className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                                  leaveInMins != null && leaveInMins <= 2
                                    ? "bg-amber-100 text-amber-800 border border-amber-200/80"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {leaveInMins != null && leaveInMins >= 1
                                  ? t.leaveIn(leaveInMins)
                                  : t.leaveNow}
                              </span>
                            )}
                            {catchability === "hurry" && (
                              <span className="inline-flex items-center rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 whitespace-nowrap">
                                {t.hurry}
                              </span>
                            )}
                            {catchability === "missed" && (
                              <span className="inline-flex items-center rounded-lg bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                                {t.likelyMissed}
                              </span>
                            )}
                            {catchability === "past" && (
                              <span className="inline-flex items-center rounded-lg bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                                {t.departed}
                              </span>
                            )}
                            {catchability === null && !isPast && (
                              <span className="inline-flex items-center rounded-lg bg-emerald-50 border border-emerald-200/70 px-2.5 py-1 text-[11px] font-bold text-emerald-800 whitespace-nowrap">
                                {uiLang === "ta"
                                  ? `${m.stopCountBetween} நிறுத்தங்கள்`
                                  : `${m.stopCountBetween} ${m.stopCountBetween === 1 ? "stop" : "stops"}`}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                      </div>
                    );
                  })}
                  {hasMoreSearchBuses && (
                    <button
                      type="button"
                      onClick={enterMobileFullList}
                      className="lg:hidden flex w-full items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                    >
                      <span>
                        {uiLang === "ta"
                          ? `அனைத்து ${totalSearchAvailable} பேருந்துகளையும் பார்`
                          : `View all ${totalSearchAvailable} buses`}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                );
              })()}

              {/* 2-LEG CONNECTING TRANSFER BUSES */}
              {searchResult.transferMatches && searchResult.transferMatches.length > 0 && (
                <div className="mt-2 space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                      <Repeat className="h-3.5 w-3.5 text-indigo-600" />
                      {uiLang === "ta"
                        ? `இணைப்புப் பேருந்துகள் · 1 மாற்றம் (${searchResult.transferMatches.length})`
                        : `Connecting Buses · 1 Transfer (${searchResult.transferMatches.length})`}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                      {uiLang === "ta" ? "இணைக்கப்பட்ட வழி" : "Auto-linked Routes"}
                    </span>
                  </div>
                  <div className="space-y-2 lg:max-h-64 lg:overflow-y-auto lg:pr-0.5">
                    {searchResult.transferMatches.map((xfer) => {
                      const leg1Dep =
                        xfer.leg1.originStop.scheduledDeparture ??
                        xfer.leg1.originStop.scheduledArrival ??
                        "—";
                      const leg2Arr =
                        xfer.leg2.destinationStop.scheduledArrival ??
                        xfer.leg2.destinationStop.scheduledDeparture ??
                        "—";
                      return (
                        <button
                          key={xfer.transferId}
                          type="button"
                          onClick={() => {
                            setTripDetail(null);
                            setSelectedTransfer(xfer);
                            pushNavLayer("trip");
                          }}
                          className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-left transition-all hover:border-indigo-400 hover:shadow-sm cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="rounded-lg bg-blue-600 px-2 py-0.5 text-xs font-extrabold text-white">
                                {xfer.leg1.route.routeCode}
                              </span>
                              <ArrowRight className="h-3 w-3 text-slate-400" />
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                {xfer.transferStop.name} ({xfer.layoverMinutes}m wait)
                              </span>
                              <ArrowRight className="h-3 w-3 text-slate-400" />
                              <span className="rounded-lg bg-violet-600 px-2 py-0.5 text-xs font-extrabold text-white">
                                {xfer.leg2.route.routeCode}
                              </span>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                            <span className="font-mono font-bold text-slate-900">{leg1Dep}</span>
                            <span>
                              ~{Math.floor(xfer.totalDurationMinutes / 60) > 0 ? `${Math.floor(xfer.totalDurationMinutes / 60)}h ` : ""}
                              {xfer.totalDurationMinutes % 60}m total
                            </span>
                            <span className="font-mono font-bold text-slate-900">{leg2Arr}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
            );
          })()}

          {/* GOOGLE TRANSIT FALLBACK OPTIONS (shown only if neither direct nor transfer bus matched) */}
          {googleTransitRoutes.length > 0 &&
            (!searchResult ||
              searchResult.status !== "success" ||
              (searchResult.matches.length === 0 &&
                (searchResult.transferMatches?.length ?? 0) === 0)) && (
            <section className="rounded-2xl border border-blue-200 bg-white p-3.5 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900">
                  Google Transit Live Schedules ({googleTransitRoutes.length})
                </span>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                  Google Maps
                </span>
              </div>
              {googleTransitRoutes.some((r) => r.hasWalkingStep) && (
                <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[10px] text-amber-900">
                  Note: Walking segments are in beta and may occasionally miss sidewalks or pedestrian paths.
                </p>
              )}
              <div className="space-y-2">
                {googleTransitRoutes.map((gr) => (
                  <div
                    key={gr.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5"
                  >
                    {gr.steps.map((st, sidx) => (
                      <div key={sidx} className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          {st.travelMode === "TRANSIT" ? (
                            <span className="rounded-md bg-blue-700 px-2 py-0.5 text-[11px] font-extrabold text-white">
                              {st.lineShortName || st.lineName || "BUS"}
                            </span>
                          ) : (
                            <Footprints className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                          )}
                          <span className="truncate font-semibold text-slate-800">
                            {st.travelMode === "TRANSIT"
                              ? `${st.departureStop ?? ""} → ${st.arrivalStop ?? ""}`
                              : st.instruction || "Walk"}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-slate-600">
                          {st.departureTime
                            ? new Date(st.departureTime).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : st.distanceMeters
                              ? `${st.distanceMeters}m`
                              : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* SELECTED TRIP GUIDE & TIMELINE (on mobile: full-bleed map + Low ~40% / Expanded ~74% Bottom Sheet) */}
          {(hasActiveMobileTrip || tripError) && (
            <div
              className={
                isMobileViewport && hasActiveMobileTrip
                  ? `absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-3xl border-t border-slate-200/90 bg-slate-50 shadow-[0_-10px_32px_rgba(15,23,42,0.18)] transition-[height] duration-300 ease-out ${
                      mobileSheetExpanded ? "h-[74%]" : "h-[40%]"
                    }`
                  : "space-y-3"
              }
            >
              {isMobileViewport && hasActiveMobileTrip && (
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={
                    mobileSheetExpanded
                      ? "Collapse route details"
                      : "Expand route details"
                  }
                  onClick={() => setMobileSheetExpanded((v) => !v)}
                  onTouchStart={(e) => {
                    sheetTouchStartYRef.current = e.touches[0]?.clientY ?? null;
                  }}
                  onTouchEnd={(e) => {
                    const startY = sheetTouchStartYRef.current;
                    sheetTouchStartYRef.current = null;
                    if (startY == null) return;
                    const endY = e.changedTouches[0]?.clientY;
                    if (endY == null) return;
                    const dy = endY - startY;
                    if (dy < -25) setMobileSheetExpanded(true);
                    else if (dy > 25) setMobileSheetExpanded(false);
                  }}
                  className="flex shrink-0 flex-col items-center gap-1 rounded-t-3xl bg-white/95 pt-2 pb-1.5 px-4 border-b border-slate-200/70 cursor-pointer select-none touch-none"
                >
                  <span className="h-1.5 w-11 rounded-full bg-slate-300" />
                  {showSwipeHintText && (
                    <span className="text-[10px] font-bold tracking-wide text-slate-400">
                      {mobileSheetExpanded
                        ? uiLang === "ta"
                          ? "↓ வரைபடத்தைக் காண கீழே இழுக்கவும்"
                          : "↓ Swipe down for map"
                        : uiLang === "ta"
                          ? "↑ நிறுத்தங்கள் & விவரங்களுக்கு மேலே இழுக்கவும்"
                          : "↑ Swipe up for stops & actions"}
                    </span>
                  )}
                </div>
              )}

              <div
                ref={sheetScrollRef}
                onTouchStart={(e) => {
                  if (!isMobileViewport || !hasActiveMobileTrip) return;
                  sheetTouchStartYRef.current = e.touches[0]?.clientY ?? null;
                }}
                onTouchEnd={(e) => {
                  if (!isMobileViewport || !hasActiveMobileTrip) return;
                  const startY = sheetTouchStartYRef.current;
                  sheetTouchStartYRef.current = null;
                  if (startY == null) return;
                  const endY = e.changedTouches[0]?.clientY;
                  if (endY == null) return;
                  const dy = endY - startY;
                  const atTop = (sheetScrollRef.current?.scrollTop ?? 0) <= 4;
                  if (!mobileSheetExpanded && dy < -35) {
                    setMobileSheetExpanded(true);
                  } else if (mobileSheetExpanded && atTop && dy > 45) {
                    setMobileSheetExpanded(false);
                  }
                }}
                className={
                  isMobileViewport && hasActiveMobileTrip
                    ? "flex-1 overflow-y-auto overscroll-contain no-scrollbar px-3 pb-4 pt-2 space-y-2.5"
                    : "space-y-3"
                }
              >
                {loadingTrip && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                    <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-600" />
                    {t.loadingTrip}
                  </div>
                )}

                {tripError && (
                  <div className="rounded-2xl bg-red-50 p-3.5 text-xs text-red-800">
                    {tripError}
                  </div>
                )}

                {!loadingTrip && selectedTransfer && !tripDetail && (
                  <VisualTransferSheet
                    transfer={selectedTransfer}
                    onBack={handleBackFromTrip}
                  />
                )}

                {!loadingTrip && tripDetail && (() => {
                  const isNearbyLiveContext =
                    usingLiveLocation || (!searchResult && !selectedRouteInfo);
                  const matchedStop = isNearbyLiveContext
                    ? nearbyData?.nearbyStops.find(
                        (ns) =>
                          ns.stop.stopId ===
                          (boardingStopId ?? tripDetail.boardingArrival?.stop.stopId)
                      )
                    : undefined;
                  const isSaved = savedRoutes.some((sr) => sr.routeId === tripDetail.route.routeId);
                  return (
                    <VisualTripSheet
                      detail={tripDetail}
                      boardingStopId={boardingStopId}
                      destinationStopId={destinationStopId}
                      walkMinutes={matchedStop?.walkMinutes ?? null}
                      walkMeters={matchedStop?.distanceMeters ?? null}
                      plannedOrigin={!usingLiveLocation ? searchResult?.originResolved ?? null : null}
                      realNowMs={realNowMs}
                      lang={uiLang}
                      isSaved={isSaved}
                      onToggleSave={(item) => toggleSaveRoute(item)}
                      onBack={handleBackFromTrip}
                      backLabel={
                        searchResult || selectedRouteInfo
                          ? uiLang === "ta"
                            ? "தேடல் முடிவுகள்"
                            : "Search Results"
                          : mobileFullList
                            ? uiLang === "ta"
                              ? "பேருந்து பட்டியல்"
                              : "All Buses"
                            : t.busesNearYou
                      }
                      onSelectBoardingStop={(stopId) =>
                        void loadTripDetail(
                          tripDetail.trip.tripId,
                          stopId,
                          destinationStopId,
                          tripDetail.serviceDate,
                          isNearbyLiveContext ? { lat: userLat, lng: userLng } : null,
                          false
                        )
                      }
                      isMobileSheet={isMobileViewport}
                      isMobileExpanded={mobileSheetExpanded}
                      onExpandMobileSheet={() => setMobileSheetExpanded(true)}
                      onReportIssue={(detailToReport) => {
                        const firstStop = detailToReport.stops[0]?.stop.name ?? "";
                        const lastStop =
                          detailToReport.stops[detailToReport.stops.length - 1]?.stop
                            .name ?? "";
                        openReportModal({
                          category: "bus_not_coming",
                          busNumber: detailToReport.route.routeCode,
                          originName: displayPlace(firstStop, uiLang),
                          destinationName: displayPlace(lastStop, uiLang),
                          routeId: detailToReport.route.routeId,
                          tripId: detailToReport.trip.tripId,
                        });
                      }}
                    />
                  );
                })()}
              </div>
            </div>
          )}

          {/* DEFAULT NEARBY BUSES LIST (when To is empty and no trip detail is open) */}
          {!searchResult && !selectedRouteInfo && !tripDetail && !loadingTrip && (() => {
            const upcomingNearby = nearbyBusesModel.filter((x) => !x.isPastBus);
            const nearbyDisplayList =
              isMobileViewport && !mobileFullList
                ? (upcomingNearby.length > 0 ? upcomingNearby : nearbyBusesModel).slice(0, 4)
                : nearbyBusesModel;
            const hasMoreNearbyBuses =
              isMobileViewport &&
              !mobileFullList &&
              (nearbyBusesModel.length > nearbyDisplayList.length ||
                upcomingNearby.length > nearbyDisplayList.length);
            return (
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-3">
              {hideMobileChromeForList && (
                <div className="space-y-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={exitMobileFullList}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>{uiLang === "ta" ? "முகப்புக்குத் திரும்பு" : "Back to Home"}</span>
                    </button>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {nearbyBusesModel.length} {uiLang === "ta" ? "பேருந்துகள்" : "buses"}
                    </span>
                  </div>
                  <div className="relative flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-blue-500 focus-within:bg-white">
                    <Search className="mr-2 h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      type="text"
                      value={nearbyBusFilter}
                      onChange={(e) => setNearbyBusFilter(e.target.value)}
                      placeholder={
                        uiLang === "ta"
                          ? "பேருந்து எண் மட்டும் தேடு (எ.கா. 18, 64C)"
                          : "Search bus no. only (e.g. 18, 64C)"
                      }
                      aria-label={
                        uiLang === "ta" ? "பேருந்து எண் மட்டும் தேடு" : "Search bus number only"
                      }
                      className="w-full min-w-0 bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    {nearbyBusFilter && (
                      <button
                        type="button"
                        onClick={() => setNearbyBusFilter("")}
                        aria-label="Clear bus number filter"
                        className="ml-1 rounded-md p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 font-bold text-slate-800 border border-slate-200">
                      {usingLiveLocation ? (
                        <LocateFixed className="h-3 w-3 text-blue-600" />
                      ) : (
                        <MapPin className="h-3 w-3 text-emerald-600" />
                      )}
                      <span className="max-w-[160px] truncate">{selectedLocationLabel}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 border border-slate-200">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      <span>{selectedDateTimeLabel}</span>
                    </span>
                    {selectedStopFilterName && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 font-bold text-blue-800 border border-blue-200">
                        <span>{displayPlace(selectedStopFilterName, uiLang)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStopFilter(null);
                            void fetchNearby(userLat, userLng, null, false);
                          }}
                          aria-label={
                            uiLang === "ta" ? "நிறுத்த வடிகட்டியை நீக்கு" : "Clear stop filter"
                          }
                          className="ml-0.5 rounded-full text-blue-600 hover:text-blue-900 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              )}
              <DesktopStickyListHeader
                scrolledPastSearch={desktopScrolledPastSearch}
                primaryLabel={
                  selectedStopFilterName
                    ? `${selectedDistrictLabel} · ${displayPlace(selectedStopFilterName, uiLang)}`
                    : `${selectedLocationLabel} · ${t.withinKm(nearbyData?.radiusKm ?? radiusKm)}`
                }
                dateTimeLabel={selectedDateTimeLabel}
                lang={uiLang}
                onScrollToEdit={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="flex items-center gap-1.5 whitespace-nowrap text-[13px] sm:text-sm font-bold text-slate-900">
                      <span className="truncate lg:hidden">
                        {upcomingNearby.length === 0 && nearbyBusesModel.length > 0
                          ? uiLang === "ta"
                            ? `வரவிருக்கும் பேருந்துகள் இல்லை · ${nearbyBusesModel.length} சென்றவை`
                            : `No upcoming buses · ${nearbyBusesModel.length} departed`
                          : uiLang === "ta"
                            ? `${isMobileViewport && !mobileFullList ? upcomingNearby.length : nearbyBusesModel.length} அருகிலுள்ள பேருந்துகள்`
                            : `${isMobileViewport && !mobileFullList ? upcomingNearby.length : nearbyBusesModel.length} buses near you`}
                      </span>
                      <span className="hidden truncate lg:inline">{t.busesNearYou}</span>
                      <span className="hidden lg:inline-flex shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                        {upcomingNearby.length > 0 ? upcomingNearby.length : nearbyBusesModel.length}
                      </span>
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {t.withinKm(nearbyData?.radiusKm ?? radiusKm)} ·{" "}
                      {useCustomTime
                        ? t.fromTime(customTime)
                        : travelDate !== toLocalYmd(new Date(realNowMs))
                          ? formatFriendlyDate(travelDate, toLocalYmd(new Date(realNowMs)), uiLang)
                          : t.next3Hrs}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-0.5">
                    <button
                      type="button"
                      onClick={() => setNearbySort("soonest")}
                      className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                        nearbySort === "soonest"
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {t.soonest}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNearbySort("walk")}
                      className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                        nearbySort === "walk"
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {t.nearestWalk}
                    </button>
                  </div>
                </div>
              </DesktopStickyListHeader>

              {showBusListHint && !hideMobileChromeForList && nearbyDisplayList.length > 0 && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <MousePointerClick className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span>
                      {uiLang === "ta"
                        ? "நிறுத்தங்கள் & வழித்தடத்தைப் பார்க்க பேருந்தைத் தட்டவும்."
                        : "Tap a bus to see its stops and route."}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={dismissBusListHint}
                    aria-label={uiLang === "ta" ? "குறிப்பை மூடு" : "Dismiss hint"}
                    title={uiLang === "ta" ? "மூடு" : "Dismiss"}
                    className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {(isOffline || (nearbyError && nearbyData)) && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                  <span>
                    {uiLang === "ta"
                      ? "இணைய இணைப்பு மெதுவாக/துண்டிக்கப்பட்டுள்ளது — முந்தைய பட்டியல் காட்டப்படுகிறது"
                      : "Offline or slow connection — showing last loaded buses"}
                  </span>
                  <button
                    type="button"
                    onClick={() => void fetchNearby(userLat, userLng, selectedStopFilter, false)}
                    className="shrink-0 font-bold text-amber-800 underline cursor-pointer"
                  >
                    {uiLang === "ta" ? "மீண்டும்" : "Retry"}
                  </button>
                </div>
              )}

              {/* Stop Chips shown only in Full-List mode on Mobile or expanded filter view (keeps Home ultra-clean) */}
              {hideMobileChromeForList && uniqueNearbyStops.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStopFilter(null);
                      void fetchNearby(userLat, userLng, null, false);
                    }}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      !selectedStopFilter
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {t.allStops}
                  </button>
                  {uniqueNearbyStops.map((s) => (
                    <button
                      key={s.stop.stopId}
                      type="button"
                      onClick={() => {
                        setSelectedStopFilter(s.stop.stopId);
                        void fetchNearby(userLat, userLng, s.stop.stopId, false);
                      }}
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        selectedStopFilter === s.stop.stopId
                          ? "border-blue-600 bg-blue-50 text-blue-900"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span>{displayPlace(s.stop.name, uiLang)}</span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {s.walkMinutes}
                        {uiLang === "ta" ? "நி." : "m"}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {loadingNearby && !nearbyData && (
                <div className="space-y-2.5 py-1" aria-label={t.findingNearby}>
                  {[0, 1, 2].map((sk) => (
                    <div
                      key={sk}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5 animate-pulse"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 flex-1">
                          <div className="h-7 w-12 rounded-xl bg-slate-200" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-3.5 w-36 rounded bg-slate-200" />
                            <div className="h-3 w-24 rounded bg-slate-100" />
                          </div>
                        </div>
                        <div className="space-y-1 text-right">
                          <div className="h-4 w-12 rounded bg-slate-200 ml-auto" />
                          <div className="h-3 w-10 rounded bg-slate-100 ml-auto" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                        <div className="h-3 w-24 rounded bg-slate-100" />
                        <div className="h-5 w-20 rounded-lg bg-slate-100" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {nearbyError && !nearbyData && (
                <div className="rounded-xl bg-red-50 p-3 text-xs text-red-800">
                  {nearbyError}
                </div>
              )}

              {!loadingNearby && nearbyData && nearbyBusesModel.length === 0 && (
                <div className="rounded-xl bg-slate-50 p-5 text-center text-xs text-slate-600 space-y-2">
                  <p>{t.noNearbyBuses}</p>
                  {radiusKm < 10 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRadiusKm(10);
                        void fetchNearby(userLat, userLng, selectedStopFilter, false, 10);
                      }}
                      className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                    >
                      {uiLang === "ta" ? "10 கி.மீ. வரை தேடு" : "Try 10 km"}
                    </button>
                  )}
                </div>
              )}

              {!loadingNearby &&
                nearbyData &&
                upcomingNearby.length === 0 &&
                nearbyBusesModel.length > 0 &&
                radiusKm < 10 && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                    <span>
                      {uiLang === "ta"
                        ? "அருகிலுள்ள எல்லா பேருந்துகளும் சென்றுவிட்டன."
                        : "All nearby buses within this area have departed."}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRadiusKm(10);
                        void fetchNearby(userLat, userLng, selectedStopFilter, false, 10);
                      }}
                      className="shrink-0 font-bold text-blue-700 underline cursor-pointer"
                    >
                      {uiLang === "ta" ? "10 கி.மீ. பார்" : "Try 10 km"}
                    </button>
                  </div>
                )}

              {/* Natural single-column scroll (no nested double-scroll trap on Desktop or Mobile) */}
              <div className="space-y-2.5">
                {(() => {
                  const firstUpcomingNearbyIdx = (() => {
                    const catchableIdx = nearbyDisplayList.findIndex(
                      (x) => !x.isPastBus && x.catchability !== "missed"
                    );
                    if (catchableIdx >= 0) return catchableIdx;
                    return nearbyDisplayList.findIndex((x) => !x.isPastBus);
                  })();
                  return nearbyDisplayList.map(
                  (
                    {
                      bus,
                      isPastBus,
                      isFutureDate,
                      liveMins,
                      catchability,
                      nextDeparture,
                    },
                    idx
                  ) => {
                    const isNextBus = idx === firstUpcomingNearbyIdx;
                    const dir = parseRouteDirection(
                      bus.routeName || bus.headsign,
                      bus.headsign,
                      uiLang
                    );
                    const isMissed = catchability === "missed";
                    const cardDimmed = isPastBus || isMissed;
                    const leaveInMins = Math.max(0, liveMins - bus.walkMinutes);
                    const prevBus = idx > 0 ? nearbyDisplayList[idx - 1].bus : null;
                    const showWalkHeader =
                      idx === 0 ||
                      prevBus?.nearestStop.name.trim().toLowerCase() !==
                        bus.nearestStop.name.trim().toLowerCase() ||
                      prevBus?.walkMinutes !== bus.walkMinutes;

                    return (
                      <div key={`${bus.tripId}-${bus.nearestStop.stopId}`} className="space-y-2">
                        {showWalkHeader && (
                          <div className="flex items-center justify-between gap-2 px-0.5 pt-0.5 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 min-w-0">
                              <Footprints className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                              <span className="truncate">
                                {`${displayPlace(bus.nearestStop.name, uiLang)} · ${bus.walkMinutes} ${t.walkUnit}`}
                              </span>
                            </span>
                            <span className="lg:hidden inline-flex shrink-0 items-center gap-1 text-slate-400 whitespace-nowrap">
                              <Clock className="h-3 w-3 shrink-0" />
                              <span>
                                {!isFutureDate && bus.state === "Estimated"
                                  ? t.estimated
                                  : t.scheduled}
                              </span>
                            </span>
                          </div>
                        )}
                      <button
                        type="button"
                        onMouseEnter={() => {
                          setHoveredTripId(bus.tripId);
                          setHoveredStopId(bus.nearestStop.stopId);
                        }}
                        onMouseLeave={() => {
                          setHoveredTripId(null);
                          setHoveredStopId(null);
                        }}
                        onFocus={() => {
                          setHoveredTripId(bus.tripId);
                          setHoveredStopId(bus.nearestStop.stopId);
                        }}
                        onBlur={() => {
                          setHoveredTripId(null);
                          setHoveredStopId(null);
                        }}
                        onKeyDown={handleCardListKeyDown}
                        onClick={() =>
                          void loadTripDetail(bus.tripId, bus.nearestStop.stopId)
                        }
                        className={`nv-bus-card w-full rounded-2xl border p-3.5 text-left transition-all active:scale-[0.99] active:border-blue-500 active:bg-blue-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer ${
                          lastSelectedTripId === bus.tripId
                            ? "border-blue-500 bg-blue-50/30 ring-1 ring-blue-100"
                            : cardDimmed
                              ? "border-slate-200 bg-slate-50/90 opacity-75 hover:opacity-100 hover:border-slate-300"
                              : "border-slate-200 bg-white hover:border-blue-400 hover:shadow-sm"
                        }`}
                      >
                        {/* Row 1: Route Pill + To Dest + Countdown & 12h Time */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className={`mt-0.5 inline-flex min-w-[50px] shrink-0 items-center justify-center rounded-xl px-2 py-1.5 text-xs font-extrabold tracking-tight ${
                                cardDimmed
                                  ? "bg-slate-400 text-white"
                                  : getOperatorBadgeClass(bus.operator)
                              }`}
                            >
                              {bus.routeCode}
                            </span>
                            <div className="min-w-0 flex-1">
                              {isNextBus && (
                                <span className="mb-0.5 inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-1.5 py-[1px] text-[10px] font-extrabold text-blue-700">
                                  {t.nextBus}
                                </span>
                              )}
                              <div
                                className={`line-clamp-2 text-[14px] font-bold leading-snug ${
                                  cardDimmed ? "text-slate-600" : "text-slate-900"
                                }`}
                              >
                                {t.toDestPrefix(dir.destination)}
                              </div>
                              <div className="mt-0.5 truncate text-[12px] text-slate-500">
                                {dir.origin
                                  ? `${t.viaPrefix(dir.origin)} · ${translateServiceType(bus.serviceType, uiLang)}`
                                  : `${bus.operator} · ${translateServiceType(bus.serviceType, uiLang)}`}
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <div
                              className={`text-[15px] font-extrabold tabular-nums ${
                                cardDimmed ? "text-slate-500" : "text-slate-900"
                              }`}
                            >
                              {isPastBus
                                ? t.departed
                                : isFutureDate
                                  ? t.scheduledBadge
                                  : liveMins <= 0
                                    ? t.dueNow
                                    : t.minCount(liveMins)}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                              {formatTime12h(bus.scheduledTimeAtStop)}
                            </div>
                          </div>
                        </div>

                        {/* Row 2: Leave by <time> (Left) & Leave in X min / Verdict Pill (Right) */}
                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[12px]">
                          <div className="min-w-0 flex-1 truncate font-medium text-slate-600">
                            {!isPastBus && catchability !== "missed"
                              ? t.leaveBy(
                                  subtractMinutesTime12h(
                                    bus.scheduledTimeAtStop,
                                    bus.walkMinutes
                                  )
                                )
                              : isPastBus
                                ? `${t.departed} · ${formatTime12h(bus.scheduledTimeAtStop)}`
                                : formatTime12h(bus.scheduledTimeAtStop)}
                          </div>

                          <div className="shrink-0">
                            {catchability === "leave_now" && (
                              <span
                                className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                                  leaveInMins <= 2
                                    ? "bg-amber-100 text-amber-800 border border-amber-200/80"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {leaveInMins >= 1 ? t.leaveIn(leaveInMins) : t.leaveNow}
                              </span>
                            )}
                            {catchability === "hurry" && (
                              <span className="inline-flex items-center rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 whitespace-nowrap">
                                {t.hurry}
                              </span>
                            )}
                            {catchability === "scheduled" && (
                              <span className="inline-flex items-center rounded-lg bg-emerald-50 border border-emerald-200/70 px-2.5 py-1 text-[11px] font-bold text-emerald-800 whitespace-nowrap">
                                {t.scheduledBadge}
                              </span>
                            )}
                            {catchability === "missed" && (
                              <span className="inline-flex items-center rounded-lg bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                                {nextDeparture
                                  ? `${t.nextBus} ${formatTime12h(nextDeparture)}`
                                  : t.likelyMissed}
                              </span>
                            )}
                            {catchability === "past" && (
                              <span className="inline-flex items-center rounded-lg bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                                {t.departed}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                      </div>
                    );
                  }
                  );
                })()}
                {hasMoreNearbyBuses && (
                  <button
                    type="button"
                    onClick={enterMobileFullList}
                    className="lg:hidden flex w-full items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    <span>
                      {uiLang === "ta"
                        ? `அனைத்து ${nearbyBusesModel.length} பேருந்துகளையும் பார்`
                        : `View all ${nearbyBusesModel.length} buses`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </section>
            );
          })()}

          </div>
        </div>
      </div>

      {/* Full-Width Footer Bar (always pinned at bottom on Desktop like Top Header Bar) */}
      {!(isMobileViewport && (hasActiveMobileTrip || hideMobileChromeForList)) && (
        <footer className="mt-3 lg:sticky lg:bottom-0 lg:z-30 -mx-3 sm:-mx-4 -mb-2.5 sm:-mb-3 border-t border-slate-200/90 bg-white/95 backdrop-blur shadow-[0_-4px_14px_rgba(15,23,42,0.06)] px-3 py-2 sm:px-4">
          <div className="mx-auto flex max-w-[1600px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => {
                footerTapRef.current += 1;
                if (footerTimerRef.current) clearTimeout(footerTimerRef.current);
                if (footerTapRef.current >= 5) {
                  footerTapRef.current = 0;
                  router.push("/admin-portal");
                  return;
                }
                footerTimerRef.current = setTimeout(() => {
                  footerTapRef.current = 0;
                }, 2200);
              }}
              className="text-left text-[11px] font-medium text-slate-500 hover:text-slate-700 select-none cursor-default"
            >
              {t.appFooter}
            </button>

            <div className="flex items-center justify-between sm:justify-end gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-1.5">
              <p className="min-w-0 text-xs font-bold text-slate-900">
                {t.missingBusBar}
              </p>
              <button
                type="button"
                onClick={() =>
                  openReportModal({
                    category: "new_bus_route",
                    originName: fromQuery.split("·")[0]?.trim() || "",
                    destinationName: toQuery.split("·")[0]?.trim() || "",
                  })
                }
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-amber-700 cursor-pointer"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span>{t.reportAddBus}</span>
              </button>
            </div>
          </div>
        </footer>
      )}

      <ReportBusModal
        open={reportModalOpen}
        onClose={closeReportModal}
        lang={uiLang}
        defaultDistrict={selectedDistrict}
        defaultCategory={reportPrefill.category}
        defaultBusNumber={reportPrefill.busNumber}
        defaultOrigin={reportPrefill.originName}
        defaultDestination={reportPrefill.destinationName}
        defaultRouteId={reportPrefill.routeId}
        defaultTripId={reportPrefill.tripId}
        districts={ALL_TN_DISTRICTS.filter(
          (d) => d.district !== "All Districts"
        ).map((d) => ({
          value: d.district,
          label: d.label,
          labelTa: d.labelTa,
        }))}
      />

      {showTamilDefaultPrompt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="தமிழ் மொழி விருப்பம்"
          onClick={dismissTamilPrompt}
          className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[360px] rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <button
              type="button"
              onClick={dismissTamilPrompt}
              aria-label="மூடு"
              className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-start gap-3.5 pr-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 shadow-xs">
                <Languages className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-blue-700">
                  தமிழ் · English
                </span>
                <h2 className="mt-1 text-[15px] font-extrabold leading-snug text-slate-900">
                  எப்போதும் தமிழ் மொழியில் திறக்கவா?
                </h2>
              </div>
            </div>

            <p className="text-[13px] leading-relaxed text-slate-600">
              {tamilPromptMode === "on_return"
                ? "கடைசியாக தமிழ் மொழியைப் பயன்படுத்தினீர்கள். இனி ஒவ்வொரு முறை வரும்போதும் தமிழிலேயே திறக்க வேண்டுமா?"
                : "நீங்கள் தமிழ் மொழியைப் பயன்படுத்திக்கொண்டிருக்கிறீர்கள். இனி எப்போதும் தமிழிலேயே திறக்க வேண்டுமா?"}
            </p>

            <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-500">
              ‘ஆம்’ என்றால் மட்டுமே தமிழ் நிரந்தரமாகும்; இல்லையெனில் English இயல்பாக இருக்கும்.
            </div>

            <div className="flex flex-col gap-2 pt-0.5">
              <button
                type="button"
                onClick={confirmAlwaysTamil}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.99] cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>ஆம், எப்போதும் தமிழ்</span>
              </button>
              <button
                type="button"
                onClick={declineAlwaysTamil}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.99] cursor-pointer"
              >
                இல்லை, English இயல்பாக இருக்கட்டும்
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DesktopStickyListHeader({
  scrolledPastSearch,
  primaryLabel,
  secondaryLabel,
  dateTimeLabel,
  lang,
  onScrollToEdit,
  children,
}: {
  scrolledPastSearch: boolean;
  primaryLabel: string;
  secondaryLabel?: string | null;
  dateTimeLabel: string;
  lang: "en" | "ta";
  onScrollToEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`lg:sticky lg:top-[49px] lg:z-20 lg:-mx-3.5 lg:-mt-3.5 lg:px-3.5 lg:pt-3.5 lg:pb-2.5 lg:bg-white/95 lg:backdrop-blur-md transition-shadow space-y-2 ${
        scrolledPastSearch
          ? "lg:rounded-t-none lg:border-b lg:border-slate-200 lg:shadow-[0_6px_16px_rgba(15,23,42,0.08)]"
          : "lg:rounded-t-2xl"
      }`}
    >
      {scrolledPastSearch && (
        <div className="hidden lg:flex items-center justify-between gap-2 rounded-xl border border-blue-200/80 bg-blue-50/70 px-2.5 py-1.5 text-[11px]">
          <div className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-800">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            <span className="truncate">{primaryLabel}</span>
            {secondaryLabel && (
              <>
                <ArrowRight className="h-3 w-3 shrink-0 text-blue-500" />
                <span className="truncate font-bold text-blue-900">{secondaryLabel}</span>
              </>
            )}
            <span className="shrink-0 text-slate-400">·</span>
            <span className="shrink-0 whitespace-nowrap text-slate-600">{dateTimeLabel}</span>
          </div>
          <button
            type="button"
            onClick={onScrollToEdit}
            className="shrink-0 rounded-lg border border-blue-200 bg-white px-2 py-0.5 text-[10px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
          >
            {lang === "ta" ? "மாற்று ↑" : "Change ↑"}
          </button>
        </div>
      )}
      {children}
    </div>
  );
}

function VisualTransferSheet({
  transfer,
  onBack,
}: {
  transfer: TransferJourneyMatch;
  onBack: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-indigo-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to results</span>
          </button>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
            1 Transfer · {transfer.layoverMinutes}m Wait
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-blue-600 px-2.5 py-1 text-xs font-extrabold text-white">
            Leg 1: {transfer.leg1.route.routeCode}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-xs font-bold text-slate-800">
            Change at {transfer.transferStop.name}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="rounded-xl bg-violet-600 px-2.5 py-1 text-xs font-extrabold text-white">
            Leg 2: {transfer.leg2.route.routeCode}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-3 text-[10px] font-semibold text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-4 rounded-full bg-blue-600" /> Leg 1 Route
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Transfer Point
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-4 rounded-full bg-violet-600" /> Leg 2 Route
          </span>
        </div>
      </div>

      {/* Step-by-Step Transfer Guide */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-900">
            Connecting Journey · Step-by-Step Guide
          </span>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
            Bus → Transfer → Bus
          </span>
        </div>
        <div className="space-y-2.5">
          {transfer.instructions.map((step, sIdx) => (
            <div key={step.stepNumber} className="relative flex items-start gap-2.5">
              {sIdx < transfer.instructions.length - 1 && (
                <span className="absolute left-3.5 top-7 h-[calc(100%-6px)] w-0.5 bg-slate-200" />
              )}
              <div
                className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white shadow-xs ${
                  step.kind === "walk"
                    ? "bg-blue-600"
                    : step.kind === "board"
                      ? "bg-emerald-600"
                      : step.kind === "ride"
                        ? "bg-amber-500"
                        : "bg-slate-900"
                }`}
              >
                {step.kind === "walk" ? (
                  <Footprints className="h-3.5 w-3.5" />
                ) : step.kind === "board" || step.kind === "ride" ? (
                  <Bus className="h-3.5 w-3.5" />
                ) : (
                  <MapPin className="h-3.5 w-3.5" />
                )}
              </div>
              <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">{step.title}</span>
                  {step.timeLabel && (
                    <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-indigo-700 border border-slate-200">
                      {step.timeLabel}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                  {step.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function calcApproxKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function VisualTripSheet({
  detail,
  boardingStopId,
  destinationStopId,
  walkMinutes,
  walkMeters,
  plannedOrigin,
  realNowMs,
  lang,
  isSaved,
  onToggleSave,
  onBack,
  backLabel,
  onSelectBoardingStop,
  onReportIssue,
  isMobileSheet = false,
  isMobileExpanded = false,
  onExpandMobileSheet,
}: {
  detail: TripDetailResponse;
  boardingStopId?: string;
  destinationStopId?: string;
  walkMinutes?: number | null;
  walkMeters?: number | null;
  plannedOrigin?: StopLocation | null;
  realNowMs: number;
  lang: "en" | "ta";
  isSaved: boolean;
  onToggleSave: (item: SavedRouteItem) => void;
  onBack?: () => void;
  backLabel?: string;
  onSelectBoardingStop: (stopId: string) => void;
  onReportIssue?: (detail: TripDetailResponse) => void;
  isMobileSheet?: boolean;
  isMobileExpanded?: boolean;
  onExpandMobileSheet?: () => void;
}) {
  const [showAllStops, setShowAllStops] = useState(false);
  const [showAllMiddle, setShowAllMiddle] = useState(false);
  const [showStepGuide, setShowStepGuide] = useState(false);
  const [pendingStopId, setPendingStopId] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [reminderSet, setReminderSet] = useState(false);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);
  const reminderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setShowAllStops(false);
    setShowAllMiddle(false);
    setPendingStopId(null);
    setReminderSet(false);
    setReminderNotice(null);
    setShowStepGuide(false);
    return () => {
      if (reminderTimerRef.current) clearTimeout(reminderTimerRef.current);
    };
  }, [detail.trip.tripId]);

  const t = UI_TEXT[lang];
  const rawBoardIdx = boardingStopId
    ? detail.stops.findIndex((s) => s.stopId === boardingStopId)
    : 0;
  const boardIdx = rawBoardIdx >= 0 ? rawBoardIdx : 0;
  const rawDestIdx = destinationStopId
    ? detail.stops.findIndex((s) => s.stopId === destinationStopId)
    : detail.stops.length - 1;
  const destIdx = rawDestIdx >= 0 ? rawDestIdx : detail.stops.length - 1;

  const dir = parseRouteDirection(detail.route.name, detail.trip.headsign, lang);
  const dirEn = parseRouteDirection(detail.route.name, detail.trip.headsign, "en");
  const boardStopObj = detail.stops[boardIdx] ?? detail.stops[0];
  const destStopObj = detail.stops[destIdx] ?? detail.stops[detail.stops.length - 1];
  const rawDestTitle = destStopObj
    ? toReadableStopName(destStopObj.stop.name)
    : dirEn.destination;
  const destTitle = destStopObj
    ? displayPlace(destStopObj.stop.name, lang)
    : dir.destination;
  const shortDestTitle =
    destTitle.length > 16 ? `${destTitle.slice(0, 15)}…` : destTitle;

  const boardTime =
    detail.boardingArrival?.scheduledTime ??
    boardStopObj?.scheduledDeparture ??
    boardStopObj?.scheduledArrival ??
    detail.trip.departureTime;
  const destTime =
    destStopObj?.scheduledArrival ??
    destStopObj?.scheduledDeparture ??
    detail.trip.arrivalTime;

  const boardTimeDisplay = formatTime12h(boardTime);
  const destTimeDisplay = formatTime12h(destTime);
  const boardMs = parseServiceTimeMs(
    detail.serviceDate,
    boardTime,
    boardStopObj?.dayOffset ?? 0
  );
  const destMs = parseServiceTimeMs(
    detail.serviceDate,
    destTime,
    destStopObj?.dayOffset ?? 0
  );
  const rideMins =
    boardMs != null && destMs != null && destMs > boardMs
      ? Math.round((destMs - boardMs) / 60000)
      : null;
  const rideDurationLabel =
    rideMins != null
      ? lang === "ta"
        ? rideMins >= 60
          ? `${Math.floor(rideMins / 60)} மணி ${rideMins % 60} நிமி.`
          : `${rideMins} நிமி. ${t.rideWord}`
        : rideMins >= 60
          ? `${Math.floor(rideMins / 60)} hr ${rideMins % 60} min ${t.rideWord}`
          : `${rideMins} min ${t.rideWord}`
      : `${Math.max(1, destIdx - boardIdx)} ${t.stopsShort}`;

  const minsUntil =
    boardMs != null && detail.serviceDate === toLocalYmd(new Date(realNowMs))
      ? Math.round((boardMs - realNowMs) / 60000)
      : null;

  const spareMins =
    minsUntil != null && walkMinutes != null ? minsUntil - walkMinutes : null;

  const currentBusIdx = detail.progress.currentSegment
    ? detail.stops.findIndex(
        (s) => s.stopId === detail.progress.currentSegment!.fromStop.stopId
      )
    : -1;
  const stopsAway =
    currentBusIdx >= 0 && boardIdx > currentBusIdx
      ? boardIdx - currentBusIdx
      : null;

  // Your-Ride-First Timeline: show only [Bus Position] -> [Your Stop] -> [collapsed middle] -> [Destination] unless "All X stops" opened
  const hasGapBetweenBusAndBoard =
    !showAllStops && currentBusIdx >= 0 && currentBusIdx < boardIdx - 1;
  const middleStartIdx = Math.max(boardIdx, currentBusIdx) + 1;
  const middleEndIdx = destIdx - 1;
  const middleCollapseCount =
    middleEndIdx >= middleStartIdx ? middleEndIdx - middleStartIdx + 1 : 0;
  const canCollapseMiddle = !showAllStops && middleCollapseCount >= 4;
  const middleTimeSpan =
    canCollapseMiddle &&
    detail.stops[middleStartIdx]?.scheduledDeparture &&
    detail.stops[middleEndIdx]?.scheduledArrival
      ? `${formatTime12h(detail.stops[middleStartIdx].scheduledDeparture!)} – ${formatTime12h(detail.stops[middleEndIdx].scheduledArrival!)}`
      : null;

  type TimelineEntry =
    | { kind: "stop"; ts: TripStopWithMeta; idx: number }
    | { kind: "pre_gap"; count: number }
    | { kind: "middle_toggle"; count: number; span: string | null };

  const timelineEntries: TimelineEntry[] = [];
  if (showAllStops) {
    for (let i = 0; i < detail.stops.length; i++) {
      timelineEntries.push({ kind: "stop", ts: detail.stops[i], idx: i });
    }
  } else {
    const startIdx =
      currentBusIdx >= 0 && currentBusIdx < boardIdx ? currentBusIdx : boardIdx;
    if (startIdx === currentBusIdx && currentBusIdx < boardIdx) {
      timelineEntries.push({
        kind: "stop",
        ts: detail.stops[currentBusIdx],
        idx: currentBusIdx,
      });
      if (hasGapBetweenBusAndBoard) {
        timelineEntries.push({
          kind: "pre_gap",
          count: boardIdx - currentBusIdx - 1,
        });
      }
      for (let i = boardIdx; i <= destIdx; i++) {
        if (canCollapseMiddle && !showAllMiddle && i === middleStartIdx) {
          timelineEntries.push({
            kind: "middle_toggle",
            count: middleCollapseCount,
            span: middleTimeSpan,
          });
          i = middleEndIdx;
          continue;
        }
        timelineEntries.push({ kind: "stop", ts: detail.stops[i], idx: i });
      }
    } else {
      for (let i = startIdx; i <= destIdx; i++) {
        if (canCollapseMiddle && !showAllMiddle && i === middleStartIdx) {
          timelineEntries.push({
            kind: "middle_toggle",
            count: middleCollapseCount,
            span: middleTimeSpan,
          });
          i = middleEndIdx;
          continue;
        }
        timelineEntries.push({ kind: "stop", ts: detail.stops[i], idx: i });
      }
    }
  }

  const handleShare = async () => {
    let shareUrl = typeof window !== "undefined" ? window.location.href : "";
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("trip", detail.trip.tripId);
      if (boardStopObj?.stopId) u.searchParams.set("stop", boardStopObj.stopId);
      shareUrl = u.toString();
    } catch {
      // Ignore URL build errors
    }
    const shareText = `Bus ${detail.route.routeCode} → ${destTitle}\nBoard at ${toReadableStopName(boardStopObj?.stop.name ?? "")} (${boardTimeDisplay}) · Reach ${destTimeDisplay}\nNamma Vazhi\n${shareUrl}`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: `Bus ${detail.route.routeCode} · ${destTitle}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl || shareText);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 1800);
      }
    } catch {
      // Cancelled share dialog
    }
  };

  const handleSetReminder = async () => {
    if (minsUntil == null || minsUntil <= 0) return;
    const waitMins = Math.max(1, minsUntil - 5);
    if (
      typeof Notification !== "undefined" &&
      Notification.permission === "default"
    ) {
      await Notification.requestPermission().catch(() => {});
    }
    if (reminderTimerRef.current) clearTimeout(reminderTimerRef.current);
    const delayMs = minsUntil <= 5 ? Math.max(15_000, (minsUntil - 1) * 60_000) : waitMins * 60_000;
    const msg = `Bus ${detail.route.routeCode} towards ${destTitle} arrives at ${toReadableStopName(boardStopObj?.stop.name ?? "")} at ${boardTime}.`;
    reminderTimerRef.current = setTimeout(() => {
      setReminderNotice(msg);
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      ) {
        new Notification(`Namma Vazhi · Bus ${detail.route.routeCode}`, {
          body: msg,
        });
      }
    }, delayMs);
    setReminderSet(true);
  };

  return (
    <div className={isMobileSheet ? "space-y-2.5" : "space-y-3"}>
      <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-3.5 shadow-sm space-y-2.5">
        {/* Desktop Top Row: Back + Share (Mobile uses floating pills on map to save ~100px vertical space) */}
        {!isMobileSheet && (
        <div className="flex items-center justify-between gap-2">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{backLabel ?? t.busesNearYou}</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {copiedShare ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>{t.copied}</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>{t.share}</span>
              </>
            )}
          </button>
        </div>
        )}

        {/* Route Header (Destination First, compact 1-line subtitle: From Manali · Ordinary · MTC) */}
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-0.5 rounded-xl px-2.5 py-1.5 text-sm font-extrabold ${getOperatorBadgeClass(
              detail.route.operator
            )}`}
          >
            {detail.route.routeCode}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-[15px] sm:text-base font-extrabold leading-snug text-slate-900">
              {destTitle}
            </h3>
            <p title={detail.route.operator} className="truncate text-xs text-slate-500">
              {dir.origin ? `${t.fromOriginPrefix(dir.origin)} · ` : ""}
              {translateServiceType(detail.route.serviceType, lang)} · {abbreviateOperator(detail.route.operator)}
            </p>
          </div>
        </div>

        {/* Unified Verdict ("Leave in X min" / "Leave now" / "Hurry" / "Likely missed"; amber <= 2 min) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {minsUntil != null && minsUntil >= 0 && spareMins != null ? (
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-bold ${
                spareMins >= 3
                  ? "bg-emerald-100 text-emerald-800"
                  : spareMins >= -1
                    ? "bg-amber-100 text-amber-800 border border-amber-200/80"
                    : "bg-slate-200 text-slate-700"
              }`}
            >
              {spareMins >= 1
                ? t.leaveIn(spareMins)
                : spareMins === 0
                  ? t.leaveNow
                  : spareMins === -1
                    ? t.hurry
                    : lang === "ta"
                      ? `${t.likelyMissed} (${walkMinutes} நிமி. நடை)`
                      : `${t.likelyMissed} (${walkMinutes} min walk)`}
            </span>
          ) : minsUntil != null && minsUntil < 0 ? (
            <span className="rounded-lg bg-slate-200 px-2.5 py-1 font-bold text-slate-700">
              {t.departed}
            </span>
          ) : (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
              {translateServiceType(detail.route.serviceType, lang)}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>{t.scheduled}</span>
          </span>
        </div>

        {/* 3 Equal Honest Summary Cards (12-hour times & full "min" units, always visible above fold) */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-2 sm:px-2.5 py-2">
            <div className="truncate text-[10px] sm:text-[11px] font-semibold text-slate-500 leading-tight">
              {t.arrives}
            </div>
            <div className="mt-0.5 text-[14px] sm:text-[15px] font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
              {boardTimeDisplay}
            </div>
            <div className="truncate text-[10px] sm:text-[11px] font-semibold text-emerald-700">
              {minsUntil != null && minsUntil >= 0 && minsUntil <= 180
                ? minsUntil === 0
                  ? t.dueNow
                  : t.inMins(minsUntil)
                : detail.serviceDate}
            </div>
          </div>

          <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-2 sm:px-2.5 py-2">
            {walkMinutes != null ? (
              <>
                <div className="truncate text-[10px] sm:text-[11px] font-semibold text-slate-500 leading-tight">
                  {t.walk}
                </div>
                <div className="mt-0.5 text-[14px] sm:text-[15px] font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                  {lang === "ta" ? `${walkMinutes} நிமி.` : `${walkMinutes} min`}
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] sm:text-[11px]">
                  {boardStopObj?.stop.lat != null && boardStopObj?.stop.lng != null ? (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${boardStopObj.stop.lat},${boardStopObj.stop.lng}&travelmode=walking`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 truncate font-bold text-blue-600 hover:underline"
                    >
                      <span className="truncate">{t.directions}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    </a>
                  ) : walkMeters != null ? (
                    <span className="whitespace-nowrap text-slate-500">
                      {walkMeters} m
                    </span>
                  ) : null}
                </div>
              </>
            ) : (() => {
              const originDistKm =
                plannedOrigin?.lat != null &&
                plannedOrigin?.lng != null &&
                boardStopObj?.stop.lat != null &&
                boardStopObj?.stop.lng != null &&
                plannedOrigin.stopId !== boardStopObj.stopId
                  ? calcApproxKm(
                      plannedOrigin.lat,
                      plannedOrigin.lng,
                      boardStopObj.stop.lat,
                      boardStopObj.stop.lng
                    )
                  : null;
              return (
                <>
                  <div className="truncate text-[10px] sm:text-[11px] font-semibold text-slate-500 leading-tight">
                    {lang === "ta" ? "ஏறும் நிறுத்தம்" : "Board at"}
                  </div>
                  <div className="mt-0.5 truncate text-xs sm:text-[13px] font-extrabold text-slate-900">
                    {displayPlace(boardStopObj?.stop.name ?? "", lang)}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] sm:text-[11px]">
                    {boardStopObj?.stop.lat != null && boardStopObj?.stop.lng != null ? (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${boardStopObj.stop.lat},${boardStopObj.stop.lng}&travelmode=walking`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 truncate font-bold text-blue-600 hover:underline"
                      >
                        <span className="truncate">{t.directions}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                      </a>
                    ) : originDistKm != null && originDistKm >= 0.3 ? (
                      <span className="whitespace-nowrap text-slate-500">
                        ~{originDistKm.toFixed(1)} {lang === "ta" ? "கி.மீ." : "km"}
                      </span>
                    ) : null}
                  </div>
                </>
              );
            })()}
          </div>

          <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-2 sm:px-2.5 py-2">
            <div className="truncate text-[10px] sm:text-[11px] font-semibold text-slate-500 leading-tight">
              {lang === "ta" ? t.reach : `${t.reach} ${shortDestTitle}`}
            </div>
            <div className="mt-0.5 text-[14px] sm:text-[15px] font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
              {destTimeDisplay}
            </div>
            <div className="truncate text-[10px] sm:text-[11px] font-medium text-slate-600">
              {rideDurationLabel}
            </div>
          </div>
        </div>

        {/* Status line */}
        <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              {stopsAway != null && minsUntil != null && minsUntil >= 0
                ? t.stopsAwayText(stopsAway, minsUntil)
                : t.stopsToDestText(Math.max(1, destIdx - boardIdx), shortDestTitle)}
            </span>
          </span>
          <span className="shrink-0 font-semibold text-slate-500">
            {detail.stops.length} {t.stopsShort}
          </span>
        </div>

        {reminderNotice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
            🔔 {reminderNotice}
          </div>
        )}
      </div>

      {/* Your-Ride-First Connected Stop Timeline (with "All X stops" toggle, no Source dropdown) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-900">
            {showAllStops
              ? `${t.stops} (${detail.stops.length})`
              : lang === "ta"
                ? "உங்கள் பயணம்"
                : "Your ride"}
          </span>
          <button
            type="button"
            onClick={() => {
              const next = !showAllStops;
              setShowAllStops(next);
              if (next && isMobileSheet && !isMobileExpanded) {
                onExpandMobileSheet?.();
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
          >
            <span>
              {showAllStops
                ? lang === "ta"
                  ? "சுருக்கம்"
                  : "Your ride only"
                : lang === "ta"
                  ? `அனைத்து ${detail.stops.length} நிறுத்தங்கள்`
                  : `All ${detail.stops.length} stops`}
            </span>
            <ChevronDown
              className={`h-3 w-3 transition-transform ${showAllStops ? "rotate-180" : ""}`}
            />
          </button>
        </div>
        <p className="mb-2.5 text-[11px] text-slate-400">{t.tapToSetStop}</p>

        <div className="relative pl-4 space-y-1">
          {timelineEntries.map((entry, vIdx) => {
            if (entry.kind === "pre_gap") {
              return (
                <div key="pre-gap" className="relative py-1 pl-2 text-[11px] font-medium text-slate-400">
                  <span className="absolute -left-2.5 top-0 bottom-[-10px] w-0.5 bg-slate-200" />
                  <span className="absolute -left-[13px] top-2.5 h-2 w-2 rounded-full bg-slate-300" />
                  {lang === "ta"
                    ? `${entry.count} நிறுத்தங்கள் முன்பு`
                    : `${entry.count} ${entry.count === 1 ? "stop" : "stops"} before your stop`}
                </div>
              );
            }
            if (entry.kind === "middle_toggle") {
              return (
                <div key="middle-toggle" className="relative py-1">
                  {vIdx < timelineEntries.length - 1 && (
                    <span className="absolute -left-2.5 top-0 bottom-[-10px] w-0.5 bg-slate-200" />
                  )}
                  <span className="absolute -left-[13px] top-3.5 h-2 w-2 rounded-full bg-slate-300" />
                  <button
                    type="button"
                    onClick={() => setShowAllMiddle((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        showAllMiddle ? "rotate-180" : ""
                      }`}
                    />
                    <span>
                      {showAllMiddle
                        ? t.hideMiddle(entry.count)
                        : t.showMiddle(entry.count, entry.span)}
                    </span>
                  </button>
                </div>
              );
            }

            const { ts, idx } = entry;
            const isBoard = idx === boardIdx;
            const isDest = idx === destIdx;
            const isCurrentBus = idx === currentBusIdx;
            const isPassed =
              (currentBusIdx >= 0 && idx < currentBusIdx) ||
              (!isCurrentBus && idx < boardIdx && currentBusIdx < 0);
            const canTapBoard = idx < destIdx && !isBoard;
            const timeStr =
              ts.timingReliable && (ts.scheduledArrival || ts.scheduledDeparture)
                ? formatTime12h(ts.scheduledArrival ?? ts.scheduledDeparture ?? "")
                : null;
            const rawLandmark = ts.stop.landmark?.trim() ?? "";
            const landmarkNote =
              rawLandmark &&
              !/^(mtc|tnstc|setc|bus)?\s*(stop|stand|depot)?$/i.test(rawLandmark) &&
              !/\b(mtc stop|bus stop|bus stand)\b/i.test(rawLandmark) &&
              rawLandmark.toLowerCase() !== ts.stop.district.toLowerCase()
                ? rawLandmark
                : null;
            const isPendingBoard = pendingStopId === ts.stopId;

            const rowContent = (
              <>
                {vIdx < timelineEntries.length - 1 && (
                  <span className="absolute -left-2.5 top-5 bottom-[-10px] w-0.5 bg-slate-200" />
                )}
                <span
                  className={`absolute -left-[15px] top-3.5 h-3 w-3 shadow-xs ${
                    isDest ? "rounded-xs" : "rounded-full"
                  } ${
                    isBoard
                      ? "border-2 border-white bg-slate-900 ring-4 ring-slate-200"
                      : isCurrentBus
                        ? "border-2 border-dashed border-slate-800 bg-white"
                        : isDest
                          ? "border-2 border-white bg-slate-900"
                          : isPassed
                            ? "border-2 border-white bg-slate-300"
                            : "border-2 border-white bg-slate-400"
                  }`}
                />

                <div className="min-w-0 flex-1 text-left">
                  <div
                    className={`line-clamp-2 text-[13px] font-bold leading-snug ${
                      isBoard
                        ? "text-blue-950"
                        : isPassed
                          ? "text-slate-400 font-semibold"
                          : "text-slate-900"
                    }`}
                  >
                    {displayPlace(ts.stop.name, lang)}
                  </div>
                  {(isBoard || isCurrentBus || isDest || landmarkNote) && (
                    <div className="text-[11px]">
                      {isBoard ? (
                        <span className="font-bold text-blue-700">
                          {t.yourStop}
                          {walkMinutes != null
                            ? lang === "ta"
                              ? ` · ${walkMinutes} நிமி. நடை`
                              : ` · ${walkMinutes} min walk`
                            : ""}
                        </span>
                      ) : isCurrentBus ? (
                        <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                          <Clock className="h-3 w-3 text-slate-500" /> {t.busHereNow}
                        </span>
                      ) : isDest ? (
                        <span className="font-semibold text-slate-600">
                          {t.destinationLabel}
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          {landmarkNote ? displayPlace(landmarkNote, lang) : null}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {isPendingBoard ? (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingStopId(null);
                      onSelectBoardingStop(ts.stopId);
                    }}
                    className="shrink-0 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-blue-700"
                  >
                    {lang === "ta" ? "ஏறும் நிறுத்தமாக்கு" : "Set as my stop"}
                  </span>
                ) : (
                  <>
                    <span
                      className={`shrink-0 text-[12px] font-bold tabular-nums whitespace-nowrap ${
                        isPassed ? "text-slate-400" : "text-slate-800"
                      } ${canTapBoard && !isMobileSheet ? "lg:group-hover:hidden" : ""}`}
                    >
                      {timeStr ?? "—"}
                      {ts.dayOffset > 0 ? ` +${ts.dayOffset}d` : ""}
                    </span>
                    {canTapBoard && !isMobileSheet && (
                      <span className="hidden lg:group-hover:inline-flex shrink-0 rounded-lg bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs">
                        {lang === "ta" ? "ஏறும் நிறுத்தமாக்கு" : "Set as my stop"}
                      </span>
                    )}
                  </>
                )}
              </>
            );

            return canTapBoard ? (
              <button
                key={`${ts.stopId}-${ts.stopSequence}`}
                type="button"
                onClick={() => {
                  if (!isMobileSheet) {
                    onSelectBoardingStop(ts.stopId);
                    return;
                  }
                  setPendingStopId((curr) => (curr === ts.stopId ? null : ts.stopId));
                }}
                className={`group relative flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors hover:bg-slate-100/80 cursor-pointer ${
                  isPendingBoard
                    ? "bg-blue-50/70 ring-1 ring-blue-200"
                    : isCurrentBus
                      ? "bg-slate-100/80"
                      : ""
                }`}
              >
                {rowContent}
              </button>
            ) : (
              <div
                key={`${ts.stopId}-${ts.stopSequence}`}
                className={`relative flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 ${
                  isBoard
                    ? "bg-blue-50 ring-1 ring-blue-200"
                    : isCurrentBus
                      ? "bg-slate-100/80"
                      : ""
                }`}
              >
                {rowContent}
              </div>
            );
          })}
        </div>
      </div>

      {/* Collapsible Step-by-Step Instructions Dropdown at the bottom of the stops timeline */}
      {detail.instructions && detail.instructions.length > 0 && (!isMobileSheet || isMobileExpanded) && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setShowStepGuide((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-slate-50 cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">
                {lang === "ta" ? "படிப்படியான வழிகாட்டி" : "Step-by-step instructions"}
              </div>
              <div className="text-[11px] text-slate-500">
                {detail.feederInfo
                  ? lang === "ta"
                    ? `${detail.instructions.length} படிகள் · இணைப்பு பேருந்து / ஆட்டோ`
                    : `${detail.instructions.length} steps · Feeder & walk guide`
                  : lang === "ta"
                    ? `${detail.instructions.length} படிகள் · நடை & பேருந்து பயணம்`
                    : `${detail.instructions.length} steps · Walk, board & alight`}
              </div>
            </div>
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
              {showStepGuide ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </span>
          </button>

          {showStepGuide && (
            <div className="border-t border-slate-100 px-3.5 py-3 space-y-2.5">
              {detail.feederInfo && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/70 px-3 py-2 text-[11px] text-violet-900">
                  <span className="font-bold">
                    {lang === "ta" ? "இணைப்பு பேருந்து:" : "Feeder option:"}
                  </span>{" "}
                  Bus {detail.feederInfo.feederRouteCode} →{" "}
                  {displayPlace(detail.feederInfo.transferStop.name, lang)}
                  {detail.feederInfo.departureTime && detail.feederInfo.arrivalTime
                    ? ` (${formatTime12h(detail.feederInfo.departureTime)} – ${formatTime12h(detail.feederInfo.arrivalTime)})`
                    : ""}
                </div>
              )}

              {detail.instructions.map((step, sIdx) => {
                const localized = localizeStepForDisplay(step, lang);
                return (
                  <div
                    key={`${step.stepNumber}-${sIdx}`}
                    className="relative flex items-start gap-2.5"
                  >
                    {sIdx < (detail.instructions?.length ?? 0) - 1 && (
                      <span className="absolute left-3.5 top-7 h-[calc(100%-6px)] w-0.5 bg-slate-200" />
                    )}
                    <div
                      className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white shadow-xs ${
                        step.kind === "walk"
                          ? "bg-blue-600"
                          : step.kind === "board"
                            ? "bg-emerald-600"
                            : step.kind === "ride"
                              ? "bg-amber-500"
                              : "bg-slate-900"
                      }`}
                    >
                      {step.kind === "walk" ? (
                        <Footprints className="h-3.5 w-3.5" />
                      ) : step.kind === "board" || step.kind === "ride" ? (
                        <Bus className="h-3.5 w-3.5" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {localized.title}
                        </span>
                        {localized.timeLabel && (
                          <span className="shrink-0 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                            {localized.timeLabel}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                        {localized.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Actions + Report: pinned/sticky at bottom of both mobile sheet and desktop rail */}
      {(!isMobileSheet || isMobileExpanded) && (
        <div
          className={
            isMobileSheet
              ? "sticky bottom-0 z-10 -mx-3 rounded-t-2xl border-t border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur shadow-[0_-4px_14px_rgba(15,23,42,0.08)] space-y-2"
              : "lg:sticky lg:bottom-[60px] z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 backdrop-blur shadow-[0_-6px_16px_rgba(15,23,42,0.08)] space-y-2"
          }
        >
          {onReportIssue && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => onReportIssue(detail)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span>{t.wrongTimingReport}</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={minsUntil == null || minsUntil <= 0 || reminderSet}
              onClick={() => void handleSetReminder()}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                reminderSet
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : minsUntil == null || minsUntil <= 0
                    ? "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                    : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer"
              }`}
            >
              <Bell className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {reminderSet ? t.reminderSet : t.remindMe}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onToggleSave({
                  routeId: detail.route.routeId,
                  routeCode: detail.route.routeCode,
                  destination: rawDestTitle,
                  tripId: detail.trip.tripId,
                  boardStopId: boardStopObj?.stopId,
                })
              }
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition cursor-pointer ${
                isSaved
                  ? "border-blue-200 bg-blue-50 text-blue-800"
                  : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 shrink-0 ${
                  isSaved ? "fill-blue-600 text-blue-600" : ""
                }`}
              />
              <span className="truncate">{isSaved ? t.savedRoute : t.saveRoute}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
