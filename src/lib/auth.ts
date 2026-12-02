import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "./supabase";

export const ADMIN_COOKIE_NAME = "tn_admin_session";

export interface AdminSession {
  loginId: string;
  displayName: string;
  role: string;
  exp: number;
}

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    "nv-tn-transit-dev-secret-2026-change-me"
  );
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPassword(password: string, salt?: string): string {
  const s = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, s, 64).toString("hex");
  return `scrypt:${s}:${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  if (stored.startsWith("scrypt:")) {
    const [, salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return safeEqual(derived, hash);
  }
  return safeEqual(password, stored);
}

export async function authenticateAdminCredentials(
  loginId: string,
  password: string
): Promise<{ ok: true; session: Omit<AdminSession, "exp"> } | { ok: false; error: string }> {
  const cleanId = loginId.trim();
  if (!cleanId || !password) {
    return { ok: false, error: "Login ID and password are required." };
  }

  // 1. Check Supabase admin_users table if configured
  const sb = getSupabaseAdminClient();
  if (sb) {
    try {
      const { data } = await sb
        .from("admin_users")
        .select("login_id, display_name, password_hash, role, is_active")
        .eq("login_id", cleanId)
        .maybeSingle();

      if (data && data.is_active && verifyPasswordHash(password, String(data.password_hash))) {
        return {
          ok: true,
          session: {
            loginId: String(data.login_id),
            displayName: String(data.display_name || data.login_id),
            role: String(data.role || "admin"),
          },
        };
      }
    } catch {
      // Fall through to env credentials cleanly
    }
  }

  // 2. Check configured env Admin credentials (.env.local / deployment env)
  const expectedId = (process.env.ADMIN_LOGIN_ID || "tnadmin").trim();
  const expectedPass = process.env.ADMIN_PASSWORD || "tnone@admin2026";
  if (safeEqual(cleanId, expectedId) && verifyPasswordHash(password, expectedPass)) {
    return {
      ok: true,
      session: {
        loginId: expectedId,
        displayName: "Namma Vazhi Admin",
        role: "admin",
      },
    };
  }

  return { ok: false, error: "Invalid Login ID or Password." };
}

export function createAdminSessionToken(session: Omit<AdminSession, "exp">): string {
  const payload: AdminSession = {
    ...session,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(token: string | undefined): AdminSession | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as AdminSession;
    if (!parsed.loginId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getAdminSession(req: NextRequest): AdminSession | null {
  const cookieVal = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(cookieVal);
}

export function requireAdminSession(
  req: NextRequest
): { session: AdminSession } | { response: NextResponse } {
  const session = getAdminSession(req);
  if (!session) {
    return {
      response: NextResponse.json(
        { error: "Admin authentication required." },
        { status: 401 }
      ),
    };
  }
  return { session };
}
