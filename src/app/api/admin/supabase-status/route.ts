import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { cloudGetPlatformStats } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { getSupabaseConfigSummary, testSupabaseConnection } from "@/lib/supabase";

export async function GET(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  const stats = hasLocalSqliteDb()
    ? getBusDb().getPlatformStats()
    : await cloudGetPlatformStats();
  const config = getSupabaseConfigSummary();
  const connection = await testSupabaseConnection();

  return NextResponse.json({
    stats,
    supabase: {
      ...config,
      ...connection,
    },
  });
}
