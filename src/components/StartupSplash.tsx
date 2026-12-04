"use client";

import { useEffect, useState } from "react";
import { NammaVazhiLogo } from "./BrandLogos";

/**
 * Eye-catching startup splash overlay introducing Namma Vazhi.
 * Automatically clears cleanly within ~1.2s and supports instant Skip.
 */
export function StartupSplash({ lang = "en" }: { lang?: "en" | "ta" }) {
  const [phase, setPhase] = useState<"visible" | "fading" | "gone">("visible");

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("nv_splash_shown_v1") === "1") {
        setPhase("gone");
        return;
      }
      window.sessionStorage.setItem("nv_splash_shown_v1", "1");
    } catch {
      // Ignore storage errors
    }
    const t1 = setTimeout(() => setPhase("fading"), 450);
    const t2 = setTimeout(() => setPhase("gone"), 680);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === "gone") return null;

  const isTa = lang === "ta";

  return (
    <div
      onClick={() => setPhase("gone")}
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-blue-950 to-teal-900 px-6 text-white transition-opacity duration-350 select-none ${
        phase === "fading" ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      aria-label={isTa ? "நம்ம வழி ஏற்றப்படுகிறது" : "Loading Namma Vazhi"}
    >
      {/* Glowing radial backdrop */}
      <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-blue-500/20 blur-3xl animate-pulse" />

      <div className="relative flex flex-col items-center text-center max-w-xs w-full">
        <div className="relative flex items-center justify-center">
          <div className="absolute -inset-2 rounded-3xl bg-gradient-to-r from-teal-400/40 via-blue-500/40 to-amber-300/40 blur-md animate-pulse" />
          <NammaVazhiLogo className="relative h-20 w-20 shadow-2xl rounded-2xl" />
        </div>

        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-white">
          {isTa ? "நம்ம வழி" : "Namma Vazhi"}
        </h1>
        <p className="mt-1 text-xs font-semibold tracking-wider text-teal-300 uppercase">
          {isTa
            ? "38 மாவட்டங்கள் · நேரடி பேருந்து & இணைப்பு வழி வழிகாட்டி"
            : "38 Districts · Live Bus & Connecting Route Guide"}
        </p>

        {/* Animated Highway Route & Gliding Bus */}
        <div className="mt-6 w-full">
          <div className="relative flex items-center justify-between px-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-400/25" />
            <div className="relative mx-2 h-1 flex-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-300 nv-progress-sweep" />
            </div>
            <span className="h-2.5 w-2.5 rounded-full bg-amber-300 ring-4 ring-amber-300/25" />
          </div>

          <div className="relative mt-2 h-6 overflow-hidden">
            <div className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs nv-bus-glide">
              <span>{isTa ? "TNSTC · MTC · இணைப்புப் பேருந்துகள்" : "TNSTC · MTC · Connecting"}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPhase("gone")}
          className="mt-4 text-[11px] font-medium text-slate-300/80 hover:text-white"
        >
          {isTa ? "தொடர எங்காவது தட்டவும்" : "Tap anywhere to continue"}
        </button>
      </div>
    </div>
  );
}
