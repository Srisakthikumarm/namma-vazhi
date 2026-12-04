"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

function useSyncedUiLang(): "en" | "ta" {
  const [lang, setLang] = useState<"en" | "ta">("en");
  useEffect(() => {
    const sync = (evt?: Event) => {
      try {
        const detailLang = (evt as CustomEvent<{ lang?: "en" | "ta" }> | undefined)?.detail?.lang;
        if (detailLang === "ta" || detailLang === "en") {
          setLang(detailLang);
          return;
        }
        const confirmedTa =
          window.localStorage.getItem("nv_ui_lang_confirmed_v1") === "1" &&
          window.localStorage.getItem("nv_ui_lang_v1") === "ta";
        setLang(confirmedTa ? "ta" : "en");
      } catch {
        // Ignore storage errors
      }
    };
    sync();
    window.addEventListener("nv-lang-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("nv-lang-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return lang;
}

interface LogoProps {
  className?: string;
}

/**
 * Custom SVG brand emblem for the Passenger App ("Namma Vazhi")
 */
export function NammaVazhiLogo({ className = "h-10 w-10" }: LogoProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Namma Vazhi Logo"
    >
      <defs>
        <linearGradient id="nvGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F4C81" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#nvGrad)" />
      {/* Route ribbon arc */}
      <path
        d="M11 35C14 31 20 31 24 34C28 37 34 36 37 32"
        stroke="#5EEAD4"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Stylized Bus Silhouette */}
      <rect x="14" y="10" width="20" height="19" rx="5" fill="#FFFFFF" />
      <rect x="17" y="13" width="14" height="7.5" rx="2" fill="#0F4C81" />
      {/* Roof Destination Pill */}
      <rect x="19" y="8" width="10" height="2.8" rx="1.4" fill="#FDE047" />
      {/* Headlights */}
      <circle cx="18.2" cy="24.5" r="1.8" fill="#F59E0B" />
      <circle cx="29.8" cy="24.5" r="1.8" fill="#F59E0B" />
      {/* Live Location Beacon */}
      <circle cx="37" cy="11" r="4" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Custom SVG brand emblem for the Separated Admin Control Center ("Namma Vazhi Ops")
 */
export function NammaVazhiAdminLogo({ className = "h-10 w-10" }: LogoProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Namma Vazhi Ops Admin Logo"
    >
      <defs>
        <linearGradient id="nvAdminGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="60%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#nvAdminGrad)" />
      {/* Control Shield */}
      <path
        d="M24 8L36 13V23C36 30.8 30.8 37.3 24 40C17.2 37.3 12 30.8 12 23V13L24 8Z"
        fill="#FFFFFF"
        fillOpacity="0.12"
        stroke="#FBBF24"
        strokeWidth="2"
      />
      {/* Bus Glyph Inside Shield */}
      <rect x="17.5" y="15.5" width="13" height="12.5" rx="3" fill="#FFFFFF" />
      <rect x="19.5" y="17.5" width="9" height="4.5" rx="1.2" fill="#0F172A" />
      <circle cx="20.5" cy="25" r="1.2" fill="#D97706" />
      <circle cx="27.5" cy="25" r="1.2" fill="#D97706" />
      {/* Verified Check */}
      <path
        d="M20 33L22.8 35.8L28.5 30"
        stroke="#34D399"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Passenger Header Brand Link with hidden 5-tap access to /admin-portal.
 */
export function HeaderBrandLink() {
  const router = useRouter();
  const lang = useSyncedUiLang();
  const tapCountRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleClick(e: React.MouseEvent) {
    tapCountRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (tapCountRef.current >= 5) {
      e.preventDefault();
      tapCountRef.current = 0;
      router.push("/admin-portal");
      return;
    }
    timerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, 2200);
  }

  return (
    <a
      href="/"
      onClick={handleClick}
      className="flex items-center gap-2.5 group select-none"
    >
      <NammaVazhiLogo className="h-9 w-9 shrink-0 shadow-xs transition-transform group-hover:scale-105" />
      <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
        <span className="text-base font-extrabold tracking-tight text-slate-900">
          {lang === "ta" ? "நம்ம வழி" : "Namma Vazhi"}
        </span>
        <span className="hidden sm:inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
          {lang === "ta"
            ? "38 மாவட்டங்கள் · நகரம், கிராமம் & மாநிலம்"
            : "38 Districts · Town, Rural & Interstate"}
        </span>
      </div>
    </a>
  );
}

export function HeaderScheduleBadge() {
  const lang = useSyncedUiLang();
  return (
    <span
      title={
        lang === "ta"
          ? "தமிழ்நாடு பேருந்து நேர அட்டவணையின் அடிப்படையில் கணிக்கப்படுகிறது"
          : "Timings and bus positions are calculated from verified Tamil Nadu schedules (not live vehicle GPS)"
      }
      className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
      {lang === "ta" ? "அட்டவணை நேரம்" : "Schedule-Based"}
    </span>
  );
}

export function HeaderLangToggle() {
  const lang = useSyncedUiLang();
  const selectLang = (nextLang: "en" | "ta") => {
    try {
      window.dispatchEvent(
        new CustomEvent("nv-lang-request", { detail: { lang: nextLang } })
      );
    } catch {
      // Ignore dispatch errors
    }
  };
  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex h-8 shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold"
    >
      <button
        type="button"
        onClick={() => selectLang("en")}
        className={`rounded-lg px-2 py-1 whitespace-nowrap transition cursor-pointer ${
          lang === "en" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => selectLang("ta")}
        className={`rounded-lg px-2 py-1 whitespace-nowrap transition cursor-pointer ${
          lang === "ta" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
        }`}
      >
        தமிழ்
      </button>
    </div>
  );
}
