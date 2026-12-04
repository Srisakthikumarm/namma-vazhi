import { cookies } from "next/headers";
import { MobileTransitApp } from "@/components/MobileTransitApp";
import { formatLocalDateStr, formatLocalTimeStr } from "@/lib/domain/time";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const now = new Date();
  const defaultDate = formatLocalDateStr(now);
  const defaultTime = formatLocalTimeStr(now);
  const cookieStore = await cookies();
  const initialLang = cookieStore.get("nv_ui_lang")?.value === "ta" ? "ta" : "en";

  return (
    <MobileTransitApp
      defaultDate={defaultDate}
      defaultTime={defaultTime}
      initialLang={initialLang}
    />
  );
}
