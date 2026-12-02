import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  authenticateAdminCredentials,
  createAdminSessionToken,
  getAdminSession,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = getAdminSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, session: null });
  }
  return NextResponse.json({ authenticated: true, session });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const loginId = String(body.loginId ?? "");
    const password = String(body.password ?? "");

    const auth = await authenticateAdminCredentials(loginId, password);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: 401 });
    }

    const token = createAdminSessionToken(auth.session);
    const res = NextResponse.json({
      authenticated: true,
      session: auth.session,
    });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: "Authentication failed", detail: (err as Error).message },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
