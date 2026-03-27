import { NextResponse } from "next/server";
import { getIronSessionForAuth, requireAuth } from "@/lib/auth";

export async function POST() {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) {
    return auth;
  }

  const session = await getIronSessionForAuth();
  session.destroy();
  await session.save();

  return NextResponse.json({ message: "Logged out" });
}
