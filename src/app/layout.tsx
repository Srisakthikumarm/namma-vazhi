import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { HeaderBrandLink, HeaderScheduleBadge } from "@/components/BrandLogos";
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

const LANG_BOOTSTRAP_SCRIPT = `(function(){try{var p=window.location.pathname;if(p==="/admin"||p==="/admin-portal")return;var s=window.sessionStorage.getItem("nv_ui_lang_session_v1");var c=window.localStorage.getItem("nv_ui_lang_confirmed_v1")==="1"&&window.localStorage.getItem("nv_ui_lang_v1")==="ta";var m=document.cookie.match(/(?:^|;\\s*)nv_ui_lang=(en|ta)(?:;|$)/);var lang=(s==="ta"||s==="en")?s:(c||(m&&m[1]==="ta"))?"ta":"en";document.documentElement.lang=lang;if(lang==="ta"){document.title="\\u0BA8\\u0BAE\\u0BCD\\u0BAE \\u0BB5\\u0BB4\\u0BBF \\u00B7 \\u0BA4\\u0BAE\\u0BBF\\u0BB4\\u0BCD\\u0BA8\\u0BBE\\u0B9F\\u0BC1 \\u0BA8\\u0BC7\\u0BB0\\u0B9F\\u0BBF \\u0BAA\\u0BC7\\u0BB0\\u0BC1\\u0BA8\\u0BCD\\u0BA4\\u0BC1 \\u0BB5\\u0BB4\\u0BBF\\u0BA4\\u0BCD\\u0BA4\\u0B9F\\u0B99\\u0BCD\\u0B95\\u0BB3\\u0BCD, \\u0BA8\\u0BBF\\u0BB1\\u0BC1\\u0BA4\\u0BCD\\u0BA4\\u0B99\\u0BCD\\u0B95\\u0BB3\\u0BCD & \\u0BA8\\u0BC7\\u0BB0\\u0B99\\u0BCD\\u0B95\\u0BB3\\u0BCD";}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOTSTRAP_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-slate-50 text-slate-900 antialiased"
      >
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-3 py-2 sm:px-4">
            <HeaderBrandLink />

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <HeaderScheduleBadge />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-3 py-2.5 sm:px-5 sm:py-4">{children}</main>
        <Analytics />
      </body>
    </html>
  );
}
