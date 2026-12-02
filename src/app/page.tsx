import { MobileTransitApp } from "@/components/MobileTransitApp";
import { formatLocalDateStr, formatLocalTimeStr } from "@/lib/domain/time";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const now = new Date();
  const defaultDate = formatLocalDateStr(now);
  const defaultTime = formatLocalTimeStr(now);

  return <MobileTransitApp defaultDate={defaultDate} defaultTime={defaultTime} />;
}
