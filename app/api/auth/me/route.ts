import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) {
    return auth;
  }

  return NextResponse.json({
    userId: auth.userId,
    email: auth.email,
    name: auth.name,
    role: auth.role,
  });
}
