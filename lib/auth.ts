import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";

/** Seven days in seconds (cookie max-age). */
export const SESSION_COOKIE_MAX_AGE = 604800;

export interface SessionPayload {
  userId?: string;
  email?: string;
  name?: string;
  role?: Role;
}

export type SessionUser = {
  userId: string;
  email: string;
  name: string;
  role: Role;
};

function buildSessionOptions(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) {
    throw new Error("SESSION_SECRET must be set and at least 32 characters long");
  }
  return {
    cookieName: "seo_platform_session",
    password,
    ttl: SESSION_COOKIE_MAX_AGE,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_COOKIE_MAX_AGE,
      path: "/",
    },
  };
}

/**
 * Reads the session from encrypted cookies.
 * In the App Router, the `req` argument is unused; cookies come from `next/headers`.
 */
export async function getSession(_req?: Request): Promise<SessionUser | null> {
  const session = await getIronSession<SessionPayload>(await cookies(), buildSessionOptions());
  const { userId, email, name, role } = session;
  if (!userId || !email || !name || !role) {
    return null;
  }
  return { userId, email, name, role };
}

export async function requireAuth(_req?: Request): Promise<SessionUser | NextResponse> {
  const user = await getSession(_req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return user;
}

export async function requireAdmin(_req?: Request): Promise<SessionUser | NextResponse> {
  const auth = await requireAuth(_req);
  if (auth instanceof NextResponse) {
    return auth;
  }
  if (auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return auth;
}

export async function requireClientAccess(
  _req: Request | undefined,
  clientId: string,
): Promise<SessionUser | NextResponse> {
  const auth = await requireAuth(_req);
  if (auth instanceof NextResponse) {
    return auth;
  }
  if (auth.role === "ADMIN") {
    return auth;
  }
  const assignment = await prisma.clientWriter.findUnique({
    where: {
      clientId_userId: { clientId, userId: auth.userId },
    },
  });
  if (!assignment) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return auth;
}

/** For login: mutate and persist session. */
export async function getIronSessionForAuth() {
  return getIronSession<SessionPayload>(await cookies(), buildSessionOptions());
}
