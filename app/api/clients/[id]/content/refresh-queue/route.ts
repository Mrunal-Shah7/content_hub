import { NextResponse } from "next/server";
import { requireClientAccess } from "@/lib/auth";
import { getRefreshCandidates } from "@/lib/refreshDetector";
import { uuidParamSchema } from "@/lib/validations/client";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsed = uuidParamSchema.safeParse(id);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }
  const auth = await requireClientAccess(undefined, parsed.data);
  if (auth instanceof NextResponse) return auth;

  const data = await getRefreshCandidates(parsed.data);
  return NextResponse.json({
    stale: data.stale,
    flagged: data.manuallyFlagged,
  });
}
