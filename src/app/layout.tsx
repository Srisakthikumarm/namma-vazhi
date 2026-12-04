import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { HeaderBrandLink } from "@/components/BrandLogos";
import "./globals.css";

export const metadata: Metadata = {
  title: "Namma Vazhi · Tamil Nadu Live Bus Routes, Stops & Timings",
  description:
    "Unified Tamil Nadu & interstate bus finder across all 38 districts: nearby stops, town & rural bus timings, step-by-step journey guidance, and live commuter updates.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-slate-50 text-slate-900 antialiased"
      >
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-3 py-2 sm:px-4">
            <HeaderBrandLink />

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span
                title="Timings and bus positions are calculated from verified Tamil Nadu schedules (not live vehicle GPS)"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                Schedule-Based
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-3 py-2.5 sm:px-5 sm:py-4">{children}</main>
        <Analytics />
      </body>
    </html>
  );
}
